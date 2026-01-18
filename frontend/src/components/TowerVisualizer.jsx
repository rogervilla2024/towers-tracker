import { useState, useEffect, useMemo } from 'react'
import { Building2, Star, Skull, CheckCircle, XCircle, ChevronUp, Trophy } from 'lucide-react'
import { difficulties } from './DifficultySelector'
import { formatMultiplier, formatPercentage } from '../utils/formatters'

function TowerVisualizer({
  difficulty = 'easy',
  currentFloor = 0,
  maxFloors = 10,
  revealedTiles = {},
  gameStatus = 'idle', // idle, playing, won, lost
  onTileClick = null,
  showProbabilities = true,
  animated = true,
}) {
  const [hoveredTile, setHoveredTile] = useState(null)

  const difficultyConfig = useMemo(() => {
    return difficulties.find(d => d.id === difficulty) || difficulties[0]
  }, [difficulty])

  const floors = useMemo(() => {
    const floorCount = maxFloors || difficultyConfig.maxFloors
    return Array.from({ length: floorCount }, (_, idx) => {
      const floorNum = floorCount - idx // Reverse so highest floor is at top
      const multiplier = Math.pow(difficultyConfig.baseMultiplier, floorNum)
      const cumulativeProb = Math.pow(difficultyConfig.floorProbability / 100, floorNum)

      return {
        number: floorNum,
        multiplier,
        cumulativeProb,
        tiles: Array.from({ length: difficultyConfig.totalTiles }, (_, tileIdx) => ({
          id: `${floorNum}-${tileIdx}`,
          floorNumber: floorNum,
          tileIndex: tileIdx,
          revealed: revealedTiles[`${floorNum}-${tileIdx}`] !== undefined,
          safe: revealedTiles[`${floorNum}-${tileIdx}`] === true,
        })),
        status: floorNum < currentFloor
          ? 'completed'
          : floorNum === currentFloor
            ? 'current'
            : 'locked',
      }
    })
  }, [difficulty, difficultyConfig, maxFloors, currentFloor, revealedTiles])

  const handleTileClick = (floor, tileIndex) => {
    if (onTileClick && floor.status === 'current') {
      onTileClick(floor.number, tileIndex)
    }
  }

  return (
    <div className="tower-container">
      {/* Tower Header */}
      <div className="flex items-center justify-between mb-6">
        <div className="flex items-center space-x-3">
          <div className={`w-10 h-10 rounded-lg ${difficultyConfig.iconBg} flex items-center justify-center`}>
            <Building2 className={`w-5 h-5 ${difficultyConfig.textColor}`} />
          </div>
          <div>
            <h3 className="text-lg font-bold text-tower-dark-100">Tower Climb</h3>
            <p className={`text-sm ${difficultyConfig.textColor}`}>{difficultyConfig.name} Mode</p>
          </div>
        </div>

        {/* Game Status */}
        <div className={`
          px-4 py-2 rounded-lg font-medium text-sm
          ${gameStatus === 'playing' ? 'bg-tower-gold-500/20 text-tower-gold-400 border border-tower-gold-500/50' : ''}
          ${gameStatus === 'won' ? 'bg-green-500/20 text-green-400 border border-green-500/50' : ''}
          ${gameStatus === 'lost' ? 'bg-red-500/20 text-red-400 border border-red-500/50' : ''}
          ${gameStatus === 'idle' ? 'bg-tower-dark-700 text-tower-dark-400 border border-tower-dark-600' : ''}
        `}>
          {gameStatus === 'idle' && 'Select a tile to start'}
          {gameStatus === 'playing' && `Floor ${currentFloor} - Choose wisely!`}
          {gameStatus === 'won' && 'Cashed out successfully!'}
          {gameStatus === 'lost' && 'Game Over - Hit a danger tile!'}
        </div>
      </div>

      {/* Tower Floors */}
      <div className="space-y-2">
        {floors.map((floor, floorIdx) => (
          <div
            key={floor.number}
            className={`
              tower-floor
              ${floor.status === 'completed' ? 'completed' : ''}
              ${floor.status === 'current' ? 'current' : ''}
              ${floor.status === 'locked' ? 'opacity-60' : ''}
              ${animated ? 'animate-tower-climb' : ''}
            `}
            style={animated ? { animationDelay: `${floorIdx * 50}ms` } : {}}
          >
            <div className="flex items-center justify-between">
              {/* Floor Info */}
              <div className="flex items-center space-x-4 min-w-[140px]">
                <div className={`
                  w-8 h-8 rounded-lg flex items-center justify-center text-sm font-bold
                  ${floor.status === 'completed' ? 'bg-green-500/20 text-green-400' : ''}
                  ${floor.status === 'current' ? `${difficultyConfig.iconBg} ${difficultyConfig.textColor}` : ''}
                  ${floor.status === 'locked' ? 'bg-tower-dark-700 text-tower-dark-500' : ''}
                `}>
                  {floor.status === 'completed' ? (
                    <CheckCircle className="w-4 h-4" />
                  ) : floor.number === floors.length ? (
                    <Trophy className="w-4 h-4" />
                  ) : (
                    floor.number
                  )}
                </div>
                <div>
                  <div className="text-sm font-medium text-tower-dark-200">
                    Floor {floor.number}
                  </div>
                  <div className={`text-xs ${difficultyConfig.textColor}`}>
                    {formatMultiplier(floor.multiplier)}
                  </div>
                </div>
              </div>

              {/* Tiles */}
              <div className="flex items-center space-x-2">
                {floor.tiles.map((tile) => (
                  <button
                    key={tile.id}
                    onClick={() => handleTileClick(floor, tile.tileIndex)}
                    onMouseEnter={() => setHoveredTile(tile.id)}
                    onMouseLeave={() => setHoveredTile(null)}
                    disabled={floor.status !== 'current' || tile.revealed || gameStatus === 'won' || gameStatus === 'lost'}
                    className={`
                      tile
                      ${tile.revealed ? 'revealed' : ''}
                      ${tile.revealed && tile.safe ? 'safe' : ''}
                      ${tile.revealed && !tile.safe ? 'danger' : ''}
                      ${floor.status !== 'current' && !tile.revealed ? 'cursor-not-allowed' : ''}
                      ${animated && tile.revealed ? 'animate-tile-reveal' : ''}
                    `}
                  >
                    {tile.revealed ? (
                      tile.safe ? (
                        <Star className="w-5 h-5 text-green-400" />
                      ) : (
                        <Skull className="w-5 h-5 text-red-400" />
                      )
                    ) : (
                      <span className="text-tower-dark-500 text-lg">?</span>
                    )}
                  </button>
                ))}
              </div>

              {/* Probability Info */}
              {showProbabilities && (
                <div className="hidden sm:flex items-center space-x-4 min-w-[120px] justify-end">
                  <div className="text-right">
                    <div className="text-xs text-tower-dark-500">Win Prob.</div>
                    <div className={`text-sm font-medium ${
                      floor.cumulativeProb > 0.5 ? 'text-green-400' :
                      floor.cumulativeProb > 0.2 ? 'text-tower-gold-400' :
                      floor.cumulativeProb > 0.05 ? 'text-orange-400' : 'text-red-400'
                    }`}>
                      {formatPercentage(floor.cumulativeProb * 100)}
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        ))}
      </div>

      {/* Ground Floor / Start */}
      <div className="mt-4 pt-4 border-t border-tower-dark-700">
        <div className="flex items-center justify-between text-sm">
          <div className="flex items-center space-x-2">
            <ChevronUp className="w-4 h-4 text-tower-gold-500" />
            <span className="text-tower-dark-400">Start climbing from here</span>
          </div>
          <div className="text-tower-dark-500">
            Base: 1.00x
          </div>
        </div>
      </div>

      {/* Tower Legend */}
      <div className="mt-6 p-4 bg-tower-dark-800/50 rounded-lg">
        <h4 className="text-sm font-medium text-tower-dark-300 mb-3">Legend</h4>
        <div className="flex flex-wrap gap-4 text-xs">
          <div className="flex items-center space-x-2">
            <div className="tile w-6 h-6 safe">
              <Star className="w-3 h-3 text-green-400" />
            </div>
            <span className="text-tower-dark-400">Safe Tile</span>
          </div>
          <div className="flex items-center space-x-2">
            <div className="tile w-6 h-6 danger">
              <Skull className="w-3 h-3 text-red-400" />
            </div>
            <span className="text-tower-dark-400">Danger Tile</span>
          </div>
          <div className="flex items-center space-x-2">
            <div className="tile w-6 h-6">
              <span className="text-tower-dark-500 text-xs">?</span>
            </div>
            <span className="text-tower-dark-400">Unknown</span>
          </div>
          <div className="flex items-center space-x-2">
            <div className="w-6 h-6 rounded bg-tower-dark-700 flex items-center justify-center">
              <Trophy className="w-3 h-3 text-tower-gold-400" />
            </div>
            <span className="text-tower-dark-400">Top Floor</span>
          </div>
        </div>
      </div>
    </div>
  )
}

export default TowerVisualizer
