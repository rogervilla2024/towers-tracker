/**
 * Towers Tracker - Game Configuration
 * Provider: Turbo Games
 */

export const GAME_CONFIG = {
  id: 'towers',
  name: 'Towers',
  slug: 'towers',
  provider: 'Turbo Games',
  providerWebsite: 'https://turbogames.io',

  rtp: 97.0,
  houseEdge: 3.0,
  maxMultiplier: 5000,
  minBet: 0.10,
  maxBet: 100,

  // Tower specific
  columns: 3,
  difficultyLevels: ['easy', 'medium', 'hard'],

  domain: 'towerstracker.com',
  trademark: 'Towers™ is a trademark of Turbo Games.',
  description: 'Climb the tower by picking safe tiles.',

  theme: {
    primary: '#8b5cf6',
    secondary: '#a78bfa',
    accent: '#fbbf24',
    gradient: 'from-violet-600 to-purple-500',
    darkBg: '#1a1025',
    cardBg: '#2d1f42',
  },

  demoUrl: 'https://turbogames.io/games/towers',
  apiUrl: import.meta.env.VITE_API_URL || 'http://localhost:8000',
  apiBaseUrl: import.meta.env.VITE_API_URL || 'http://localhost:8000',
  gameId: 'towers',

  features: ['towerClimb', 'provablyFair', 'autoCashout', 'difficultyLevels'],

  emails: {
    contact: 'contact@towerstracker.com',
    legal: 'legal@towerstracker.com',
  },

  seo: {
    title: 'Towers Tracker - Tower Climbing Game Statistics',
    description: 'Real-time Towers game statistics. Track your climbing performance and odds.',
    keywords: ['towers game', 'turbo games towers', 'tower climb game', 'towers statistics'],
  },
}

export const CHART_COLORS = [
  '#8b5cf6', '#a78bfa', '#c4b5fd', '#ddd6fe',
  '#fbbf24', '#fcd34d', '#fde68a', '#fef3c7'
]

export default GAME_CONFIG
