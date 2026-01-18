import { useState, useEffect, useCallback, useRef } from 'react'

const API_BASE_URL = '/api'
const WS_URL = `ws://${window.location.hostname}:8010/ws`

/**
 * Custom hook for fetching and managing Towers game statistics
 */
export function useStats() {
  const [stats, setStats] = useState(null)
  const [recentGames, setRecentGames] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [connected, setConnected] = useState(false)
  const wsRef = useRef(null)
  const reconnectTimeoutRef = useRef(null)

  // Fetch initial stats from REST API
  const fetchStats = useCallback(async () => {
    try {
      setLoading(true)
      setError(null)

      const [statsResponse, gamesResponse] = await Promise.all([
        fetch(`${API_BASE_URL}/stats`),
        fetch(`${API_BASE_URL}/games/recent?limit=50`),
      ])

      if (!statsResponse.ok || !gamesResponse.ok) {
        throw new Error('Failed to fetch data')
      }

      const statsData = await statsResponse.json()
      const gamesData = await gamesResponse.json()

      setStats(statsData)
      setRecentGames(gamesData.games || gamesData || [])
    } catch (err) {
      console.error('Error fetching stats:', err)
      setError(err.message)
      // Set demo data if API is not available
      setStats(getDemoStats())
      setRecentGames(getDemoGames())
    } finally {
      setLoading(false)
    }
  }, [])

  // Connect to WebSocket for real-time updates
  const connectWebSocket = useCallback(() => {
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      return
    }

    try {
      wsRef.current = new WebSocket(WS_URL)

      wsRef.current.onopen = () => {
        console.log('WebSocket connected')
        setConnected(true)
        setError(null)
      }

      wsRef.current.onmessage = (event) => {
        try {
          const data = JSON.parse(event.data)

          if (data.type === 'game_result') {
            // Add new game to the beginning of the list
            setRecentGames(prev => [data.game, ...prev.slice(0, 49)])

            // Update stats if provided
            if (data.stats) {
              setStats(data.stats)
            }
          } else if (data.type === 'stats_update') {
            setStats(data.stats)
          }
        } catch (err) {
          console.error('Error parsing WebSocket message:', err)
        }
      }

      wsRef.current.onclose = () => {
        console.log('WebSocket disconnected')
        setConnected(false)

        // Attempt to reconnect after 5 seconds
        reconnectTimeoutRef.current = setTimeout(() => {
          connectWebSocket()
        }, 5000)
      }

      wsRef.current.onerror = (err) => {
        console.error('WebSocket error:', err)
        setConnected(false)
      }
    } catch (err) {
      console.error('Failed to connect WebSocket:', err)
      setConnected(false)
    }
  }, [])

  // Initial fetch and WebSocket connection
  useEffect(() => {
    fetchStats()
    connectWebSocket()

    return () => {
      if (wsRef.current) {
        wsRef.current.close()
      }
      if (reconnectTimeoutRef.current) {
        clearTimeout(reconnectTimeoutRef.current)
      }
    }
  }, [fetchStats, connectWebSocket])

  // Manual refresh function
  const refresh = useCallback(() => {
    fetchStats()
  }, [fetchStats])

  return {
    stats,
    recentGames,
    loading,
    error,
    connected,
    refresh,
  }
}

/**
 * Custom hook for fetching difficulty-specific statistics
 */
export function useDifficultyStats(difficulty) {
  const [stats, setStats] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)

  useEffect(() => {
    const fetchDifficultyStats = async () => {
      if (!difficulty) return

      try {
        setLoading(true)
        const response = await fetch(`${API_BASE_URL}/stats/difficulty/${difficulty}`)

        if (!response.ok) {
          throw new Error('Failed to fetch difficulty stats')
        }

        const data = await response.json()
        setStats(data)
      } catch (err) {
        console.error('Error fetching difficulty stats:', err)
        setError(err.message)
        setStats(getDemoDifficultyStats(difficulty))
      } finally {
        setLoading(false)
      }
    }

    fetchDifficultyStats()
  }, [difficulty])

  return { stats, loading, error }
}

/**
 * Custom hook for fetching floor-specific statistics
 */
export function useFloorStats(difficulty, floor) {
  const [stats, setStats] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)

  useEffect(() => {
    const fetchFloorStats = async () => {
      if (!difficulty || floor === undefined) return

      try {
        setLoading(true)
        const response = await fetch(`${API_BASE_URL}/stats/floor/${difficulty}/${floor}`)

        if (!response.ok) {
          throw new Error('Failed to fetch floor stats')
        }

        const data = await response.json()
        setStats(data)
      } catch (err) {
        console.error('Error fetching floor stats:', err)
        setError(err.message)
        setStats(null)
      } finally {
        setLoading(false)
      }
    }

    fetchFloorStats()
  }, [difficulty, floor])

  return { stats, loading, error }
}

// Demo data generators for development/fallback
function getDemoStats() {
  return {
    totalGames: 15847,
    totalBets: 2584920.50,
    totalWins: 2507371.89,
    avgFloorReached: 3.8,
    maxFloorReached: 10,
    difficultyBreakdown: {
      easy: { games: 6250, avgFloor: 4.2, winRate: 68.5 },
      medium: { games: 4890, avgFloor: 3.6, winRate: 52.3 },
      hard: { games: 3127, avgFloor: 2.8, winRate: 38.7 },
      expert: { games: 1580, avgFloor: 1.9, winRate: 22.4 },
    },
    rtp: 97.0,
    houseEdge: 3.0,
    lastUpdated: new Date().toISOString(),
  }
}

function getDemoGames() {
  const difficulties = ['easy', 'medium', 'hard', 'expert']
  const games = []

  for (let i = 0; i < 50; i++) {
    const difficulty = difficulties[Math.floor(Math.random() * difficulties.length)]
    const maxFloors = difficulty === 'easy' ? 10 : difficulty === 'medium' ? 8 : difficulty === 'hard' ? 6 : 5
    const floorReached = Math.floor(Math.random() * maxFloors) + 1
    const won = Math.random() > 0.4
    const betAmount = [0.10, 0.50, 1.00, 5.00, 10.00][Math.floor(Math.random() * 5)]

    const multipliers = { easy: 1.31, medium: 1.47, hard: 1.96, expert: 2.94 }
    const payout = won ? betAmount * Math.pow(multipliers[difficulty], floorReached) : 0

    games.push({
      id: `game-${Date.now()}-${i}`,
      difficulty,
      floorReached,
      won,
      cashedOut: won,
      betAmount,
      payout,
      timestamp: new Date(Date.now() - i * 30000).toISOString(),
    })
  }

  return games
}

function getDemoDifficultyStats(difficulty) {
  const baseStats = {
    easy: { avgFloor: 4.2, winRate: 68.5, totalGames: 6250, topPayout: 847.32 },
    medium: { avgFloor: 3.6, winRate: 52.3, totalGames: 4890, topPayout: 1245.67 },
    hard: { avgFloor: 2.8, winRate: 38.7, totalGames: 3127, topPayout: 2156.89 },
    expert: { avgFloor: 1.9, winRate: 22.4, totalGames: 1580, topPayout: 4523.45 },
  }

  return baseStats[difficulty] || baseStats.easy
}

export default useStats
