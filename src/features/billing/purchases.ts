// Couche d'achat unifiée : Stripe Checkout sur le Web, RevenueCat (App Store / Google Play) dans l'application mobile.
// Règle des boutiques (App Store 3.1.1, Google Play Billing) : dans l'application native, aucun lien vers un paiement Web n'est proposé.
// Dans tous les cas, l'accès Pro est accordé par le SERVEUR (webhooks), jamais par le client : l'application relit ensuite son niveau d'accès.
import { Capacitor } from '@capacitor/core'
import type { SupabaseClient } from '@supabase/supabase-js'
import { z } from 'zod'
import type { Plan } from './plans'

export type BuyResult = { kind: 'redirected' } | { kind: 'purchased' } | { kind: 'cancelled' } | { kind: 'error'; message: string }
export type RestoreResult = { kind: 'restored'; active: boolean } | { kind: 'error'; message: string }

export interface PurchaseProvider {
  platform: 'web' | 'ios' | 'android'
  buy(plan: Plan): Promise<BuyResult>
  restore(): Promise<RestoreResult>
  /** Adresse de gestion de l'abonnement (portail Stripe, réglages de la boutique) ; null si indisponible. */
  manageUrl(): Promise<string | null>
}

const MSG = {
  offline: 'Vous semblez hors ligne. Réessayez une fois la connexion rétablie.',
  generic: 'L’opération n’a pas pu aboutir. Aucun paiement n’a été effectué ; réessayez dans un instant.',
  already: 'Vous êtes déjà abonné à Believe Pro.',
  storeOnly: 'Cet abonnement a été pris sur l’App Store ou Google Play : il se gère depuis votre téléphone.',
}

const UrlResp = z.object({ ok: z.literal(true), url: z.string().url() })
const statusOf = (e: unknown): number | undefined => (e as { context?: { status?: number } } | null)?.context?.status

/** Ouvre une adresse Stripe après contrôle strict de son domaine (aucune redirection vers un autre site). */
export function safeStripeUrl(url: string, kind: 'checkout' | 'portal'): string | null {
  try {
    const u = new URL(url)
    const host = kind === 'checkout' ? 'checkout.stripe.com' : 'billing.stripe.com'
    return u.protocol === 'https:' && u.hostname === host ? u.toString() : null
  } catch {
    return null
  }
}

export function webProvider(sb: SupabaseClient, go: (url: string) => void = u => location.assign(u)): PurchaseProvider {
  return {
    platform: 'web',
    async buy(plan) {
      if (typeof navigator !== 'undefined' && navigator.onLine === false) return { kind: 'error', message: MSG.offline }
      const { data, error } = await sb.functions.invoke<unknown>('stripe-checkout', { body: { plan, locale: 'fr' } })
      if (error) return { kind: 'error', message: statusOf(error) === 409 ? MSG.already : MSG.generic }
      const r = UrlResp.safeParse(data)
      const url = r.success ? safeStripeUrl(r.data.url, 'checkout') : null
      if (!url) return { kind: 'error', message: MSG.generic }
      go(url)
      return { kind: 'redirected' }
    },
    // Web : l'abonnement est rattaché au compte ; « restaurer » consiste à relire l'état du serveur (fait par l'appelant).
    async restore() { return { kind: 'restored', active: false } },
    async manageUrl() {
      const { data, error } = await sb.functions.invoke<unknown>('stripe-portal', { body: {} })
      if (error) return null
      const r = UrlResp.safeParse(data)
      return r.success ? safeStripeUrl(r.data.url, 'portal') : null
    },
  }
}

/** Sous-ensemble utilisé du SDK RevenueCat (injectable pour les tests). */
export interface RcSdk {
  configure(o: { apiKey: string; appUserID: string }): Promise<void>
  logIn(o: { appUserID: string }): Promise<unknown>
  getOfferings(): Promise<{ current: { availablePackages: { packageType: string; identifier: string }[] } | null }>
  purchasePackage(o: { aPackage: { packageType: string; identifier: string } }): Promise<{ customerInfo: RcCustomerInfo }>
  restorePurchases(): Promise<{ customerInfo: RcCustomerInfo }>
  getCustomerInfo(): Promise<{ customerInfo: RcCustomerInfo }>
}
export interface RcCustomerInfo { entitlements: { active: Record<string, unknown> }; managementURL: string | null }

export const ENTITLEMENT_ID = 'pro'

export function nativeProvider(rc: RcSdk, apiKey: string, userId: string, platform: 'ios' | 'android'): PurchaseProvider {
  let ready: Promise<void> | null = null
  // L'identifiant RevenueCat est l'identifiant Supabase : un achat sur mobile débloque aussi le Web (webhook RevenueCat).
  const init = () => (ready ??= rc.configure({ apiKey, appUserID: userId }).catch(e => { ready = null; throw e }))
  const isCancel = (e: unknown) => !!e && typeof e === 'object' && ((e as { userCancelled?: boolean }).userCancelled === true || (e as { code?: unknown }).code === '1')
  return {
    platform,
    async buy(plan) {
      try {
        await init()
        const off = await rc.getOfferings()
        const want = plan === 'monthly' ? 'MONTHLY' : 'ANNUAL'
        const pkg = off.current?.availablePackages.find(p => p.packageType === want)
        if (!pkg) return { kind: 'error', message: MSG.generic }
        await rc.purchasePackage({ aPackage: pkg })
        return { kind: 'purchased' }
      } catch (e) {
        return isCancel(e) ? { kind: 'cancelled' } : { kind: 'error', message: MSG.generic }
      }
    },
    async restore() {
      try {
        await init()
        const { customerInfo } = await rc.restorePurchases()
        return { kind: 'restored', active: ENTITLEMENT_ID in customerInfo.entitlements.active }
      } catch {
        return { kind: 'error', message: MSG.generic }
      }
    },
    async manageUrl() {
      try {
        await init()
        return (await rc.getCustomerInfo()).customerInfo.managementURL
      } catch {
        return null
      }
    },
  }
}

/** Fournisseur adapté à la plateforme courante ; null si le compte en ligne n'est pas disponible. */
export async function purchaseProvider(sb: SupabaseClient | null, userId: string | null): Promise<PurchaseProvider | null> {
  if (!sb || !userId) return null
  const platform = Capacitor.getPlatform()
  if (Capacitor.isNativePlatform() && (platform === 'ios' || platform === 'android')) {
    const key = platform === 'ios' ? import.meta.env.VITE_REVENUECAT_IOS_KEY : import.meta.env.VITE_REVENUECAT_ANDROID_KEY
    if (typeof key !== 'string' || key.length < 10) return null
    const { Purchases } = await import('@revenuecat/purchases-capacitor')
    const sdk: RcSdk = Purchases // contrôle de compatibilité du SDK avec le sous-ensemble utilisé (à la compilation)
    return nativeProvider(sdk, key, userId, platform)
  }
  return webProvider(sb)
}

export const BILLING_MESSAGES = MSG
