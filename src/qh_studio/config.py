from dataclasses import dataclass
from ipaddress import ip_address
from os import environ
from pathlib import Path

from sqlalchemy.engine import make_url


@dataclass(frozen=True)
class Settings:
    database_url: str
    asset_dir: Path
    fixture_password: str
    host: str = "127.0.0.1"
    provider_token: str = ""
    malware_scanner: Path | None = None

    def __post_init__(self):
        url = make_url(self.database_url)
        if url.drivername != "postgresql+psycopg" or not url.host or not url.database:
            raise ValueError("A dedicated PostgreSQL database URL is required")
        database_host = url.host.casefold()
        if database_host != "localhost":
            try:
                database_is_local = ip_address(database_host).is_loopback
            except ValueError:
                database_is_local = False
            if not database_is_local:
                raise ValueError("Mock Studio must use a local PostgreSQL database")
        if not ip_address(self.host).is_loopback:
            raise ValueError("Mock Studio must bind to a loopback address")
        if not self.asset_dir.is_absolute() or not self.fixture_password:
            raise ValueError("Configure an absolute private asset path and a fixture password")
        if self.malware_scanner is not None and (not self.malware_scanner.is_absolute() or not self.malware_scanner.is_file()):
            raise ValueError("The configured malware scanner must be an absolute executable path")

    @classmethod
    def from_env(cls):
        if environ.get("QH_MODE") != "mock":
            raise ValueError("Set QH_MODE=mock to enable the isolated prototype")
        return cls(
            environ["QH_DATABASE_URL"],
            Path(environ["QH_ASSET_DIR"]),
            environ["QH_FIXTURE_PASSWORD"],
            environ.get("QH_HOST", "127.0.0.1"),
            environ.get("QH_MOCK_PROVIDER_TOKEN", ""),
            Path(environ["QH_MALWARE_SCANNER"]) if environ.get("QH_MALWARE_SCANNER") else None,
        )
