import React, { useState, useMemo, useCallback } from 'react';

/**
 * Floor Climb Calculator - Towers Game
 * Visual tower climbing simulator with floor-by-floor probability
 */
export function FloorClimbCalculator({ rtp = 97 }) {
  const [difficulty, setDifficulty] = useState('medium');
  const [currentFloor, setCurrentFloor] = useState(0);
  const [isClimbing, setIsClimbing] = useState(false);
  const [gameState, setGameState] = useState('idle');
  const [selectedTile, setSelectedTile] = useState(null);
  const [safeTiles, setSafeTiles] = useState([]);
  const [betAmount, setBetAmount] = useState(10);
  const [stats, setStats] = useState({ games: 0, maxFloor: 0, profit: 0 });

  // Difficulty configurations
  const difficulties = {
    easy: {
      name: 'Easy',
      tilesPerFloor: 4,
      safeTilesPerFloor: 3,
      maxFloors: 9,
      color: 'bg-green-500',
      description: '3/4 tiles safe (75%)'
    },
    medium: {
      name: 'Medium',
      tilesPerFloor: 3,
      safeTilesPerFloor: 2,
      maxFloors: 9,
      color: 'bg-yellow-500',
      description: '2/3 tiles safe (67%)'
    },
    hard: {
      name: 'Hard',
      tilesPerFloor: 2,
      safeTilesPerFloor: 1,
      maxFloors: 9,
      color: 'bg-red-500',
      description: '1/2 tiles safe (50%)'
    },
    extreme: {
      name: 'Extreme',
      tilesPerFloor: 4,
      safeTilesPerFloor: 1,
      maxFloors: 9,
      color: 'bg-purple-500',
      description: '1/4 tiles safe (25%)'
    }
  };

  const config = difficulties[difficulty];

  // Calculate multipliers and probabilities for each floor
  const floorData = useMemo(() => {
    const data = [];
    let cumulativeProb = 1;
    let multiplier = 1;
    const safeProbPerFloor = config.safeTilesPerFloor / config.tilesPerFloor;

    for (let floor = 1; floor <= config.maxFloors; floor++) {
      cumulativeProb *= safeProbPerFloor;
      multiplier = (1 / cumulativeProb) * (rtp / 100);

      data.push({
        floor,
        probability: cumulativeProb * 100,
        multiplier,
        profit: betAmount * (multiplier - 1),
        floorProbability: safeProbPerFloor * 100
      });
    }

    return data;
  }, [difficulty, config, rtp, betAmount]);

  // Start new game
  const startGame = useCallback(() => {
    // Generate safe tiles for each floor
    const newSafeTiles = [];
    for (let f = 0; f < config.maxFloors; f++) {
      const floorSafe = new Set();
      while (floorSafe.size < config.safeTilesPerFloor) {
        floorSafe.add(Math.floor(Math.random() * config.tilesPerFloor));
      }
      newSafeTiles.push(floorSafe);
    }
    setSafeTiles(newSafeTiles);
    setCurrentFloor(0);
    setSelectedTile(null);
    setGameState('playing');
    setIsClimbing(false);
  }, [config]);

  // Select a tile
  const selectTile = useCallback((tileIdx) => {
    if (gameState !== 'playing' || isClimbing) return;

    setSelectedTile(tileIdx);
    setIsClimbing(true);

    setTimeout(() => {
      const isSafe = safeTiles[currentFloor]?.has(tileIdx);

      if (isSafe) {
        const newFloor = currentFloor + 1;
        setCurrentFloor(newFloor);

        if (newFloor === config.maxFloors) {
          // Reached top!
          const winAmount = floorData[newFloor - 1].profit;
          setGameState('won');
          setStats(prev => ({
            games: prev.games + 1,
            maxFloor: Math.max(prev.maxFloor, newFloor),
            profit: prev.profit + winAmount
          }));
        }
      } else {
        // Hit a trap!
        setGameState('lost');
        setStats(prev => ({
          games: prev.games + 1,
          maxFloor: Math.max(prev.maxFloor, currentFloor),
          profit: prev.profit - betAmount
        }));
      }

      setIsClimbing(false);
      setSelectedTile(null);
    }, 500);
  }, [gameState, isClimbing, currentFloor, safeTiles, config.maxFloors, floorData, betAmount]);

  // Cash out
  const cashOut = useCallback(() => {
    if (gameState !== 'playing' || currentFloor === 0) return;

    const winAmount = floorData[currentFloor - 1].profit;
    setGameState('won');
    setStats(prev => ({
      games: prev.games + 1,
      maxFloor: Math.max(prev.maxFloor, currentFloor),
      profit: prev.profit + winAmount
    }));
  }, [gameState, currentFloor, floorData]);

  // Get tile display
  const getTileDisplay = (floor, tileIdx) => {
    if (gameState === 'lost' || gameState === 'won') {
      const isSafe = safeTiles[floor]?.has(tileIdx);
      return isSafe ? '💎' : '💀';
    }
    if (floor < currentFloor) {
      return safeTiles[floor]?.has(tileIdx) ? '💎' : '?';
    }
    if (floor === currentFloor && selectedTile === tileIdx) {
      return '⬆️';
    }
    return '?';
  };

  const getTileClass = (floor, tileIdx) => {
    if (gameState === 'lost' || gameState === 'won') {
      const isSafe = safeTiles[floor]?.has(tileIdx);
      return isSafe ? 'bg-green-600' : 'bg-red-600';
    }
    if (floor < currentFloor) {
      return 'bg-green-700';
    }
    if (floor === currentFloor) {
      return 'bg-blue-600 hover:bg-blue-500 cursor-pointer';
    }
    return 'bg-gray-700';
  };

  return (
    <div className="bg-gray-800 rounded-xl p-6 border border-gray-700">
      <h3 className="text-xl font-bold text-white mb-4 flex items-center gap-2">
        <span className="text-2xl">🏗️</span>
        Floor Climb Calculator
        <span className="text-xs bg-cyan-600 text-white px-2 py-1 rounded ml-2">TOWERS</span>
      </h3>

      {/* Difficulty Selector */}
      <div className="bg-gray-900 rounded-lg p-4 mb-6">
        <h4 className="text-white font-medium mb-3">Select Difficulty</h4>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          {Object.entries(difficulties).map(([key, diff]) => (
            <button
              key={key}
              onClick={() => setDifficulty(key)}
              disabled={gameState === 'playing'}
              className={`p-3 rounded-lg text-center transition-all ${
                difficulty === key
                  ? `${diff.color} ring-2 ring-white`
                  : 'bg-gray-700 hover:bg-gray-600'
              }`}
            >
              <div className="text-white font-bold">{diff.name}</div>
              <div className="text-xs text-gray-200">{diff.description}</div>
            </button>
          ))}
        </div>
      </div>

      {/* Tower Visualization */}
      <div className="bg-gray-900 rounded-lg p-4 mb-6">
        <div className="flex gap-4">
          {/* Tower */}
          <div className="flex-1">
            <div className="flex flex-col-reverse gap-2">
              {Array.from({ length: config.maxFloors }).map((_, floorIdx) => (
                <div key={floorIdx} className="flex items-center gap-2">
                  <div className="w-8 text-right text-sm text-gray-400">
                    {floorIdx + 1}F
                  </div>
                  <div className="flex gap-2">
                    {Array.from({ length: config.tilesPerFloor }).map((_, tileIdx) => (
                      <button
                        key={tileIdx}
                        onClick={() => floorIdx === currentFloor && gameState === 'playing' && selectTile(tileIdx)}
                        disabled={floorIdx !== currentFloor || gameState !== 'playing' || isClimbing}
                        className={`w-12 h-12 rounded-lg flex items-center justify-center text-xl font-bold transition-all ${getTileClass(floorIdx, tileIdx)} ${
                          floorIdx === currentFloor && gameState === 'playing' ? 'animate-pulse' : ''
                        }`}
                      >
                        {getTileDisplay(floorIdx, tileIdx)}
                      </button>
                    ))}
                  </div>
                  <div className="text-yellow-400 font-bold text-sm">
                    {floorData[floorIdx]?.multiplier.toFixed(2)}x
                  </div>
                  <div className="text-gray-500 text-xs">
                    ({floorData[floorIdx]?.probability.toFixed(1)}%)
                  </div>
                </div>
              ))}
              {/* Ground floor (start) */}
              <div className="flex items-center gap-2">
                <div className="w-8 text-right text-sm text-gray-400">🏠</div>
                <div className={`flex-1 h-12 rounded-lg flex items-center justify-center ${
                  currentFloor === 0 ? 'bg-green-700' : 'bg-gray-700'
                }`}>
                  <span className="text-white font-bold">START</span>
                </div>
              </div>
            </div>
          </div>

          {/* Floor Stats */}
          <div className="w-48 bg-gray-800 rounded-lg p-3">
            <h5 className="text-white font-medium mb-2">Floor Info</h5>
            {currentFloor > 0 && currentFloor <= config.maxFloors && (
              <div className="space-y-2 text-sm">
                <div className="flex justify-between">
                  <span className="text-gray-400">Current Floor</span>
                  <span className="text-white font-bold">{currentFloor}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-400">Multiplier</span>
                  <span className="text-yellow-400 font-bold">
                    {floorData[currentFloor - 1]?.multiplier.toFixed(2)}x
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-400">Cash Out</span>
                  <span className="text-green-400 font-bold">
                    ${floorData[currentFloor - 1]?.profit.toFixed(2)}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-400">Next Floor</span>
                  <span className="text-blue-400 font-bold">
                    {floorData[currentFloor]?.floorProbability.toFixed(0)}%
                  </span>
                </div>
              </div>
            )}
            {currentFloor === 0 && (
              <div className="text-gray-400 text-sm">Start climbing to see stats</div>
            )}
          </div>
        </div>
      </div>

      {/* Controls */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
        <div>
          <label className="block text-gray-400 text-xs mb-1">Bet Amount ($)</label>
          <input
            type="number"
            value={betAmount}
            onChange={(e) => setBetAmount(parseFloat(e.target.value) || 1)}
            disabled={gameState === 'playing'}
            className="w-full bg-gray-900 border border-gray-700 rounded px-3 py-2 text-white"
          />
        </div>
        <div>
          <label className="block text-gray-400 text-xs mb-1">Max Payout</label>
          <div className="bg-gray-900 rounded px-3 py-2 text-yellow-400 font-bold">
            ${floorData[config.maxFloors - 1]?.profit.toFixed(2)}
          </div>
        </div>
        <div>
          <label className="block text-gray-400 text-xs mb-1">Top Floor Chance</label>
          <div className="bg-gray-900 rounded px-3 py-2 text-red-400 font-bold">
            {floorData[config.maxFloors - 1]?.probability.toFixed(2)}%
          </div>
        </div>
        <div>
          <label className="block text-gray-400 text-xs mb-1">Games Played</label>
          <div className="bg-gray-900 rounded px-3 py-2 text-white font-bold">
            {stats.games}
          </div>
        </div>
      </div>

      {/* Action Buttons */}
      <div className="flex gap-3 mb-6">
        {gameState === 'idle' && (
          <button
            onClick={startGame}
            className="flex-1 py-3 bg-green-600 hover:bg-green-700 text-white rounded-lg font-bold"
          >
            START CLIMB (${betAmount})
          </button>
        )}
        {gameState === 'playing' && (
          <>
            <button
              onClick={cashOut}
              disabled={currentFloor === 0}
              className="flex-1 py-3 bg-yellow-600 hover:bg-yellow-700 disabled:bg-gray-600 text-white rounded-lg font-bold"
            >
              CASH OUT ${currentFloor > 0 ? floorData[currentFloor - 1]?.profit.toFixed(2) : '0.00'}
            </button>
          </>
        )}
        {(gameState === 'won' || gameState === 'lost') && (
          <button
            onClick={startGame}
            className="flex-1 py-3 bg-blue-600 hover:bg-blue-700 text-white rounded-lg font-bold"
          >
            PLAY AGAIN
          </button>
        )}
      </div>

      {/* Probability Table */}
      <div className="bg-gray-900 rounded-lg p-4 mb-4">
        <h4 className="text-white font-medium mb-2">Floor Probability Table ({config.name})</h4>
        <div className="grid grid-cols-9 gap-2 text-xs text-center">
          {floorData.map((floor, idx) => (
            <div key={idx} className={`p-2 rounded ${
              idx + 1 === currentFloor ? 'bg-blue-600' : 'bg-gray-800'
            }`}>
              <div className="text-gray-400">{floor.floor}F</div>
              <div className="text-yellow-400 font-bold">{floor.multiplier.toFixed(1)}x</div>
              <div className="text-gray-500">{floor.probability.toFixed(1)}%</div>
            </div>
          ))}
        </div>
      </div>

      {/* Stats */}
      <div className="bg-gray-900 rounded-lg p-4">
        <h4 className="text-white font-medium mb-2">Session Stats</h4>
        <div className="grid grid-cols-3 gap-4 text-center">
          <div>
            <div className="text-xs text-gray-400">Games</div>
            <div className="text-xl font-bold text-white">{stats.games}</div>
          </div>
          <div>
            <div className="text-xs text-gray-400">Highest Floor</div>
            <div className="text-xl font-bold text-cyan-400">{stats.maxFloor}F</div>
          </div>
          <div>
            <div className="text-xs text-gray-400">Profit</div>
            <div className={`text-xl font-bold ${stats.profit >= 0 ? 'text-green-400' : 'text-red-400'}`}>
              {stats.profit >= 0 ? '+' : ''}${stats.profit.toFixed(2)}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default FloorClimbCalculator;
