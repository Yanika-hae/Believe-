// Internationalisation (react-i18next) : français et anglais. Premier lancement : langue de l'appareil ; ensuite, le choix fait dans les Paramètres.
// Le choix est gardé sous la clé technique « believe:lang » (stockage strictement nécessaire, effacé par « Tout supprimer »).
import i18n from 'i18next'
import LanguageDetector from 'i18next-browser-languagedetector'
import { initReactI18next } from 'react-i18next'
import { fr } from './fr'
import { en } from './en'

export const LANG_KEY = 'believe:lang'
export type Lang = 'fr' | 'en'
export const LANGS: readonly Lang[] = ['fr', 'en']

declare module 'i18next' {
  interface CustomTypeOptions { defaultNS: 'translation'; resources: { translation: typeof fr }; returnNull: false }
}

void i18n
  .use(LanguageDetector)
  .use(initReactI18next)
  .init({
    resources: { fr: { translation: fr }, en: { translation: en } },
    supportedLngs: LANGS,
    nonExplicitSupportedLngs: true,
    load: 'languageOnly',
    fallbackLng: 'fr',
    interpolation: { escapeValue: false }, // React échappe déjà le texte
    returnNull: false,
    detection: { order: ['localStorage', 'navigator'], lookupLocalStorage: LANG_KEY, caches: ['localStorage'] },
    react: { useSuspense: false },
  })

// L'attribut lang du document suit la langue (lecteurs d'écran, césure, synthèse vocale).
i18n.on('languageChanged', l => { if (typeof document !== 'undefined') document.documentElement.lang = /^en/.test(l) ? 'en' : 'fr' })
if (typeof document !== 'undefined') document.documentElement.lang = i18n.resolvedLanguage === 'en' ? 'en' : 'fr'

/** Langue effective (« fr » ou « en »), même si l'appareil annonce « fr-CA » ou « en-GB ». */
export const currentLang = (): Lang => (i18n.resolvedLanguage === 'en' ? 'en' : 'fr')

export function setLang(l: Lang | 'system'): void {
  if (l === 'system') {
    try { localStorage.removeItem(LANG_KEY) } catch { /* stockage indisponible */ }
    const sys = typeof navigator !== 'undefined' && /^en\b/i.test(navigator.language) ? 'en' : 'fr'
    void i18n.changeLanguage(sys)
    try { localStorage.removeItem(LANG_KEY) } catch { /* la détection a recréé la clé : le choix « appareil » n'est pas mémorisé */ }
  } else {
    void i18n.changeLanguage(l)
  }
  document.documentElement.lang = currentLang()
}

export default i18n
