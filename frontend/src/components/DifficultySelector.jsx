import { useState } from 'react'
import { Shield, Flame, Skull, Zap, CheckCircle, Info } from 'lucide-react'

const difficulties = [
  {
    id: 'easy',
    name: 'Easy',
    icon: Shield,
    description: 'Best for beginners',
    safeTiles: 3,
    totalTiles: 4,
    floorProbability: 75,
    baseMultiplier: 1.31,
    maxFloors: 10,
    color: 'green',
    bgGradient: 'from-green-600 to-green-700',
    borderColor: 'border-green-500',
    textColor: 'text-green-400',
    iconBg: 'bg-green-500/20',
  },
  {
    id: 'medium',
    name: 'Medium',
    icon: Flame,
    description: 'Balanced risk/reward',
    safeTiles: 2,
    totalTiles: 3,
    floorProbability: 66.67,
    baseMultiplier: 1.47,
    maxFloors: 8,
    color: 'gold',
    bgGradient: 'from-tower-gold-600 to-tower-gold-700',
    borderColor: 'border-tower-gold-500',
    textColor: 'text-tower-gold-400',
    iconBg: 'bg-tower-gold-500/20',
  },
  {
    id: 'hard',
    name: 'Hard',
    icon: Zap,
    description: 'Higher risk, higher reward',
    safeTiles: 1,
    totalTiles: 2,
    floorProbability: 50,
    baseMultiplier: 1.96,
    maxFloors: 6,
    color: 'orange',
    bgGradient: 'from-orange-600 to-orange-700',
    borderColor: 'border-orange-500',
    textColor: 'text-orange-400',
    iconBg: 'bg-orange-500/20',
  },
  {
    id: 'expert',
    name: 'Expert',
    icon: Skull,
    description: 'Maximum risk for pros',
    safeTiles: 1,
    totalTiles: 3,
    floorProbability: 33.33,
    baseMultiplier: 2.94,
    maxFloors: 5,
    color: 'red',
    bgGradient: 'from-red-600 to-red-700',
    borderColor: 'border-red-500',
    textColor: 'text-red-400',
    iconBg: 'bg-red-500/20',
  },
]

function DifficultySelector({ selectedDifficulty, onSelect, showProbabilityInfo = true }) {
  const [hoveredDifficulty, setHoveredDifficulty] = useState(null)

  const displayDifficulty = hoveredDifficulty || difficulties.find(d => d.id === selectedDifficulty) || difficulties[0]

  return (
    <div className="space-y-6">
      {/* Difficulty Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {difficulties.map((difficulty) => {
          const Icon = difficulty.icon
          const isSelected = selectedDifficulty === difficulty.id

          return (
            <button
              key={difficulty.id}
              onClick={() => onSelect(difficulty.id)}
              onMouseEnter={() => setHoveredDifficulty(difficulty)}
              onMouseLeave={() => setHoveredDifficulty(null)}
              className={`
                difficulty-card ${difficulty.id} ${isSelected ? 'selected' : ''}
                text-left transition-all duration-300
              `}
            >
              {/* Icon */}
              <div className={`w-12 h-12 rounded-xl ${difficulty.iconBg} flex items-center justify-center mb-4`}>
                <Icon className={`w-6 h-6 ${difficulty.textColor}`} />
              </div>

              {/* Title */}
              <div className="flex items-center justify-between mb-2">
                <h3 className={`text-lg font-bold ${difficulty.textColor}`}>
                  {difficulty.name}
                </h3>
                {isSelected && (
                  <CheckCircle className={`w-5 h-5 ${difficulty.textColor}`} />
                )}
              </div>

              {/* Description */}
              <p className="text-sm text-tower-dark-400 mb-4">
                {difficulty.description}
              </p>

              {/* Quick Stats */}
              <div className="space-y-2 text-sm">
                <div className="flex justify-between">
                  <span className="text-tower-dark-500">Win Chance/Floor:</span>
                  <span className={difficulty.textColor}>{difficulty.floorProbability.toFixed(1)}%</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-tower-dark-500">Multiplier/Floor:</span>
                  <span className="text-tower-dark-200">{difficulty.baseMultiplier.toFixed(2)}x</span>
                </div>
              </div>

              {/* Selection Indicator */}
              <div className={`
                absolute bottom-0 left-0 right-0 h-1 rounded-b-xl transition-all duration-300
                ${isSelected ? `bg-gradient-to-r ${difficulty.bgGradient}` : 'bg-transparent'}
              `} />
            </button>
          )
        })}
      </div>

      {/* Probability Information Panel */}
      {showProbabilityInfo && (
        <div className="stats-card">
          <div className="flex items-center space-x-2 mb-4">
            <Info className={`w-5 h-5 ${displayDifficulty.textColor}`} />
            <h3 className="text-lg font-semibold text-tower-dark-100">
              {displayDifficulty.name} Mode - Probability Breakdown
            </h3>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Tile Configuration */}
            <div>
              <h4 className="text-sm font-medium text-tower-dark-400 mb-3">Tile Configuration</h4>
              <div className="flex items-center space-x-4 mb-4">
                <div className="flex space-x-2">
                  {Array.from({ length: displayDifficulty.totalTiles }).map((_, idx) => (
                    <div
                      key={idx}
                      className={`
                        w-10 h-10 rounded-lg flex items-center justify-center text-sm font-bold
                        ${idx < displayDifficulty.safeTiles
                          ? 'bg-green-500/20 border border-green-500 text-green-400'
                          : 'bg-red-500/20 border border-red-500 text-red-400'
                        }
                      `}
                    >
                      {idx < displayDifficulty.safeTiles ? 'S' : 'X'}
                    </div>
                  ))}
                </div>
                <div className="text-sm text-tower-dark-400">
                  <p>{displayDifficulty.safeTiles} safe / {displayDifficulty.totalTiles - displayDifficulty.safeTiles} danger</p>
                  <p className={`${displayDifficulty.textColor} font-medium`}>
                    {displayDifficulty.floorProbability.toFixed(2)}% success rate per floor
                  </p>
                </div>
              </div>
            </div>

            {/* Multiplier Progression */}
            <div>
              <h4 className="text-sm font-medium text-tower-dark-400 mb-3">Multiplier Progression</h4>
              <div className="grid grid-cols-5 gap-2 text-center text-sm">
                {[1, 2, 3, 4, 5].map((floor) => {
                  const multiplier = Math.pow(displayDifficulty.baseMultiplier, floor)
                  return (
                    <div key={floor} className="bg-tower-dark-800 rounded-lg py-2 px-1">
                      <div className="text-tower-dark-500 text-xs mb-1">F{floor}</div>
                      <div className={`font-bold ${displayDifficulty.textColor}`}>
                        {multiplier.toFixed(2)}x
                      </div>
                    </div>
                  )
                })}
              </div>
            </div>
          </div>

          {/* Win Probability Table */}
          <div className="mt-6">
            <h4 className="text-sm font-medium text-tower-dark-400 mb-3">Cumulative Win Probability</h4>
            <div className="overflow-x-auto">
              <table className="payout-table">
                <thead>
                  <tr>
                    <th>Floor</th>
                    <th>Multiplier</th>
                    <th>Win Probability</th>
                    <th>Expected Value (per $1)</th>
                  </tr>
                </thead>
                <tbody>
                  {Array.from({ length: Math.min(displayDifficulty.maxFloors, 8) }).map((_, idx) => {
                    const floor = idx + 1
                    const multiplier = Math.pow(displayDifficulty.baseMultiplier, floor)
                    const winProb = Math.pow(displayDifficulty.floorProbability / 100, floor)
                    const expectedValue = multiplier * winProb

                    return (
                      <tr key={floor}>
                        <td className="font-medium text-tower-dark-200">Floor {floor}</td>
                        <td className={displayDifficulty.textColor}>{multiplier.toFixed(2)}x</td>
                        <td className="text-tower-dark-300">{(winProb * 100).toFixed(2)}%</td>
                        <td className={expectedValue >= 0.97 ? 'text-green-400' : 'text-red-400'}>
                          ${expectedValue.toFixed(4)}
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>

            {/* RTP Note */}
            <div className="mt-4 p-3 bg-tower-dark-800/50 rounded-lg text-sm text-tower-dark-400">
              <p>
                <span className="text-tower-gold-400 font-medium">Note:</span> The expected value reflects the game's 97% RTP.
                Each floor has independent probability - past results do not affect future outcomes.
                This is the mathematical reality of all casino games.
              </p>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

export { difficulties }
export default DifficultySelector
