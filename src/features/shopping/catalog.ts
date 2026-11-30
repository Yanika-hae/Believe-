// Catalogue en ligne (Supabase) : recettes et articles shopping. Lecture soumise aux règles RLS (contenu premium réservé à Pro côté serveur).
// Toutes les réponses sont validées par Zod avant affichage.
import { useQuery } from '@tanstack/react-query'
import { z } from 'zod'
import { getSupabase } from '../../infra/supabase'

export const Season = z.enum(['printemps', 'ete', 'automne', 'hiver', 'intemporel'])
export type Season = z.infer<typeof Season>
export const PriceTier = z.enum(['accessible', 'moyen', 'luxe'])
export type PriceTier = z.infer<typeof PriceTier>

export const ShoppingItem = z.object({
  id: z.string().uuid(),
  space: z.enum(['courses', 'elegance', 'beaute']),
  title: z.string(),
  season: Season.nullable(),
  price_tier: PriceTier.nullable(),
  price_estimate: z.union([z.number(), z.string()]).nullable().transform(v => (v === null ? null : Number(v))),
  composition: z.string().nullable(),
  image_url: z.string(),
  merchant_name: z.string(),
  tags: z.array(z.string()).default([]),
})
export type ShoppingItem = z.infer<typeof ShoppingItem>

export const Recipe = z.object({
  id: z.string().uuid(),
  title: z.string(),
  image_url: z.string(),
  prep_time_min: z.number().int(),
  ingredients_json: z.array(z.union([z.string(), z.object({ name: z.string(), qty: z.string().optional() })])),
  steps_json: z.array(z.string()),
  nutrition_json: z.record(z.union([z.number(), z.string()])),
  linked_shopping_item_ids: z.array(z.string().uuid()),
  is_premium: z.boolean(),
})
export type Recipe = z.infer<typeof Recipe>

/** Saison du moment (hémisphère nord) : sert de filtre par défaut du Shopping Élégance. */
export function seasonOf(d = new Date()): Exclude<Season, 'intemporel'> {
  const m = d.getMonth() + 1, day = d.getDate(), md = m * 100 + day
  if (md >= 321 && md < 621) return 'printemps'
  if (md >= 621 && md < 923) return 'ete'
  if (md >= 923 && md < 1221) return 'automne'
  return 'hiver'
}

export const SEASON_LABEL: Record<Season, string> = { printemps: 'Printemps', ete: 'Été', automne: 'Automne', hiver: 'Hiver', intemporel: 'Intemporel' }
export const TIER_LABEL: Record<PriceTier, string> = { accessible: 'Accessible', moyen: 'Moyen', luxe: 'Luxe' }

/** Lien de sortie vers le marchand, via la fonction serveur qui compte le clic puis redirige (liste blanche de domaines). */
export function affiliateHref(itemId: string): string | null {
  const base = import.meta.env.VITE_SUPABASE_URL
  return typeof base === 'string' && /^https?:\/\//.test(base) ? base.replace(/\/+$/, '') + '/functions/v1/affiliate-redirect?item=' + encodeURIComponent(itemId) : null
}

/** Image servie seulement depuis le stockage Believe (Supabase) : aucune image tierce chargée (pas de pistage par les marchands). */
export const safeImage = (url: string): string | null => {
  try { const u = new URL(url); return u.protocol === 'https:' && /\.supabase\.co$/.test(u.hostname) ? u.toString() : null } catch { return null }
}

export function useShopping(space: 'courses' | 'elegance' | 'beaute', enabled: boolean) {
  return useQuery({
    queryKey: ['shopping', space],
    enabled,
    queryFn: async (): Promise<ShoppingItem[]> => {
      const sb = getSupabase()
      if (!sb) return []
      const { data, error } = await sb.from('shopping_items').select('id, space, title, season, price_tier, price_estimate, composition, image_url, merchant_name, tags').eq('space', space).eq('is_active', true).order('created_at', { ascending: false }).limit(200)
      if (error) throw new Error('shopping')
      return z.array(ShoppingItem).parse(data)
    },
  })
}

export function useRecipes(enabled: boolean) {
  return useQuery({
    queryKey: ['recipes'],
    enabled,
    queryFn: async (): Promise<Recipe[]> => {
      const sb = getSupabase()
      if (!sb) return []
      const { data, error } = await sb.from('recipes').select('id, title, image_url, prep_time_min, ingredients_json, steps_json, nutrition_json, linked_shopping_item_ids, is_premium').order('created_at', { ascending: false }).limit(100)
      if (error) throw new Error('recipes')
      return z.array(Recipe).parse(data)
    },
  })
}

export const AFFILIATE_NOTICE = 'En achetant via nos liens, Believe peut percevoir une commission d’affiliation sans aucun surcoût pour vous.'
