// Configuration Capacitor 6 : l'application Web (dist/) embarquée dans les applications iOS et Android.
// Aucun SDK publicitaire, aucun identifiant publicitaire (IDFA / AAID), aucun pistage.
import type { CapacitorConfig } from '@capacitor/cli'

const config: CapacitorConfig = {
  appId: 'app.believe.mobile',
  appName: 'Believe',
  webDir: 'dist',
  // Schéma https sur Android : mêmes règles de sécurité (cookies, stockage) que sur le Web.
  server: { androidScheme: 'https' },
  ios: { contentInset: 'always', limitsNavigationsToAppBoundDomains: false },
  android: { allowMixedContent: false, webContentsDebuggingEnabled: false },
  plugins: {
    LocalNotifications: { smallIcon: 'ic_stat_believe', iconColor: '#7C3AED' },
  },
}

export default config
