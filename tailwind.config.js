/** @type {import('tailwindcss').Config} */
// Tailwind pour les nouveaux composants. preflight désactivé : la feuille existante (src/styles.css) reste la base, aucun écran ne change d'aspect.
// Les couleurs pointent vers les variables de thème : clair, sombre et OLED suivent automatiquement.
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  corePlugins: { preflight: false },
  theme: {
    extend: {
      colors: {
        bg: 'var(--bg)', card: 'var(--card)', ink: 'var(--ink)', mut: 'var(--mut)', line: 'var(--line)',
        pri: 'var(--pri)', onpri: 'var(--onpri)', soft: 'var(--soft)', gold: 'var(--gold)', deco: 'var(--deco)',
        ok: 'var(--ok)', warn: 'var(--warn)', err: 'var(--err)',
      },
      fontFamily: { serif: ['"Playfair Display"', 'Georgia', 'serif'], sans: ['Inter', 'system-ui', 'sans-serif'] },
      borderRadius: { card: '16px' },
    },
  },
  plugins: [],
}
