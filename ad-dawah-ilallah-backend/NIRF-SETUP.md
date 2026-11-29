# Login with NIRF setup

This implementation is disabled until the three NIRF environment variables are set. It uses a server-side OAuth/OIDC authorization-code flow with PKCE; NIRF credentials are entered only on the NIRF site. New verified identities receive a local user with no roles, permissions, institution, Django admin access, or usable local password. An existing local account is never linked automatically by email.

Create an application in NIRF Accounts using:

- Redirect URI: `https://api.addawaahilallah.com/api/accounts/auth/nirf/callback/`
- Back-channel sign-out URI: `https://api.addawaahilallah.com/api/accounts/auth/nirf/backchannel/`
- Scopes: `openid profile staff_id`

In the backend's private `.env` on the server, set `NIRF_CLIENT_ID`, `NIRF_CLIENT_SECRET`, and `NIRF_REDIRECT_URI` (the redirect URI above). Keep the secret out of Git, chat, logs and screenshots. The Django deployment must already have `FRONTEND_URL=https://addawaahilallah.com`, the correct trusted origins and cross-subdomain cookie configuration. `NIRF_CACHE_URL` can select the shared Redis used for provider metadata; its default is the Celery broker URL. Login state is stored in Django's server-side session. Back-channel replay receipts and session versions live in the database shared by application workers; a daily Celery task removes expired receipts.

The changes include `accounts/migrations/0006_nirf_identity.py`; the deployment operator must back up the database and apply the migration using the project's ordinary deployment procedure before starting the new application code. Restart the API, Celery worker and beat after changing the environment and code. No deployment, Git pull/push or migration has been run by the assistant.

The staff login is `https://addawaahilallah.com/bn/mihwar7k2m`. A NIRF button appears only when configured. On first login, the person can edit their own profile; the super administrator can find the NIRF ID under user management and assign a role with the intended permissions. Role assignment can affect all users holding that role; use an appropriately restricted role. This application uses its own RBAC independently of NIRF.

Before production, test with real NIRF credentials and the actual NIRF application: first login, repeat login, logout/revocation and blocked account, no-permission state, profile editing, assigning/removing roles, and permitted versus denied access using at least two institutions. Tests use a simulated signed provider and do not replace an end-to-end test. Institution scoping is implemented across multiple modules but needs a complete per-feature verification before claiming every feature supports global staff correctly. Some institution-specific creation flows still require an institution selection and may not yet work for users who have none. Do not treat an unguessable login URL as a security control.
