"""
Towers Tracker - Backend API

FastAPI application for serving Towers game statistics.
This module provides REST API endpoints for accessing Towers game data
including games, statistics, and distribution analysis.

Author: Crash Games Team
Version: 1.0.0
"""

import logging
import os
from contextlib import asynccontextmanager
from datetime import datetime
from typing import Any, AsyncGenerator, Dict, List, Optional

import aiosqlite
from fastapi import Depends, FastAPI, HTTPException, Query, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from pydantic import BaseModel, Field

# Game-specific statistics
from game_stats import create_grid_game_router


# =============================================================================
# Logging Configuration
# =============================================================================

def setup_logger(name: str) -> logging.Logger:
    """
    Configure and return a logger with structured formatting.

    Args:
        name: The name of the logger (typically __name__).

    Returns:
        logging.Logger: Configured logger instance.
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

# Database path from environment variable with default fallback
DATABASE_PATH: str = os.getenv("DATABASE_PATH", "towers.db")

# CORS allowed origins - configurable via environment
ALLOWED_ORIGINS: List[str] = [
    "http://localhost:3000",
    "http://localhost:3001",
    os.getenv("FRONTEND_URL", "https://towerstracker.com"),
    os.getenv("SECONDARY_DOMAIN", "https://www.towerstracker.com"),
]

# Constants for difficulty levels
DIFFICULTY_LEVELS: List[str] = ["easy", "medium", "hard", "expert"]

# Towers payout tables
TOWERS_PAYOUTS: Dict[str, Dict] = {
    "easy": {
        "floors": 10,
        "multipliers": [1.47, 2.17, 3.2, 4.72, 6.96, 10.27, 15.15, 22.35, 32.97, 48.64]
    },
    "medium": {
        "floors": 10,
        "multipliers": [1.96, 3.84, 7.53, 14.76, 28.93, 56.69, 111.11, 217.78, 426.86, 836.65]
    },
    "hard": {
        "floors": 15,
        "multipliers": [1.96, 3.84, 7.53, 14.76, 28.93, 56.69, 111.11, 217.78, 426.86, 836.65,
                       1639.83, 3214.07, 6299.57, 12347.16, 24200.43]
    }
}


# =============================================================================
# Pydantic Models
# =============================================================================

class TowersGame(BaseModel):
    """
    Represents a single Towers game.

    Attributes:
        game_id: Unique identifier for the game.
        difficulty: Difficulty level (easy, medium, hard, expert).
        floors_climbed: Number of floors successfully climbed.
        max_floors: Maximum floors available for the difficulty.
        final_multiplier: Final multiplier achieved.
        outcome: Game outcome (cashed_out, fell).
        hash: Optional provably fair hash.
        created_at: Timestamp when the game was recorded.
    """
    game_id: str = Field(..., description="Unique identifier for the game")
    difficulty: str = Field(..., description="Difficulty level")
    floors_climbed: int = Field(..., ge=0, description="Floors successfully climbed")
    max_floors: int = Field(..., gt=0, description="Maximum floors available")
    final_multiplier: float = Field(..., ge=0, description="Final multiplier achieved")
    outcome: str = Field(..., description="Game outcome (cashed_out, fell)")
    hash: Optional[str] = Field(None, description="Provably fair hash")
    created_at: datetime = Field(..., description="Timestamp when game was recorded")


class GamesResponse(BaseModel):
    """
    Response model for paginated games endpoint.

    Attributes:
        items: List of TowersGame objects.
        total: Total number of games in the database.
    """
    items: List[TowersGame] = Field(..., description="List of Towers games")
    total: int = Field(..., ge=0, description="Total number of games")


class SummaryStats(BaseModel):
    """
    Summary statistics for all games.

    Attributes:
        total_games: Total number of games played.
        avg_floors_climbed: Average floors climbed across all games.
        avg_multiplier: Average final multiplier across all games.
        max_floors_reached: Highest floor ever reached.
        max_multiplier: Highest multiplier ever achieved.
        success_rate: Percentage of games that cashed out successfully.
        most_popular_difficulty: Most frequently played difficulty level.
    """
    total_games: int = Field(..., ge=0, description="Total number of games")
    avg_floors_climbed: float = Field(..., ge=0, description="Average floors climbed")
    avg_multiplier: float = Field(..., ge=0, description="Average final multiplier")
    max_floors_reached: int = Field(..., ge=0, description="Maximum floor reached")
    max_multiplier: float = Field(..., ge=0, description="Maximum multiplier achieved")
    success_rate: float = Field(..., ge=0, le=100, description="Success rate percentage")
    most_popular_difficulty: str = Field(..., description="Most popular difficulty level")


class DifficultyStats(BaseModel):
    """
    Statistics for a specific difficulty level.

    Attributes:
        total_games: Total games played at this difficulty.
        avg_floors: Average floors climbed at this difficulty.
        avg_multiplier: Average multiplier at this difficulty.
        max_floors_reached: Highest floor reached at this difficulty.
        max_multiplier: Highest multiplier at this difficulty.
        success_rate: Success rate at this difficulty.
    """
    total_games: int = Field(..., ge=0, description="Total games at this difficulty")
    avg_floors: float = Field(..., ge=0, description="Average floors climbed")
    avg_multiplier: float = Field(..., ge=0, description="Average multiplier")
    max_floors_reached: int = Field(..., ge=0, description="Maximum floor reached")
    max_multiplier: float = Field(..., ge=0, description="Maximum multiplier")
    success_rate: float = Field(..., ge=0, le=100, description="Success rate percentage")


class PayoutTable(BaseModel):
    """
    Payout table for a specific difficulty.

    Attributes:
        difficulty: Difficulty level.
        floors: Number of floors for this difficulty.
        multipliers: List of multipliers for each floor.
        rtp: Return to player percentage.
    """
    difficulty: str = Field(..., description="Difficulty level")
    floors: int = Field(..., gt=0, description="Number of floors")
    multipliers: List[float] = Field(..., description="Multiplier for each floor")
    rtp: float = Field(..., ge=0, le=100, description="Return to player percentage")


class HealthResponse(BaseModel):
    """
    Health check response model.

    Attributes:
        status: Current health status ('healthy' or 'unhealthy').
        game: Name of the game being tracked.
        provider: Game provider name.
        database: Database connection status.
        last_data_update: Timestamp of most recent data.
        timestamp: Current server timestamp.
    """
    status: str = Field(..., description="Health status")
    game: str = Field(..., description="Game name")
    provider: str = Field(..., description="Game provider")
    database: str = Field(..., description="Database connection status")
    last_data_update: Optional[str] = Field(None, description="Last data update timestamp")
    timestamp: str = Field(..., description="Current server timestamp")


class ErrorResponse(BaseModel):
    """
    Standardized error response model.

    Attributes:
        error: Error type identifier.
        detail: Human-readable error description.
        timestamp: When the error occurred.
        request_id: Optional request tracking ID.
    """
    error: str = Field(..., description="Error type identifier")
    detail: str = Field(..., description="Error description")
    timestamp: str = Field(..., description="Error timestamp")
    request_id: Optional[str] = Field(None, description="Request tracking ID")


# =============================================================================
# Database Connection Management
# =============================================================================

class DatabaseManager:
    """
    Manages database connections using context managers for proper cleanup.

    This class provides async context manager for database connections,
    ensuring connections are properly closed after use.
    """

    def __init__(self, db_path: str) -> None:
        """
        Initialize the database manager.

        Args:
            db_path: Path to the SQLite database file.
        """
        self.db_path = db_path

    @asynccontextmanager
    async def connect(self) -> AsyncGenerator[aiosqlite.Connection, None]:
        """
        Get a database connection using async context manager.

        Yields:
            aiosqlite.Connection: Database connection with Row factory set.

        Raises:
            DatabaseError: If connection cannot be established.
        """
        db: Optional[aiosqlite.Connection] = None
        try:
            db = await aiosqlite.connect(self.db_path)
            db.row_factory = aiosqlite.Row
            logger.debug(f"Database connection established to {self.db_path}")
            yield db
        except aiosqlite.Error as e:
            logger.error(f"Database connection error: {e}")
            raise HTTPException(
                status_code=503,
                detail="Database connection failed"
            ) from e
        finally:
            if db:
                await db.close()
                logger.debug("Database connection closed")


# Create singleton database manager
db_manager = DatabaseManager(DATABASE_PATH)


async def get_db() -> AsyncGenerator[aiosqlite.Connection, None]:
    """
    Dependency function for database connection injection.

    Yields:
        aiosqlite.Connection: Database connection.

    Example:
        @app.get("/api/data")
        async def get_data(db: aiosqlite.Connection = Depends(get_db)):
            cursor = await db.execute("SELECT * FROM table")
    """
    async with db_manager.connect() as db:
        yield db


# =============================================================================
# FastAPI Application Setup
# =============================================================================

app = FastAPI(
    title="Towers Tracker API",
    description="Real-time statistics API for Turbo Games Towers",
    version="1.0.0",
    docs_url="/docs",
    redoc_url="/redoc"
)


# =============================================================================
# CORS Configuration (Security Fix)
# =============================================================================

app.add_middleware(
    CORSMiddleware,
    allow_origins=ALLOWED_ORIGINS,
    allow_credentials=False,  # API doesn't require credentials
    allow_methods=["GET", "HEAD", "OPTIONS"],  # Read-only API
    allow_headers=["Content-Type", "Accept"],
    expose_headers=["Content-Length", "Content-Range"],
    max_age=3600,
)


# =============================================================================
# Exception Handlers
# =============================================================================

@app.exception_handler(Exception)
async def global_exception_handler(request: Request, exc: Exception) -> JSONResponse:
    """
    Global exception handler for unhandled exceptions.

    Args:
        request: The incoming request that caused the exception.
        exc: The exception that was raised.

    Returns:
        JSONResponse: Standardized error response with 500 status code.
    """
    logger.error(f"Unhandled exception: {exc}", exc_info=True)
    error_response = ErrorResponse(
        error="internal_error",
        detail="An internal server error occurred",
        timestamp=datetime.utcnow().isoformat(),
        request_id=request.headers.get("X-Request-ID")
    )
    return JSONResponse(
        status_code=500,
        content=error_response.model_dump()
    )


@app.exception_handler(HTTPException)
async def http_exception_handler(request: Request, exc: HTTPException) -> JSONResponse:
    """
    Handler for HTTP exceptions.

    Args:
        request: The incoming request.
        exc: The HTTPException that was raised.

    Returns:
        JSONResponse: Standardized error response.
    """
    logger.warning(f"HTTP exception: {exc.status_code} - {exc.detail}")
    error_response = ErrorResponse(
        error="http_error",
        detail=str(exc.detail),
        timestamp=datetime.utcnow().isoformat(),
        request_id=request.headers.get("X-Request-ID")
    )
    return JSONResponse(
        status_code=exc.status_code,
        content=error_response.model_dump()
    )


@app.exception_handler(ValueError)
async def value_error_handler(request: Request, exc: ValueError) -> JSONResponse:
    """
    Handler for validation errors.

    Args:
        request: The incoming request.
        exc: The ValueError that was raised.

    Returns:
        JSONResponse: Standardized error response with 422 status code.
    """
    logger.warning(f"Validation error: {exc}")
    error_response = ErrorResponse(
        error="validation_error",
        detail=str(exc),
        timestamp=datetime.utcnow().isoformat(),
        request_id=request.headers.get("X-Request-ID")
    )
    return JSONResponse(
        status_code=422,
        content=error_response.model_dump()
    )


# =============================================================================
# Startup Event
# =============================================================================

@app.on_event("startup")
async def startup() -> None:
    """
    Application startup event handler.

    Creates the database table and indexes if they don't exist.
    Logs the startup process for monitoring.
    """
    logger.info("Starting Towers Tracker API...")

    try:
        async with db_manager.connect() as db:
            # Create main table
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

            # Create indexes for performance
            await db.execute(
                "CREATE INDEX IF NOT EXISTS idx_difficulty ON towers_rounds(difficulty)"
            )
            await db.execute(
                "CREATE INDEX IF NOT EXISTS idx_outcome ON towers_rounds(outcome)"
            )
            await db.execute(
                "CREATE INDEX IF NOT EXISTS idx_created ON towers_rounds(created_at DESC)"
            )
            await db.execute(
                "CREATE INDEX IF NOT EXISTS idx_game_id ON towers_rounds(game_id)"
            )

            await db.commit()
            logger.info("Database initialized successfully")
    except Exception as e:
        logger.error(f"Failed to initialize database: {e}", exc_info=True)
        raise


# =============================================================================
# API Endpoints
# =============================================================================

@app.get("/api/games", response_model=GamesResponse)
async def get_games(
    limit: int = Query(
        default=50,
        ge=1,
        le=500,
        description="Maximum number of games to return (1-500)"
    ),
    offset: int = Query(
        default=0,
        ge=0,
        description="Number of games to skip (must be >= 0)"
    ),
    difficulty: Optional[str] = Query(
        default=None,
        description="Filter by difficulty level (easy, medium, hard, expert)"
    ),
    db: aiosqlite.Connection = Depends(get_db)
) -> GamesResponse:
    """
    Get paginated list of games.

    Retrieves games ordered by creation time (most recent first).
    Supports pagination and difficulty filtering.

    Args:
        limit: Maximum number of games to return (default: 50, max: 500).
        offset: Number of games to skip for pagination (default: 0).
        difficulty: Optional difficulty filter.
        db: Database connection (injected).

    Returns:
        GamesResponse: Paginated list of games with total count.

    Raises:
        HTTPException: If database query fails.

    Example:
        GET /api/games?limit=100&offset=0&difficulty=medium
        Response: {"items": [...], "total": 5000}
    """
    logger.debug(f"Fetching games with limit={limit}, offset={offset}, difficulty={difficulty}")

    try:
        # Build query based on filter
        if difficulty:
            if difficulty not in DIFFICULTY_LEVELS:
                raise HTTPException(
                    status_code=400,
                    detail=f"Invalid difficulty. Must be one of: {', '.join(DIFFICULTY_LEVELS)}"
                )
            count_query = "SELECT COUNT(*) FROM towers_rounds WHERE difficulty = ?"
            select_query = """
                SELECT game_id, difficulty, floors_climbed, max_floors,
                       final_multiplier, outcome, hash, created_at
                FROM towers_rounds
                WHERE difficulty = ?
                ORDER BY created_at DESC
                LIMIT ? OFFSET ?
            """
            count_params = (difficulty,)
            select_params = (difficulty, limit, offset)
        else:
            count_query = "SELECT COUNT(*) FROM towers_rounds"
            select_query = """
                SELECT game_id, difficulty, floors_climbed, max_floors,
                       final_multiplier, outcome, hash, created_at
                FROM towers_rounds
                ORDER BY created_at DESC
                LIMIT ? OFFSET ?
            """
            count_params = ()
            select_params = (limit, offset)

        # Get total count
        cursor = await db.execute(count_query, count_params)
        total = (await cursor.fetchone())[0]

        # Get paginated games
        cursor = await db.execute(select_query, select_params)
        rows = await cursor.fetchall()

        items = [
            TowersGame(
                game_id=row["game_id"],
                difficulty=row["difficulty"],
                floors_climbed=row["floors_climbed"],
                max_floors=row["max_floors"],
                final_multiplier=row["final_multiplier"],
                outcome=row["outcome"],
                hash=row["hash"],
                created_at=row["created_at"]
            )
            for row in rows
        ]

        logger.info(f"Retrieved {len(items)} games (total: {total})")
        return GamesResponse(items=items, total=total)

    except aiosqlite.Error as e:
        logger.error(f"Database error fetching games: {e}", exc_info=True)
        raise HTTPException(
            status_code=500,
            detail="Failed to fetch games from database"
        ) from e


@app.get("/api/stats/summary", response_model=SummaryStats)
async def get_summary(db: aiosqlite.Connection = Depends(get_db)) -> SummaryStats:
    """
    Get summary statistics for all games.

    Calculates aggregate statistics including averages, maximums,
    and success rates across all games.

    Args:
        db: Database connection (injected).

    Returns:
        SummaryStats: Aggregate statistics for all games.

    Raises:
        HTTPException: If database query fails.

    Example:
        GET /api/stats/summary
        Response: {"total_games": 5000, "avg_floors_climbed": 4.5, ...}
    """
    logger.debug("Fetching summary statistics")

    try:
        # Get main statistics in a single query
        cursor = await db.execute("""
            SELECT
                COUNT(*) as total,
                AVG(floors_climbed) as avg_floors,
                AVG(final_multiplier) as avg_mult,
                MAX(floors_climbed) as max_floors,
                MAX(final_multiplier) as max_mult,
                SUM(CASE WHEN outcome = 'cashed_out' THEN 1 ELSE 0 END) as success_count
            FROM towers_rounds
        """)
        row = await cursor.fetchone()

        # Get most popular difficulty
        cursor = await db.execute("""
            SELECT difficulty, COUNT(*) as cnt
            FROM towers_rounds
            GROUP BY difficulty
            ORDER BY cnt DESC
            LIMIT 1
        """)
        pop_diff_row = await cursor.fetchone()

        total = row[0] or 0
        success_count = row[5] or 0
        success_rate = (success_count / total * 100) if total > 0 else 0.0

        result = SummaryStats(
            total_games=total,
            avg_floors_climbed=round(row[1] or 0, 4),
            avg_multiplier=round(row[2] or 0, 4),
            max_floors_reached=row[3] or 0,
            max_multiplier=round(row[4] or 0, 4),
            success_rate=round(success_rate, 2),
            most_popular_difficulty=pop_diff_row[0] if pop_diff_row else "medium"
        )

        logger.info(f"Summary stats: {result.total_games} total games")
        return result

    except aiosqlite.Error as e:
        logger.error(f"Database error fetching summary: {e}", exc_info=True)
        raise HTTPException(
            status_code=500,
            detail="Failed to fetch summary statistics"
        ) from e


@app.get("/api/stats/by-difficulty", response_model=Dict[str, DifficultyStats])
async def get_stats_by_difficulty(
    db: aiosqlite.Connection = Depends(get_db)
) -> Dict[str, DifficultyStats]:
    """
    Get statistics broken down by difficulty level.

    Provides detailed statistics for each difficulty level including
    totals, averages, and success rates.

    Args:
        db: Database connection (injected).

    Returns:
        Dict[str, DifficultyStats]: Statistics for each difficulty level.

    Raises:
        HTTPException: If database query fails.

    Example:
        GET /api/stats/by-difficulty
        Response: {
            "easy": {"total_games": 1000, "avg_floors": 6.5, ...},
            "medium": {"total_games": 2000, "avg_floors": 4.2, ...},
            ...
        }
    """
    logger.debug("Fetching statistics by difficulty")

    try:
        result: Dict[str, DifficultyStats] = {}

        for difficulty in DIFFICULTY_LEVELS:
            # Get statistics for this difficulty
            cursor = await db.execute("""
                SELECT
                    COUNT(*) as total,
                    AVG(floors_climbed) as avg_floors,
                    AVG(final_multiplier) as avg_mult,
                    MAX(floors_climbed) as max_floors,
                    MAX(final_multiplier) as max_mult,
                    SUM(CASE WHEN outcome = 'cashed_out' THEN 1 ELSE 0 END) as success_count
                FROM towers_rounds
                WHERE difficulty = ?
            """, (difficulty,))
            row = await cursor.fetchone()

            total = row[0] or 0
            success_count = row[5] or 0
            success_rate = (success_count / total * 100) if total > 0 else 0.0

            result[difficulty] = DifficultyStats(
                total_games=total,
                avg_floors=round(row[1] or 0, 4),
                avg_multiplier=round(row[2] or 0, 4),
                max_floors_reached=row[3] or 0,
                max_multiplier=round(row[4] or 0, 4),
                success_rate=round(success_rate, 2)
            )

        logger.info(f"Difficulty stats calculated for {len(result)} levels")
        return result

    except aiosqlite.Error as e:
        logger.error(f"Database error fetching difficulty stats: {e}", exc_info=True)
        raise HTTPException(
            status_code=500,
            detail="Failed to fetch difficulty statistics"
        ) from e


@app.get("/api/payout-table", response_model=PayoutTable)
async def get_payout_table(
    difficulty: str = Query(
        default="medium",
        description="Difficulty level (easy, medium, hard)"
    )
) -> PayoutTable:
    """
    Get payout table for a specific difficulty level.

    Returns the multipliers for each floor at the specified difficulty.

    Args:
        difficulty: Difficulty level to get payout table for.

    Returns:
        PayoutTable: Payout information for the difficulty level.

    Raises:
        HTTPException: If difficulty level is invalid.

    Example:
        GET /api/payout-table?difficulty=medium
        Response: {
            "difficulty": "medium",
            "floors": 10,
            "multipliers": [1.96, 3.84, ...],
            "rtp": 97.0
        }
    """
    logger.debug(f"Fetching payout table for difficulty={difficulty}")

    # Default to medium if invalid difficulty
    if difficulty not in TOWERS_PAYOUTS:
        logger.warning(f"Invalid difficulty '{difficulty}', defaulting to 'medium'")
        difficulty = "medium"

    payout_data = TOWERS_PAYOUTS[difficulty]

    result = PayoutTable(
        difficulty=difficulty,
        floors=payout_data["floors"],
        multipliers=payout_data["multipliers"],
        rtp=97.0
    )

    logger.info(f"Payout table retrieved for {difficulty}")
    return result


@app.get("/api/health", response_model=HealthResponse)
async def health() -> HealthResponse:
    """
    Health check endpoint for monitoring and orchestration.

    Checks database connectivity and returns the service health status
    along with the timestamp of the most recent data update.

    Returns:
        HealthResponse: Service health status and metadata.

    Example:
        GET /api/health
        Response: {
            "status": "healthy",
            "game": "towers",
            "provider": "Turbo Games",
            "database": "connected",
            "last_data_update": "2026-01-17T10:30:00",
            "timestamp": "2026-01-17T10:35:00"
        }
    """
    logger.debug("Health check requested")

    try:
        async with db_manager.connect() as db:
            # Check database connectivity and get last update time
            cursor = await db.execute(
                "SELECT MAX(created_at) FROM towers_rounds"
            )
            last_update_row = await cursor.fetchone()
            last_update = last_update_row[0] if last_update_row and last_update_row[0] else None

            response = HealthResponse(
                status="healthy",
                game="towers",
                provider="Turbo Games",
                database="connected",
                last_data_update=str(last_update) if last_update else "No data",
                timestamp=datetime.utcnow().isoformat()
            )

            logger.info("Health check: healthy")
            return response

    except Exception as e:
        logger.error(f"Health check failed: {e}", exc_info=True)
        return HealthResponse(
            status="unhealthy",
            game="towers",
            provider="Turbo Games",
            database="disconnected",
            last_data_update=None,
            timestamp=datetime.utcnow().isoformat()
        )


# =============================================================================
# Main Entry Point
# =============================================================================


# Game-specific statistics router
grid_stats_router = create_grid_game_router(db_manager, "towers", "towers")
app.include_router(grid_stats_router)


if __name__ == "__main__":
    import uvicorn

    logger.info("Starting Towers Tracker API server...")
    uvicorn.run(app, host="0.0.0.0", port=8010)
