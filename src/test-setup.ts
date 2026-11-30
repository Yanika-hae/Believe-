// Préparation commune des tests : l'interface est vérifiée en français (langue de référence).
// La langue du navigateur simulé est fixée à fr-FR : les tests qui rechargent l'application (redémarrage simulé) détectent aussi le français.
Object.defineProperty(navigator, 'language', { value: 'fr-FR', configurable: true })
Object.defineProperty(navigator, 'languages', { value: ['fr-FR', 'fr'], configurable: true })
const { default: i18n } = await import('./i18n')
await i18n.changeLanguage('fr')
export {}
