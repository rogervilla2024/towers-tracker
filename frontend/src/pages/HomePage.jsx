import { useState, useMemo } from 'react'
import {
  Building2,
  BarChart3,
  TrendingUp,
  Users,
  Clock,
  RefreshCw,
  AlertTriangle,
  Info,
  Target,
  Layers,
  Percent,
  Trophy,
  Shield,
  ChevronRight,
} from 'lucide-react'
import { useStats } from '../hooks/useStats'
import DifficultySelector, { difficulties } from '../components/DifficultySelector'
import TowerVisualizer from '../components/TowerVisualizer'
import {
  formatNumber,
  formatCurrency,
  formatPercentage,
  formatMultiplier,
  formatRelativeTime,
  calculatePayout,
  calculateWinProbability,
  getDifficultyColor,
} from '../utils/formatters'

function HomePage() {
  const [selectedDifficulty, setSelectedDifficulty] = useState('easy')
  const { stats, recentGames, loading, error, connected, refresh } = useStats()

  // Demo tower state for visualization
  const [demoTowerState, setDemoTowerState] = useState({
    currentFloor: 1,
    revealedTiles: {},
    gameStatus: 'idle',
  })

  // Get the selected difficulty config
  const selectedConfig = useMemo(() => {
    return difficulties.find(d => d.id === selectedDifficulty) || difficulties[0]
  }, [selectedDifficulty])

  // Filter recent games by selected difficulty
  const filteredGames = useMemo(() => {
    return recentGames.filter(game => game.difficulty === selectedDifficulty).slice(0, 20)
  }, [recentGames, selectedDifficulty])

  // Calculate payout table for selected difficulty
  const payoutTable = useMemo(() => {
    const maxFloors = selectedConfig.maxFloors || 10
    return Array.from({ length: maxFloors }, (_, idx) => {
      const floor = idx + 1
      const multiplier = Math.pow(selectedConfig.baseMultiplier, floor)
      const winProb = Math.pow(selectedConfig.floorProbability / 100, floor)
      return { floor, multiplier, winProb, ev: multiplier * winProb }
    })
  }, [selectedConfig])

  // Handle demo tile click
  const handleDemoTileClick = (floor, tileIndex) => {
    const isSafe = Math.random() < (selectedConfig.safeTiles / selectedConfig.totalTiles)

    setDemoTowerState(prev => ({
      currentFloor: isSafe ? floor + 1 : floor,
      revealedTiles: {
        ...prev.revealedTiles,
        [`${floor}-${tileIndex}`]: isSafe,
      },
      gameStatus: isSafe
        ? floor >= selectedConfig.maxFloors ? 'won' : 'playing'
        : 'lost',
    }))
  }

  // Reset demo
  const resetDemo = () => {
    setDemoTowerState({
      currentFloor: 1,
      revealedTiles: {},
      gameStatus: 'idle',
    })
  }

  return (
    <div className="min-h-screen">
      {/* Hero Section */}
      <section className="relative py-12 lg:py-20 overflow-hidden">
        <div className="absolute inset-0 bg-gradient-to-b from-tower-gold-500/5 via-transparent to-transparent" />
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative">
          <div className="text-center mb-12">
            <div className="inline-flex items-center space-x-2 px-4 py-2 bg-tower-dark-800/60 rounded-full border border-tower-dark-600 mb-6">
              <div className={`w-2 h-2 rounded-full ${connected ? 'bg-green-500 animate-pulse' : 'bg-red-500'}`} />
              <span className="text-sm text-tower-dark-300">
                {connected ? 'Live data connected' : 'Connecting...'}
              </span>
            </div>

            <h1 className="text-4xl lg:text-6xl font-display font-bold mb-4">
              <span className="text-gold-gradient">Towers</span>{' '}
              <span className="text-tower-dark-100">Statistics</span>
            </h1>
            <p className="text-xl text-tower-dark-400 max-w-3xl mx-auto mb-8">
              Real-time analytics for the Towers tower climbing game by Turbo Games.
              Track floor patterns, analyze difficulty levels, and understand probability data.
            </p>

            {/* Quick Stats */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4 max-w-4xl mx-auto">
              <div className="stats-card text-center">
                <div className="text-2xl lg:text-3xl font-bold text-tower-gold-400">
                  {formatNumber(stats?.totalGames || 0)}
                </div>
                <div className="text-sm text-tower-dark-400">Total Games</div>
              </div>
              <div className="stats-card text-center">
                <div className="text-2xl lg:text-3xl font-bold text-green-400">
                  97.00%
                </div>
                <div className="text-sm text-tower-dark-400">RTP</div>
              </div>
              <div className="stats-card text-center">
                <div className="text-2xl lg:text-3xl font-bold text-tower-blue-400">
                  {stats?.avgFloorReached?.toFixed(1) || '3.8'}
                </div>
                <div className="text-sm text-tower-dark-400">Avg Floor Reached</div>
              </div>
              <div className="stats-card text-center">
                <div className="text-2xl lg:text-3xl font-bold text-purple-400">
                  {stats?.maxFloorReached || '10'}
                </div>
                <div className="text-sm text-tower-dark-400">Max Floor Reached</div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Difficulty Selector Section */}
      <section className="py-12 bg-tower-dark-900/50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between mb-8">
            <div>
              <h2 className="text-2xl font-bold text-tower-dark-100 flex items-center space-x-2">
                <Target className={`w-6 h-6 ${selectedConfig.textColor}`} />
                <span>Select Difficulty Level</span>
              </h2>
              <p className="text-tower-dark-400 mt-1">
                Each difficulty has different tile configurations and payout multipliers
              </p>
            </div>
          </div>

          <DifficultySelector
            selectedDifficulty={selectedDifficulty}
            onSelect={setSelectedDifficulty}
            showProbabilityInfo={true}
          />
        </div>
      </section>

      {/* Tower Visualizer & Live Data Section */}
      <section className="py-12">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
            {/* Tower Visualizer Demo */}
            <div>
              <div className="flex items-center justify-between mb-6">
                <h2 className="text-xl font-bold text-tower-dark-100 flex items-center space-x-2">
                  <Building2 className={`w-5 h-5 ${selectedConfig.textColor}`} />
                  <span>Interactive Tower Demo</span>
                </h2>
                <button
                  onClick={resetDemo}
                  className="btn-secondary text-sm flex items-center space-x-2"
                >
                  <RefreshCw className="w-4 h-4" />
                  <span>Reset</span>
                </button>
              </div>

              <TowerVisualizer
                difficulty={selectedDifficulty}
                currentFloor={demoTowerState.currentFloor}
                maxFloors={selectedConfig.maxFloors}
                revealedTiles={demoTowerState.revealedTiles}
                gameStatus={demoTowerState.gameStatus}
                onTileClick={handleDemoTileClick}
                showProbabilities={true}
                animated={true}
              />

              <div className="mt-4 p-4 bg-amber-900/20 border border-amber-600/30 rounded-lg">
                <div className="flex items-start space-x-2">
                  <AlertTriangle className="w-5 h-5 text-amber-400 flex-shrink-0 mt-0.5" />
                  <div className="text-sm text-amber-200/80">
                    <p className="font-medium text-amber-300 mb-1">Demo Only</p>
                    <p>
                      This is a demonstration using random outcomes. Real game results are
                      determined by provably fair algorithms. This demo is for educational
                      purposes only.
                    </p>
                  </div>
                </div>
              </div>
            </div>

            {/* Payout Table & Recent Games */}
            <div className="space-y-6">
              {/* Payout Table */}
              <div className="stats-card">
                <div className="stats-card-header">
                  <h3 className="text-lg font-semibold text-tower-dark-100 flex items-center space-x-2">
                    <Layers className={`w-5 h-5 ${selectedConfig.textColor}`} />
                    <span>{selectedConfig.name} Mode Payouts</span>
                  </h3>
                  <span className="text-sm text-tower-dark-400">
                    {selectedConfig.safeTiles}/{selectedConfig.totalTiles} safe tiles
                  </span>
                </div>

                <div className="overflow-x-auto">
                  <table className="payout-table">
                    <thead>
                      <tr>
                        <th>Floor</th>
                        <th>Payout</th>
                        <th>Win Chance</th>
                        <th>EV</th>
                      </tr>
                    </thead>
                    <tbody>
                      {payoutTable.map(({ floor, multiplier, winProb, ev }) => (
                        <tr key={floor}>
                          <td className="font-medium">
                            <span className="text-tower-dark-200">Floor {floor}</span>
                          </td>
                          <td className={selectedConfig.textColor}>
                            {formatMultiplier(multiplier)}
                          </td>
                          <td className={`
                            ${winProb > 0.5 ? 'text-green-400' : ''}
                            ${winProb <= 0.5 && winProb > 0.2 ? 'text-tower-gold-400' : ''}
                            ${winProb <= 0.2 && winProb > 0.05 ? 'text-orange-400' : ''}
                            ${winProb <= 0.05 ? 'text-red-400' : ''}
                          `}>
                            {formatPercentage(winProb * 100)}
                          </td>
                          <td className={ev >= 0.97 ? 'text-green-400' : 'text-red-400'}>
                            ${ev.toFixed(4)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Recent Games */}
              <div className="stats-card">
                <div className="stats-card-header">
                  <h3 className="text-lg font-semibold text-tower-dark-100 flex items-center space-x-2">
                    <Clock className="w-5 h-5 text-tower-blue-400" />
                    <span>Recent {selectedConfig.name} Games</span>
                  </h3>
                  <button
                    onClick={refresh}
                    className="p-2 hover:bg-tower-dark-700 rounded-lg transition-colors"
                    title="Refresh"
                  >
                    <RefreshCw className={`w-4 h-4 text-tower-dark-400 ${loading ? 'animate-spin' : ''}`} />
                  </button>
                </div>

                <div className="space-y-2 max-h-[400px] overflow-y-auto">
                  {filteredGames.length > 0 ? (
                    filteredGames.map((game) => (
                      <div
                        key={game.id}
                        className={`
                          flex items-center justify-between p-3 rounded-lg
                          ${game.won ? 'bg-green-900/20 border border-green-700/30' : 'bg-red-900/20 border border-red-700/30'}
                        `}
                      >
                        <div className="flex items-center space-x-3">
                          <div className={`
                            w-8 h-8 rounded-lg flex items-center justify-center
                            ${game.won ? 'bg-green-500/20' : 'bg-red-500/20'}
                          `}>
                            {game.won ? (
                              <Trophy className="w-4 h-4 text-green-400" />
                            ) : (
                              <AlertTriangle className="w-4 h-4 text-red-400" />
                            )}
                          </div>
                          <div>
                            <div className="text-sm font-medium text-tower-dark-200">
                              Floor {game.floorReached}
                            </div>
                            <div className="text-xs text-tower-dark-500">
                              {formatRelativeTime(game.timestamp)}
                            </div>
                          </div>
                        </div>
                        <div className="text-right">
                          <div className={`text-sm font-bold ${game.won ? 'text-green-400' : 'text-red-400'}`}>
                            {game.won ? `+${formatCurrency(game.payout)}` : `-${formatCurrency(game.betAmount)}`}
                          </div>
                          <div className="text-xs text-tower-dark-500">
                            {formatMultiplier(Math.pow(selectedConfig.baseMultiplier, game.floorReached))}
                          </div>
                        </div>
                      </div>
                    ))
                  ) : (
                    <div className="text-center py-8 text-tower-dark-500">
                      <Building2 className="w-12 h-12 mx-auto mb-3 opacity-50" />
                      <p>No recent games in {selectedConfig.name} mode</p>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* About Game Section */}
      <section className="py-12 bg-tower-dark-900/30">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="stats-card p-6">
            <h2 className="text-2xl font-bold text-tower-dark-100 mb-4 flex items-center gap-3">
              <Building2 className="w-6 h-6 text-tower-gold-400" />
              What is Towers?
            </h2>
            <div className="space-y-4 text-tower-dark-300">
              <p>Towers is Turbo Games' vertical climbing instant win game that reimagines the Minesweeper concept as an ascending tower challenge. Released in 2021, the game presents players with a multi-floor building where each level contains safe and dangerous tiles. Choose wisely to climb higher; hit a trap tile and you fall.</p>
              <p>The climbing mechanic offers granular control over risk and reward. Four difficulty modes (Easy, Medium, Hard, Expert) determine how many safe tiles appear on each floor - from 3 out of 4 in Easy mode down to just 1 out of 3 in Expert. Each floor successfully climbed multiplies your bet, with higher difficulties offering steeper multipliers to compensate for greater danger.</p>
              <p>Turbo Games engineered Towers with a 97% RTP across all difficulty levels, making it mathematically fair regardless of which mode you choose. The tower visualizer above demonstrates the climbing mechanics, though remember it uses simulated random outcomes for demonstration purposes only. Real gameplay connects to provably fair servers.</p>
              <p>Unlike crash games where timing matters, Towers requires only tile selection decisions. However, each tile is randomly assigned as safe or dangerous when the round begins - no pattern recognition or strategy can identify which tiles are safe. The house edge applies equally to all floors and difficulties. Climb responsibly.</p>
            </div>
            <div className="mt-6 pt-6 border-t border-tower-dark-700 flex flex-wrap gap-2">
              <span className="px-3 py-1 bg-tower-dark-700 rounded-full text-xs text-tower-dark-400">RTP: 97%</span>
              <span className="px-3 py-1 bg-tower-dark-700 rounded-full text-xs text-tower-dark-400">Provider: Turbo Games</span>
              <span className="px-3 py-1 bg-tower-dark-700 rounded-full text-xs text-tower-dark-400">Max: 5,000x</span>
            </div>
          </div>
        </div>
      </section>

      {/* How It Works Section */}
      <section id="how-it-works" className="py-16 bg-tower-dark-900/50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-12">
            <h2 className="text-3xl font-bold text-tower-dark-100 mb-4">
              How Towers Works
            </h2>
            <p className="text-tower-dark-400 max-w-2xl mx-auto">
              Towers is a tower climbing game where you select tiles to advance floors.
              Each floor has safe and danger tiles - pick wrong and the game ends.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            {/* Step 1 */}
            <div className="stats-card text-center">
              <div className="w-12 h-12 bg-tower-gold-500/20 rounded-xl flex items-center justify-center mx-auto mb-4">
                <Target className="w-6 h-6 text-tower-gold-400" />
              </div>
              <h3 className="text-lg font-semibold text-tower-dark-100 mb-2">1. Choose Difficulty</h3>
              <p className="text-sm text-tower-dark-400">
                Select from Easy (3/4 safe), Medium (2/3 safe), Hard (1/2 safe), or Expert (1/3 safe) mode.
              </p>
            </div>

            {/* Step 2 */}
            <div className="stats-card text-center">
              <div className="w-12 h-12 bg-tower-blue-500/20 rounded-xl flex items-center justify-center mx-auto mb-4">
                <Layers className="w-6 h-6 text-tower-blue-400" />
              </div>
              <h3 className="text-lg font-semibold text-tower-dark-100 mb-2">2. Select Tiles</h3>
              <p className="text-sm text-tower-dark-400">
                Pick a tile on each floor. Safe tiles advance you; danger tiles end the game immediately.
              </p>
            </div>

            {/* Step 3 */}
            <div className="stats-card text-center">
              <div className="w-12 h-12 bg-green-500/20 rounded-xl flex items-center justify-center mx-auto mb-4">
                <TrendingUp className="w-6 h-6 text-green-400" />
              </div>
              <h3 className="text-lg font-semibold text-tower-dark-100 mb-2">3. Climb Higher</h3>
              <p className="text-sm text-tower-dark-400">
                Each floor multiplies your payout. Higher floors = bigger multipliers but lower probability.
              </p>
            </div>

            {/* Step 4 */}
            <div className="stats-card text-center">
              <div className="w-12 h-12 bg-purple-500/20 rounded-xl flex items-center justify-center mx-auto mb-4">
                <Trophy className="w-6 h-6 text-purple-400" />
              </div>
              <h3 className="text-lg font-semibold text-tower-dark-100 mb-2">4. Cash Out</h3>
              <p className="text-sm text-tower-dark-400">
                Cash out anytime to secure your winnings, or risk it all for the highest floor!
              </p>
            </div>
          </div>

          {/* Important Notice */}
          <div className="mt-12 max-w-4xl mx-auto">
            <div className="responsible-gambling-banner">
              <div className="flex items-start space-x-3">
                <Shield className="w-5 h-5 text-amber-400 flex-shrink-0 mt-0.5" />
                <div>
                  <h3 className="font-semibold text-amber-300 mb-2">Understanding the Mathematics</h3>
                  <ul className="text-amber-200/80 text-sm space-y-2">
                    <li className="flex items-start space-x-2">
                      <ChevronRight className="w-4 h-4 flex-shrink-0 mt-0.5" />
                      <span>
                        <strong>RTP is 97%:</strong> Over the long run, for every $100 wagered, the expected return is $97.
                        The house edge is 3%.
                      </span>
                    </li>
                    <li className="flex items-start space-x-2">
                      <ChevronRight className="w-4 h-4 flex-shrink-0 mt-0.5" />
                      <span>
                        <strong>Independent Events:</strong> Each tile selection is completely random and independent.
                        Previous results have NO effect on future outcomes.
                      </span>
                    </li>
                    <li className="flex items-start space-x-2">
                      <ChevronRight className="w-4 h-4 flex-shrink-0 mt-0.5" />
                      <span>
                        <strong>Gambler's Fallacy:</strong> There are no "hot" or "cold" patterns. Believing that
                        certain tiles are "due" to be safe is a common misconception.
                      </span>
                    </li>
                    <li className="flex items-start space-x-2">
                      <ChevronRight className="w-4 h-4 flex-shrink-0 mt-0.5" />
                      <span>
                        <strong>Play Responsibly:</strong> Set limits, never chase losses, and remember that the
                        house always has a mathematical advantage.
                      </span>
                    </li>
                  </ul>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Stats by Difficulty */}
      <section className="py-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-12">
            <h2 className="text-3xl font-bold text-tower-dark-100 mb-4">
              Statistics by Difficulty
            </h2>
            <p className="text-tower-dark-400">
              Compare performance metrics across all difficulty levels
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            {difficulties.map((diff) => {
              const diffStats = stats?.difficultyBreakdown?.[diff.id] || {
                games: 0,
                avgFloor: 0,
                winRate: 0,
              }
              const Icon = diff.icon

              return (
                <div key={diff.id} className={`stats-card border-t-4 ${diff.borderColor}`}>
                  <div className="flex items-center space-x-3 mb-4">
                    <div className={`w-10 h-10 rounded-lg ${diff.iconBg} flex items-center justify-center`}>
                      <Icon className={`w-5 h-5 ${diff.textColor}`} />
                    </div>
                    <div>
                      <h3 className={`font-bold ${diff.textColor}`}>{diff.name}</h3>
                      <p className="text-xs text-tower-dark-500">{diff.safeTiles}/{diff.totalTiles} safe tiles</p>
                    </div>
                  </div>

                  <div className="space-y-3">
                    <div className="flex justify-between items-center">
                      <span className="text-sm text-tower-dark-400">Games Played</span>
                      <span className="font-medium text-tower-dark-200">
                        {formatNumber(diffStats.games)}
                      </span>
                    </div>
                    <div className="flex justify-between items-center">
                      <span className="text-sm text-tower-dark-400">Avg Floor</span>
                      <span className="font-medium text-tower-dark-200">
                        {diffStats.avgFloor?.toFixed(1) || '-'}
                      </span>
                    </div>
                    <div className="flex justify-between items-center">
                      <span className="text-sm text-tower-dark-400">Win Rate</span>
                      <span className={`font-medium ${diff.textColor}`}>
                        {diffStats.winRate?.toFixed(1) || '-'}%
                      </span>
                    </div>
                    <div className="flex justify-between items-center">
                      <span className="text-sm text-tower-dark-400">Floor Multiplier</span>
                      <span className="font-medium text-tower-dark-200">
                        {diff.baseMultiplier.toFixed(2)}x
                      </span>
                    </div>
                  </div>
                </div>
              )
            })}
          </div>
        </div>
      </section>
    </div>
  )
}

export default HomePage
