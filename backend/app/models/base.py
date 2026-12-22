"""Shared helpers for SQLAlchemy models."""

from datetime import datetime, timezone


def utc_now() -> datetime:
    """Return current UTC timestamp (naive for consistent SQLite/PostgreSQL storage)."""
    return datetime.now(timezone.utc).replace(tzinfo=None)
