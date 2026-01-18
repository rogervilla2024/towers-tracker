/**
 * Format a number as currency
 * @param {number} value - The value to format
 * @param {string} currency - Currency code (default: USD)
 * @param {number} decimals - Number of decimal places
 * @returns {string} Formatted currency string
 */
export function formatCurrency(value, currency = 'USD', decimals = 2) {
  if (value === null || value === undefined || isNaN(value)) {
    return '$0.00'
  }

  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: currency,
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(value)
}

/**
 * Format a number with thousand separators
 * @param {number} value - The value to format
 * @param {number} decimals - Number of decimal places
 * @returns {string} Formatted number string
 */
export function formatNumber(value, decimals = 0) {
  if (value === null || value === undefined || isNaN(value)) {
    return '0'
  }

  return new Intl.NumberFormat('en-US', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(value)
}

/**
 * Format a number as percentage
 * @param {number} value - The value to format (0-100 or 0-1)
 * @param {number} decimals - Number of decimal places
 * @param {boolean} isDecimal - Whether the value is in decimal form (0-1)
 * @returns {string} Formatted percentage string
 */
export function formatPercentage(value, decimals = 2, isDecimal = false) {
  if (value === null || value === undefined || isNaN(value)) {
    return '0.00%'
  }

  const percentage = isDecimal ? value * 100 : value
  return `${percentage.toFixed(decimals)}%`
}

/**
 * Format a multiplier value
 * @param {number} value - The multiplier value
 * @param {number} decimals - Number of decimal places
 * @returns {string} Formatted multiplier string
 */
export function formatMultiplier(value, decimals = 2) {
  if (value === null || value === undefined || isNaN(value)) {
    return '1.00x'
  }

  return `${value.toFixed(decimals)}x`
}

/**
 * Format a timestamp as relative time
 * @param {Date|string|number} timestamp - The timestamp to format
 * @returns {string} Relative time string
 */
export function formatRelativeTime(timestamp) {
  const date = new Date(timestamp)
  const now = new Date()
  const diffMs = now - date
  const diffSeconds = Math.floor(diffMs / 1000)
  const diffMinutes = Math.floor(diffSeconds / 60)
  const diffHours = Math.floor(diffMinutes / 60)
  const diffDays = Math.floor(diffHours / 24)

  if (diffSeconds < 60) {
    return 'just now'
  } else if (diffMinutes < 60) {
    return `${diffMinutes}m ago`
  } else if (diffHours < 24) {
    return `${diffHours}h ago`
  } else if (diffDays < 7) {
    return `${diffDays}d ago`
  } else {
    return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
  }
}

/**
 * Format a timestamp as full date/time
 * @param {Date|string|number} timestamp - The timestamp to format
 * @returns {string} Formatted date/time string
 */
export function formatDateTime(timestamp) {
  const date = new Date(timestamp)
  return date.toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  })
}

/**
 * Format floor number with ordinal suffix
 * @param {number} floor - The floor number
 * @returns {string} Floor with ordinal suffix
 */
export function formatFloor(floor) {
  if (floor === null || floor === undefined || isNaN(floor)) {
    return 'Ground'
  }

  const suffixes = ['th', 'st', 'nd', 'rd']
  const value = Math.abs(floor)
  const suffix = suffixes[(value % 100 >= 11 && value % 100 <= 13) ? 0 : Math.min(value % 10, 4)] || 'th'

  return `${floor}${suffix} Floor`
}

/**
 * Format probability as odds
 * @param {number} probability - Probability as decimal (0-1)
 * @returns {string} Formatted odds string
 */
export function formatOdds(probability) {
  if (probability === null || probability === undefined || isNaN(probability) || probability <= 0) {
    return 'N/A'
  }

  if (probability >= 1) {
    return '1:1'
  }

  const odds = (1 / probability) - 1
  return `1:${odds.toFixed(2)}`
}

/**
 * Calculate and format payout multiplier for a given floor and difficulty
 * @param {number} floor - Current floor (1-indexed)
 * @param {string} difficulty - Difficulty level
 * @returns {number} Payout multiplier
 */
export function calculatePayout(floor, difficulty) {
  const difficultyConfig = {
    easy: { safeTiles: 3, totalTiles: 4, baseMultiplier: 1.31 },
    medium: { safeTiles: 2, totalTiles: 3, baseMultiplier: 1.47 },
    hard: { safeTiles: 1, totalTiles: 2, baseMultiplier: 1.96 },
    expert: { safeTiles: 1, totalTiles: 3, baseMultiplier: 2.94 },
  }

  const config = difficultyConfig[difficulty.toLowerCase()]
  if (!config) return 1

  // Compound multiplier for each floor climbed
  return Math.pow(config.baseMultiplier, floor)
}

/**
 * Calculate win probability for reaching a specific floor
 * @param {number} floor - Target floor (1-indexed)
 * @param {string} difficulty - Difficulty level
 * @returns {number} Probability as decimal (0-1)
 */
export function calculateWinProbability(floor, difficulty) {
  const difficultyConfig = {
    easy: { safeTiles: 3, totalTiles: 4 },     // 75% per floor
    medium: { safeTiles: 2, totalTiles: 3 },   // 66.67% per floor
    hard: { safeTiles: 1, totalTiles: 2 },     // 50% per floor
    expert: { safeTiles: 1, totalTiles: 3 },   // 33.33% per floor
  }

  const config = difficultyConfig[difficulty.toLowerCase()]
  if (!config) return 0

  const floorProbability = config.safeTiles / config.totalTiles
  return Math.pow(floorProbability, floor)
}

/**
 * Get difficulty color class
 * @param {string} difficulty - Difficulty level
 * @returns {string} Tailwind color class
 */
export function getDifficultyColor(difficulty) {
  const colors = {
    easy: 'text-green-400',
    medium: 'text-tower-gold-400',
    hard: 'text-orange-400',
    expert: 'text-red-400',
  }
  return colors[difficulty.toLowerCase()] || 'text-tower-dark-400'
}

/**
 * Get difficulty background color class
 * @param {string} difficulty - Difficulty level
 * @returns {string} Tailwind background color class
 */
export function getDifficultyBgColor(difficulty) {
  const colors = {
    easy: 'bg-green-500',
    medium: 'bg-tower-gold-500',
    hard: 'bg-orange-500',
    expert: 'bg-red-500',
  }
  return colors[difficulty.toLowerCase()] || 'bg-tower-dark-500'
}

/**
 * Truncate a string to a maximum length
 * @param {string} str - The string to truncate
 * @param {number} maxLength - Maximum length
 * @returns {string} Truncated string with ellipsis if needed
 */
export function truncateString(str, maxLength = 20) {
  if (!str || str.length <= maxLength) {
    return str || ''
  }
  return `${str.substring(0, maxLength)}...`
}

/**
 * Format a hash or ID for display
 * @param {string} hash - The hash to format
 * @param {number} startChars - Number of characters to show at start
 * @param {number} endChars - Number of characters to show at end
 * @returns {string} Formatted hash
 */
export function formatHash(hash, startChars = 6, endChars = 4) {
  if (!hash || hash.length <= startChars + endChars) {
    return hash || ''
  }
  return `${hash.substring(0, startChars)}...${hash.substring(hash.length - endChars)}`
}
