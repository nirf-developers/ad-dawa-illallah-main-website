from __future__ import annotations

MESSAGES = {
    "failed": "Login with NIRF did not work. Please try again.",
    "expired": "That sign-in took too long or was already used. Please try again.",
    "cancelled": "You cancelled Login with NIRF.",
    "not_configured": "Login with NIRF is not set up on this app yet.",
}


class NirfLoginError(Exception):
    """Login with NIRF did not complete.

    ``reason`` is a short code your project can act on: ``failed``, ``expired``,
    ``cancelled`` or ``not_configured``. ``message`` is safe to show to the person.
    """

    def __init__(self, reason: str = "failed", message: str | None = None) -> None:
        self.reason = reason
        self.message = message or MESSAGES.get(reason, MESSAGES["failed"])
        super().__init__(self.message)
