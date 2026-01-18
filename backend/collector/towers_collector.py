"""
Towers Data Collector

Collects game data from Turbo Games Towers.
Uses Playwright for browser automation and WebSocket interception.

This module provides:
- WebSocket message interception for real-time data collection
- Database persistence for collected games
- Test data generation for development

Note: This is a template collector. The actual implementation
depends on Turbo Games' demo structure and WebSocket/API endpoints.

Author: Crash Games Team
Version: 1.0.0
"""

import asyncio
import hashlib
import json
import logging
import os
from datetime import datetime
from typing import Any, Dict, List, Optional, Union

import aiosqlite
from playwright.async_api import async_playwright, Page, WebSocket


# =============================================================================
# Logging Configuration
# =============================================================================

def setup_logger(name: str) -> logging.Logger:
    """
    Configure and return a logger with structured JSON formatting.

    Args:
        name: The name of the logger (typically __name__).

    Returns:
        logging.Logger: Configured logger instance with JSON output.
    """
    logger = logging.getLogger(name)
    if not logger.handlers:
        handler = logging.StreamHandler()
        formatter = logging.Formatter(
            '{"timestamp": "%(asctime)s", "level": "%(levelname)s", '
            '"logger": "%(name)s", "module": "%(module)s", '
            '"function": "%(funcName)s", "line": %(lineno)d, '
            '"message": "%(message)s"}'
        )
        handler.setFormatter(formatter)
        logger.addHandler(handler)
        logger.setLevel(logging.INFO)
    return logger


logger = setup_logger(__name__)


# =============================================================================
# Configuration
# =============================================================================

DATABASE_PATH: str = os.getenv("DATABASE_PATH", "towers.db")

# Known field names for game data extraction from various message formats
GAME_ID_FIELDS: List[str] = [
    'gameId', 'id', 'game_id', 'sessionId', 'roundId'
]

DIFFICULTY_FIELDS: List[str] = [
    'difficulty', 'mode', 'level', 'risk'
]

FLOORS_CLIMBED_FIELDS: List[str] = [
    'floorsClimbed', 'floors_climbed', 'floors', 'currentFloor', 'level'
]

MULTIPLIER_FIELDS: List[str] = [
    'multiplier', 'payout', 'currentMultiplier', 'finalMultiplier', 'mult'
]

# Message types that indicate game events
START_MESSAGE_TYPES: List[str] = [
    'game_start', 'start', 'new_game', 'new_climb', 'begin'
]

CLIMB_MESSAGE_TYPES: List[str] = [
    'floor_cleared', 'climb', 'safe', 'success', 'next_floor'
]

FAIL_MESSAGE_TYPES: List[str] = [
    'trap', 'fell', 'game_over', 'lose', 'failed', 'busted'
]

CASHOUT_MESSAGE_TYPES: List[str] = [
    'cashout', 'cash_out', 'collect', 'win', 'withdraw'
]

HISTORY_MESSAGE_TYPES: List[str] = [
    'history', 'climb_history', 'game_history', 'past_games'
]

# Difficulty levels and their configurations
DIFFICULTY_CONFIGS: Dict[str, Dict] = {
    "easy": {"max_floors": 10},
    "medium": {"max_floors": 10},
    "hard": {"max_floors": 15},
    "expert": {"max_floors": 20}
}


# =============================================================================
# Custom Exceptions
# =============================================================================

class CollectorError(Exception):
    """Base exception for collector errors."""
    pass


class DatabaseError(CollectorError):
    """Raised when database operations fail."""
    pass


class ConnectionError(CollectorError):
    """Raised when connection to data source fails."""
    pass


class ParseError(CollectorError):
    """Raised when message parsing fails."""
    pass


# =============================================================================
# Towers Collector Class
# =============================================================================

class TowersCollector:
    """
    Collects Towers game data from Turbo Games using Playwright.

    This collector uses browser automation to intercept WebSocket messages
    and extract game data in real-time.

    Attributes:
        db_path: Path to the SQLite database file.
        running: Flag indicating if collection is active.
        games_collected: Counter of successfully collected games.
        current_game: Currently active game session data.
        max_retries: Maximum number of retry attempts for failed operations.
        retry_delay: Base delay between retries in seconds.

    Example:
        collector = TowersCollector()
        await collector.run(demo_url="https://demo.turbogames.io/towers")
    """

    def __init__(
        self,
        db_path: Optional[str] = None,
        max_retries: int = 5,
        retry_delay: float = 2.0
    ) -> None:
        """
        Initialize the Towers collector.

        Args:
            db_path: Path to SQLite database. Defaults to DATABASE_PATH env var.
            max_retries: Maximum retry attempts for failed operations.
            retry_delay: Base delay between retries in seconds.
        """
        self.db_path: str = db_path or DATABASE_PATH
        self.running: bool = False
        self.games_collected: int = 0
        self.current_game: Optional[Dict[str, Any]] = None
        self.max_retries: int = max_retries
        self.retry_delay: float = retry_delay

        logger.info(f"TowersCollector initialized with db_path={self.db_path}")

    async def init_db(self) -> None:
        """
        Initialize the database schema.

        Creates the towers_rounds table if it doesn't exist.

        Raises:
            DatabaseError: If database initialization fails.
        """
        logger.info("Initializing database...")

        try:
            async with aiosqlite.connect(self.db_path) as db:
                await db.execute("""
                    CREATE TABLE IF NOT EXISTS towers_rounds (
                        id INTEGER PRIMARY KEY AUTOINCREMENT,
                        game_id TEXT UNIQUE NOT NULL,
                        difficulty TEXT NOT NULL,
                        floors_climbed INTEGER NOT NULL,
                        max_floors INTEGER NOT NULL,
                        final_multiplier REAL NOT NULL,
                        outcome TEXT NOT NULL,
                        hash TEXT,
                        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
                    )
                """)
                await db.execute(
                    "CREATE INDEX IF NOT EXISTS idx_difficulty ON towers_rounds(difficulty)"
                )
                await db.execute(
                    "CREATE INDEX IF NOT EXISTS idx_outcome ON towers_rounds(outcome)"
                )
                await db.execute(
                    "CREATE INDEX IF NOT EXISTS idx_created ON towers_rounds(created_at DESC)"
                )
                await db.commit()
                logger.info("Database initialized successfully")
        except aiosqlite.Error as e:
            logger.error(f"Database initialization failed: {e}", exc_info=True)
            raise DatabaseError(f"Failed to initialize database: {e}") from e

    async def save_game(
        self,
        game_id: str,
        difficulty: str,
        floors_climbed: int,
        max_floors: int,
        final_multiplier: float,
        outcome: str,
        hash_value: Optional[str] = None
    ) -> bool:
        """
        Save a completed game to the database.

        Args:
            game_id: Unique identifier for the game.
            difficulty: Difficulty level (easy, medium, hard, expert).
            floors_climbed: Number of floors climbed.
            max_floors: Maximum floors available.
            final_multiplier: Final multiplier achieved.
            outcome: Game outcome (cashed_out, fell).
            hash_value: Optional provably fair hash.

        Returns:
            bool: True if game was saved successfully, False otherwise.

        Raises:
            ValueError: If multiplier or floors values are invalid.
        """
        # Validate inputs
        if floors_climbed < 0:
            logger.error(f"Invalid floors_climbed value: {floors_climbed} (must be >= 0)")
            raise ValueError(f"Floors climbed must be non-negative, got {floors_climbed}")

        if max_floors <= 0:
            logger.error(f"Invalid max_floors value: {max_floors} (must be > 0)")
            raise ValueError(f"Max floors must be positive, got {max_floors}")

        if final_multiplier < 0:
            logger.error(f"Invalid multiplier value: {final_multiplier} (must be >= 0)")
            raise ValueError(f"Multiplier must be non-negative, got {final_multiplier}")

        try:
            async with aiosqlite.connect(self.db_path) as db:
                await db.execute(
                    """INSERT OR IGNORE INTO towers_rounds
                       (game_id, difficulty, floors_climbed, max_floors,
                        final_multiplier, outcome, hash)
                       VALUES (?, ?, ?, ?, ?, ?, ?)""",
                    (game_id, difficulty, floors_climbed, max_floors,
                     final_multiplier, outcome, hash_value)
                )
                await db.commit()
                self.games_collected += 1

                outcome_status = "✅" if outcome == "cashed_out" else "❌"
                logger.info(
                    f"Game saved: {outcome_status} game_id={game_id}, "
                    f"difficulty={difficulty}, floors={floors_climbed}/{max_floors}, "
                    f"multiplier={final_multiplier:.2f}x, outcome={outcome}, "
                    f"total_collected={self.games_collected}"
                )
                return True
        except aiosqlite.IntegrityError:
            logger.debug(f"Game {game_id} already exists (duplicate)")
            return False
        except aiosqlite.Error as e:
            logger.error(f"Failed to save game {game_id}: {e}", exc_info=True)
            return False

    async def collect_with_playwright(self, demo_url: str) -> None:
        """
        Collect data using Playwright browser automation.

        Intercepts WebSocket messages from the game to extract game data.
        Implements exponential backoff for reconnection attempts.

        Args:
            demo_url: URL of the demo game to collect data from.

        Raises:
            ConnectionError: If unable to connect after max retries.
        """
        logger.info(f"Starting Playwright collection from {demo_url}")

        retry_count: int = 0

        while self.running and retry_count < self.max_retries:
            try:
                async with async_playwright() as p:
                    browser = await p.chromium.launch(headless=True)
                    context = await browser.new_context(
                        viewport={"width": 1920, "height": 1080},
                        user_agent="Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36"
                    )
                    page = await context.new_page()

                    # Set up WebSocket message handler
                    page.on("websocket", lambda ws: self._setup_websocket_handler(ws))

                    try:
                        await page.goto(demo_url, wait_until="networkidle", timeout=60000)
                        logger.info("Page loaded successfully, monitoring for games...")

                        # Reset retry count on successful connection
                        retry_count = 0

                        # Keep collecting while running
                        while self.running:
                            await asyncio.sleep(1)

                    except Exception as e:
                        logger.error(f"Page navigation error: {e}", exc_info=True)
                        raise

                    finally:
                        await browser.close()
                        logger.info("Browser closed")

            except Exception as e:
                retry_count += 1
                wait_time = self.retry_delay * (2 ** (retry_count - 1))  # Exponential backoff

                logger.warning(
                    f"Collection failed (attempt {retry_count}/{self.max_retries}): {e}. "
                    f"Retrying in {wait_time:.1f}s..."
                )

                if retry_count < self.max_retries:
                    await asyncio.sleep(wait_time)
                else:
                    logger.error(f"Max retries ({self.max_retries}) exceeded. Stopping collection.")
                    raise ConnectionError(
                        f"Failed to connect after {self.max_retries} attempts"
                    ) from e

    def _setup_websocket_handler(self, ws: WebSocket) -> None:
        """
        Set up handlers for WebSocket message events.

        Args:
            ws: Playwright WebSocket object.
        """
        logger.info(f"WebSocket connected: {ws.url}")

        def on_message(payload: str) -> None:
            """Handle incoming WebSocket message."""
            try:
                self._process_websocket_message(payload)
            except Exception as e:
                logger.error(f"Error processing WebSocket message: {e}", exc_info=True)

        ws.on("framereceived", lambda payload: on_message(payload))
        ws.on("close", lambda: logger.info(f"WebSocket closed: {ws.url}"))

    def _process_websocket_message(self, message: str) -> None:
        """
        Process a raw WebSocket message.

        Args:
            message: Raw WebSocket message string.
        """
        try:
            data = json.loads(message) if isinstance(message, str) else message
            self.parse_ws_message(data)
        except json.JSONDecodeError as e:
            logger.debug(f"Non-JSON message received: {message[:100]}...")
        except Exception as e:
            logger.error(f"Failed to process message: {e}", exc_info=True)

    def parse_ws_message(self, data: Union[Dict[str, Any], List, Any]) -> None:
        """
        Parse WebSocket message to extract Towers game data.

        This method attempts to extract game information from various
        possible message formats used by different game providers.

        Args:
            data: Parsed WebSocket message (dict, list, or other).

        Note:
            The actual message format depends on Turbo Games' API structure.
            This implementation handles common patterns found in tower games.
        """
        if not isinstance(data, dict):
            logger.debug(f"Skipping non-dict message: {type(data)}")
            return

        msg_type = self._extract_message_type(data)

        # Game started
        if msg_type and msg_type.lower() in START_MESSAGE_TYPES:
            self._handle_game_start(data)

        # Floor climbed successfully
        elif msg_type and msg_type.lower() in CLIMB_MESSAGE_TYPES:
            self._handle_floor_cleared(data)

        # Hit trap / fell
        elif msg_type and msg_type.lower() in FAIL_MESSAGE_TYPES:
            self._handle_game_failed(data)

        # Cashed out
        elif msg_type and msg_type.lower() in CASHOUT_MESSAGE_TYPES:
            self._handle_cashout(data)

        # History
        elif msg_type and msg_type.lower() in HISTORY_MESSAGE_TYPES:
            self._handle_history(data)

    def _handle_game_start(self, data: Dict[str, Any]) -> None:
        """
        Handle game start message.

        Args:
            data: Message data dictionary.
        """
        game_id = self._extract_game_id(data)
        if game_id is None:
            game_id = self._generate_game_id()

        difficulty = self._extract_difficulty(data) or "medium"
        max_floors = self._get_max_floors_for_difficulty(difficulty)

        self.current_game = {
            "id": game_id,
            "difficulty": difficulty,
            "max_floors": max_floors,
            "floors_climbed": 0,
            "multiplier": 0.0,
            "hash": data.get("hash")
        }

        logger.info(f"New game started: id={game_id}, difficulty={difficulty}")

    def _handle_floor_cleared(self, data: Dict[str, Any]) -> None:
        """
        Handle floor cleared message.

        Args:
            data: Message data dictionary.
        """
        if not self.current_game:
            logger.debug("Floor cleared but no active game")
            return

        self.current_game["floors_climbed"] += 1
        multiplier = self._extract_multiplier(data)
        if multiplier is not None:
            self.current_game["multiplier"] = multiplier

        logger.info(
            f"Floor {self.current_game['floors_climbed']} cleared - "
            f"{self.current_game['multiplier']:.2f}x"
        )

    def _handle_game_failed(self, data: Dict[str, Any]) -> None:
        """
        Handle game failed (fell) message.

        Args:
            data: Message data dictionary.
        """
        if not self.current_game:
            logger.debug("Game failed but no active game")
            return

        asyncio.create_task(
            self.save_game(
                self.current_game["id"],
                self.current_game["difficulty"],
                self.current_game["floors_climbed"],
                self.current_game["max_floors"],
                0.0,  # Lost
                "fell",
                self.current_game.get("hash")
            )
        )
        self.current_game = None

    def _handle_cashout(self, data: Dict[str, Any]) -> None:
        """
        Handle cashout (win) message.

        Args:
            data: Message data dictionary.
        """
        if not self.current_game:
            logger.debug("Cashout but no active game")
            return

        multiplier = self._extract_multiplier(data)
        if multiplier is None:
            multiplier = self.current_game["multiplier"]

        asyncio.create_task(
            self.save_game(
                self.current_game["id"],
                self.current_game["difficulty"],
                self.current_game["floors_climbed"],
                self.current_game["max_floors"],
                multiplier,
                "cashed_out",
                self.current_game.get("hash")
            )
        )
        self.current_game = None

    def _handle_history(self, data: Dict[str, Any]) -> None:
        """
        Handle history message containing multiple past games.

        Args:
            data: Message data dictionary.
        """
        games = data.get("games") or data.get("climbs") or data.get("history") or []

        for game in games:
            game_id = game.get("id") or game.get("gameId")
            if not game_id:
                continue

            difficulty = game.get("difficulty") or "medium"
            floors_climbed = game.get("floorsClimbed") or game.get("floors") or 0
            max_floors = self._get_max_floors_for_difficulty(difficulty)
            multiplier = game.get("multiplier") or game.get("payout") or 0.0
            won = game.get("won") or game.get("success")
            outcome = "cashed_out" if won else "fell"

            asyncio.create_task(
                self.save_game(
                    str(game_id),
                    difficulty,
                    floors_climbed,
                    max_floors,
                    multiplier,
                    outcome
                )
            )

    def _extract_message_type(self, data: Dict[str, Any]) -> Optional[str]:
        """
        Extract message type from data dictionary.

        Args:
            data: Message data dictionary.

        Returns:
            Optional[str]: Message type if found, None otherwise.
        """
        for field in ['type', 't', 'action', 'event', 'messageType', 'cmd']:
            if field in data:
                return str(data[field])
        return None

    def _extract_game_id(self, data: Dict[str, Any]) -> Optional[str]:
        """
        Extract game ID from data dictionary.

        Args:
            data: Message data dictionary.

        Returns:
            Optional[str]: Game ID if found, None otherwise.
        """
        for field in GAME_ID_FIELDS:
            if field in data:
                return str(data[field])
        return None

    def _extract_difficulty(self, data: Dict[str, Any]) -> Optional[str]:
        """
        Extract difficulty level from data dictionary.

        Args:
            data: Message data dictionary.

        Returns:
            Optional[str]: Difficulty level if found, None otherwise.
        """
        for field in DIFFICULTY_FIELDS:
            if field in data:
                return str(data[field]).lower()
        return None

    def _extract_multiplier(self, data: Dict[str, Any]) -> Optional[float]:
        """
        Extract multiplier value from data dictionary.

        Args:
            data: Message data dictionary.

        Returns:
            Optional[float]: Multiplier value if found and valid, None otherwise.
        """
        for field in MULTIPLIER_FIELDS:
            if field in data:
                try:
                    value = data[field]
                    if isinstance(value, (int, float)):
                        return float(value)
                    elif isinstance(value, str):
                        return float(value)
                except (ValueError, TypeError) as e:
                    logger.debug(f"Failed to convert {field}={data[field]} to float: {e}")
                    continue
        return None

    def _get_max_floors_for_difficulty(self, difficulty: str) -> int:
        """
        Get maximum floors for a difficulty level.

        Args:
            difficulty: Difficulty level.

        Returns:
            int: Maximum floors for the difficulty.
        """
        return DIFFICULTY_CONFIGS.get(difficulty, {"max_floors": 10})["max_floors"]

    def _generate_game_id(self) -> str:
        """
        Generate unique game ID.

        Returns:
            str: Generated game ID.
        """
        timestamp = datetime.now().isoformat()
        return hashlib.md5(timestamp.encode()).hexdigest()[:12]

    async def generate_test_data(self, count: int = 100) -> None:
        """
        Generate test data for development and testing.

        Creates simulated Towers games with realistic distribution.

        Args:
            count: Number of test games to generate.
        """
        import random

        logger.info(f"Generating {count} test games...")

        difficulties = ["easy", "medium", "hard", "expert"]

        for i in range(count):
            difficulty = random.choice(difficulties)
            max_floors = self._get_max_floors_for_difficulty(difficulty)

            # Simulate success rate based on difficulty
            success_rates = {"easy": 0.6, "medium": 0.4, "hard": 0.2, "expert": 0.1}
            success_rate = success_rates.get(difficulty, 0.4)

            # Determine outcome
            if random.random() < success_rate:
                # Successful cashout
                floors_climbed = random.randint(3, max_floors)
                # Generate realistic multiplier based on floors climbed
                base_mult = 1.5 ** floors_climbed
                multiplier = round(base_mult + random.uniform(-base_mult * 0.2, base_mult * 0.2), 2)
                outcome = "cashed_out"
            else:
                # Failed (fell)
                floors_climbed = random.randint(0, max_floors - 1)
                multiplier = 0.0
                outcome = "fell"

            game_id = f"test_{datetime.now().timestamp()}_{i}"

            try:
                await self.save_game(
                    game_id,
                    difficulty,
                    floors_climbed,
                    max_floors,
                    multiplier,
                    outcome
                )
            except ValueError as e:
                logger.warning(f"Skipping invalid test game: {e}")

            # Small delay to avoid overwhelming the database
            await asyncio.sleep(0.01)

        logger.info(f"Test data generation complete: {count} games created")

    async def run(
        self,
        demo_url: Optional[str] = None,
        test_mode: bool = False,
        duration_minutes: int = 60
    ) -> None:
        """
        Main collection loop.

        Initializes the database and starts data collection from either
        a live demo URL or generates test data.

        Args:
            demo_url: URL of the demo game to collect from.
            test_mode: If True, generate test data instead of collecting.
            duration_minutes: How long to collect data (minutes).

        Raises:
            ValueError: If neither demo_url nor test_mode is specified.
        """
        logger.info("Starting Towers collector...")

        await self.init_db()
        self.running = True

        try:
            if test_mode:
                logger.info("Running in test mode - generating test data")
                await self.generate_test_data(1000)
            elif demo_url:
                logger.info(f"Collecting from demo URL: {demo_url}")
                await self.collect_with_playwright(demo_url)
            else:
                error_msg = "No demo URL provided and not in test mode"
                logger.error(error_msg)
                raise ValueError(error_msg)
        except Exception as e:
            logger.error(f"Collection failed: {e}", exc_info=True)
            raise
        finally:
            self.running = False
            logger.info(
                f"Collector stopped. Total games collected: {self.games_collected}"
            )

    def stop(self) -> None:
        """
        Stop the collector gracefully.

        Sets the running flag to False, which will cause the collection
        loop to exit on its next iteration.
        """
        logger.info("Stop requested - collector will shut down gracefully")
        self.running = False


# =============================================================================
# Main Entry Point
# =============================================================================

async def main() -> None:
    """
    Main entry point for the collector.

    Parses command line arguments and starts the collector in either
    test mode or live collection mode.
    """
    import sys

    collector = TowersCollector()

    # Check for test mode flag
    test_mode = "--test" in sys.argv

    if test_mode:
        logger.info("Starting in test mode")
        await collector.run(test_mode=True)
    else:
        # Try to collect from Turbo Games demo
        demo_url = os.getenv("DEMO_URL", "https://demo.turbogames.io/towers")
        logger.info(f"Starting collection from: {demo_url}")
        logger.info("Note: This may require additional configuration based on Turbo Games' demo structure")

        try:
            await collector.run(demo_url=demo_url, duration_minutes=60)
        except KeyboardInterrupt:
            logger.info("Received keyboard interrupt")
            collector.stop()
        except Exception as e:
            logger.error(f"Collector failed: {e}", exc_info=True)
            raise


if __name__ == "__main__":
    asyncio.run(main())
