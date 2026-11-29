"""Login with NIRF for Python projects (Flask, Django, FastAPI and others).

NIRF (https://accounts.nirf.org.bd) is an OpenID Connect provider. This package signs NIRF
staff in to your project: authorization code flow with PKCE, verified ID tokens, and NIRF's
back-channel sign-out messages. See README.md.
"""

from .client import MemoryCache, NirfLogin
from .errors import NirfLoginError

__all__ = ["MemoryCache", "NirfLogin", "NirfLoginError"]
__version__ = "1.0.0"
