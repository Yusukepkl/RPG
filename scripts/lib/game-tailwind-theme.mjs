/**
 * Identidade "Diário de Bordo" (design/art/art-bible.md, seção 4) para o Tailwind do jogo.
 * As telas usam slate/amber/sky/rose; aqui essas famílias viram mar e convés, latão, maré e
 * sangue, sem renomear classe nenhuma. Depois de mexer: node scripts/build-game-assets.mjs
 */
export const GAME_TAILWIND_THEME = {
  extend: {
    colors: {
      slate: { 50: '#F6F0E2', 100: '#EEE4CE', 200: '#E2D5B8', 300: '#C9C3B3', 400: '#A3AFBE', 500: '#8494A9', 600: '#4E627A', 700: '#34485F', 800: '#22364D', 900: '#15283D', 950: '#0B1A2A' },
      amber: { 50: '#FBF5E6', 100: '#F6E8C4', 200: '#F0D79A', 300: '#E8C277', 400: '#D4A24C', 500: '#BF8A35', 600: '#A07028', 700: '#7E561F', 800: '#5E3F18', 900: '#402A10', 950: '#24170A' },
      sky: { 50: '#EAF7F7', 100: '#CDEDEE', 200: '#A2DDDF', 300: '#72C7CA', 400: '#3AA3A8', 500: '#2E8B90', 600: '#237075', 700: '#1C585C', 800: '#154245', 900: '#0E2E31', 950: '#071B1D' },
      emerald: { 50: '#ECF7F1', 100: '#D2EEDF', 200: '#A9DDC2', 300: '#7CC9A2', 400: '#55B585', 500: '#3FA97A', 600: '#2F8A62', 700: '#256D4E', 800: '#1C523B', 900: '#143A2A', 950: '#0A2118' },
      violet: { 50: '#F3F0FA', 100: '#E3DCF4', 200: '#CBBDEA', 300: '#AE99DD', 400: '#9479CF', 500: '#7A5BC0', 600: '#6447A3', 700: '#4F3882', 800: '#3B2A61', 900: '#291D44', 950: '#170F28' },
      rose: { 50: '#FDF0EE', 100: '#FADBD6', 200: '#F4B9B0', 300: '#EC9184', 400: '#E0705F', 500: '#C2453A', 600: '#A4372E', 700: '#842B24', 800: '#63201B', 900: '#451612', 950: '#280C0A' }
    },
    fontFamily: {
      display: ['Cinzel', 'Georgia', 'serif'],
      serif: ['"Source Serif 4"', 'Georgia', 'serif'],
      sans: ['Inter', 'system-ui', '-apple-system', '"Segoe UI"', 'sans-serif']
    }
  }
};
