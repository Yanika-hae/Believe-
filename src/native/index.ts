// Couche native (iOS / Android via Capacitor 6). Sur le Web, chaque fonction répond « indisponible » et l'application garde
// son comportement Web (PIN, notifications du navigateur, caméra du navigateur, podomètre du téléphone).
// Les modules natifs sont chargés à la demande : le Web ne les télécharge jamais.
import { Capacitor } from '@capacitor/core'

export const isNative = (): boolean => Capacitor.isNativePlatform()
export const platform = (): 'ios' | 'android' | 'web' => Capacitor.getPlatform() as 'ios' | 'android' | 'web'

/** Biométrie (Face ID, Touch ID, empreinte) pour déverrouiller l'application, en plus du PIN. */
export async function biometryAvailable(): Promise<boolean> {
  if (!isNative()) return false
  try { const { BiometricAuth } = await import('@aparajita/capacitor-biometric-auth'); return (await BiometricAuth.checkBiometry()).isAvailable } catch { return false }
}
export async function unlockWithBiometry(): Promise<boolean> {
  if (!isNative()) return false
  try {
    const { BiometricAuth } = await import('@aparajita/capacitor-biometric-auth')
    await BiometricAuth.authenticate({ reason: 'Déverrouiller Believe', cancelTitle: 'Utiliser mon code', allowDeviceCredential: true, androidTitle: 'Believe' })
    return true
  } catch { return false }
}

/** Notifications locales (rappels d'habitudes) : programmées sur l'appareil, rien ne passe par un serveur. */
export async function scheduleReminder(o: { id: number; title: string; body: string; at: Date }): Promise<boolean> {
  if (!isNative()) return false
  try {
    const { LocalNotifications } = await import('@capacitor/local-notifications')
    const perm = await LocalNotifications.requestPermissions()
    if (perm.display !== 'granted') return false
    await LocalNotifications.schedule({ notifications: [{ id: o.id, title: o.title, body: o.body, schedule: { at: o.at, allowWhileIdle: true } }] })
    return true
  } catch { return false }
}
export async function cancelReminders(ids: number[]): Promise<void> {
  if (!isNative() || !ids.length) return
  try { const { LocalNotifications } = await import('@capacitor/local-notifications'); await LocalNotifications.cancel({ notifications: ids.map(id => ({ id })) }) } catch { /* sans effet */ }
}

/** Photo avec la caméra native (scanner, stories) ; null si annulé ou indisponible (le Web garde son propre sélecteur). */
export async function takePhoto(): Promise<Blob | null> {
  if (!isNative()) return null
  try {
    const { Camera, CameraResultType, CameraSource } = await import('@capacitor/camera')
    const p = await Camera.getPhoto({ resultType: CameraResultType.Uri, source: CameraSource.Prompt, quality: 82, width: 1080, correctOrientation: true, saveToGallery: false })
    if (!p.webPath) return null
    return await (await fetch(p.webPath)).blob()
  } catch { return null }
}

/**
 * Pas du jour depuis Apple Santé (HealthKit) ou Health Connect (Android), lecture seule.
 * Donnée de santé (art. 9 RGPD) : n'est appelée qu'après le consentement « santé et sport », et reste sur l'appareil.
 */
export async function stepsToday(): Promise<number | null> {
  if (!isNative()) return null
  try {
    const { Health } = await import('capacitor-health')
    if (!(await Health.isHealthAvailable()).available) return null
    await Health.requestHealthPermissions({ permissions: ['READ_STEPS'] })
    const start = new Date(); start.setHours(0, 0, 0, 0)
    const r = await Health.queryAggregated({ startDate: start.toISOString(), endDate: new Date().toISOString(), dataType: 'steps', bucket: 'day' })
    return Math.round(r.aggregatedData.reduce((a, s) => a + s.value, 0))
  } catch { return null }
}
