import { createRoot } from 'react-dom/client'
// Polices auto-hébergées (aucun appel à un service tiers, compatible « zéro traceur ») : Playfair Display (titres), Inter (texte).
import '@fontsource/inter/latin-400.css'
import '@fontsource/inter/latin-500.css'
import '@fontsource/inter/latin-600.css'
import '@fontsource/inter/latin-700.css'
import '@fontsource/inter/latin-800.css'
import '@fontsource/playfair-display/latin-500.css'
import '@fontsource/playfair-display/latin-600.css'
import '@fontsource/playfair-display/latin-500-italic.css'
import './styles.css'
import './tw.css'
import './i18n'
import App from './App'

createRoot(document.getElementById('root')!).render(<App />)
