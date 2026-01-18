import { Outlet, Link } from 'react-router-dom'
import { Footer } from '../../../../shared-core/components/footer/Footer'
import { Building2, BarChart3, Info, Shield, Mail, ExternalLink } from 'lucide-react'
import { SchemaMarkup } from '../../../../shared-core/components/SchemaMarkup'


// Game configuration for SEO
const GAME_SEO = {
  name: 'Towers',
  provider: 'Turbo Games',
  rtp: 97,
  domain: 'towerstracker.com',
  maxMultiplier: '5,000x',
  description: 'Real-time Towers statistics tracker with live multiplier data, RTP analysis, and historical patterns.'
}

function Layout() {
  return (
    <div className="min-h-screen flex flex-col">
      {/* Schema.org SEO Markup */}
      <SchemaMarkup game={GAME_SEO} />

      {/* Header */}
      <header className="sticky top-0 z-50 bg-tower-dark-900/95 backdrop-blur-md border-b border-tower-dark-700">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-16">
            {/* Logo */}
            <Link to="/" className="flex items-center space-x-3 group">
              <div className="relative">
                <div className="w-10 h-10 bg-gradient-to-br from-tower-gold-400 to-tower-gold-600 rounded-lg flex items-center justify-center shadow-lg group-hover:shadow-tower-gold-500/30 transition-shadow">
                  <Building2 className="w-6 h-6 text-tower-dark-900" />
                </div>
                <div className="absolute -top-1 -right-1 w-3 h-3 bg-tower-blue-500 rounded-full animate-pulse" />
              </div>
              <div>
                <h1 className="text-xl font-display font-bold text-gold-gradient">
                  Towers Tracker
                </h1>
                <p className="text-xs text-tower-dark-400 -mt-0.5">
                  Live Statistics & Analytics
                </p>
              </div>
            </Link>

            {/* Navigation */}
            <nav className="hidden md:flex items-center space-x-6">
              <Link
                to="/"
                className="flex items-center space-x-2 text-tower-dark-300 hover:text-tower-gold-400 transition-colors"
              >
                <BarChart3 className="w-4 h-4" />
                <span>Statistics</span>
              </Link>
              <a
                href="#how-it-works"
                className="flex items-center space-x-2 text-tower-dark-300 hover:text-tower-gold-400 transition-colors"
              >
                <Info className="w-4 h-4" />
                <span>How It Works</span>
              </a>
            </nav>

            {/* Provider Badge */}
            <div className="flex items-center space-x-4">
              <div className="hidden sm:flex items-center space-x-2 px-3 py-1.5 bg-tower-dark-800 rounded-lg border border-tower-dark-600">
                <span className="text-xs text-tower-dark-400">Powered by</span>
                <span className="text-sm font-semibold text-tower-blue-400">Turbo Games</span>
              </div>
              <div className="flex items-center space-x-1 px-2 py-1 bg-green-900/30 border border-green-700/50 rounded-md">
                <div className="w-2 h-2 bg-green-500 rounded-full animate-pulse" />
                <span className="text-xs text-green-400 font-medium">LIVE</span>
              </div>
            </div>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1">
        <Outlet />
      </main>

      {/* Footer */}
      <Footer
        gameName="Towers"
        gameEmoji="🏰"
        domain="towerstracker.com"
        primaryColor="#8b5cf6"
        botUsername="TowersTrackerBot"
        rtp={97}
        provider="Turbo Games"
      />
    </div>
  )
}

export default Layout
