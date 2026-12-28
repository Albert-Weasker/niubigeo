"""NiubiGEO official Python SDK and CLI client for https://api.niubigeo.ai/v1."""

from .client import DEFAULT_API_BASE_URL, NiubiGEOClient, NiubiGEOError

__all__ = ["DEFAULT_API_BASE_URL", "NiubiGEOClient", "NiubiGEOError", "__version__"]
__version__ = "1.1.1"
