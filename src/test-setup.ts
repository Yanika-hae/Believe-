// Préparation commune des tests : l'interface est vérifiée en français (langue de référence), quelle que soit la langue de jsdom.
import i18n from './i18n'

await i18n.changeLanguage('fr')
