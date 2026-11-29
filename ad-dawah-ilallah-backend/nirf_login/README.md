# Login with NIRF for Python

NIRF staff can sign in to your Python project with their NIRF staff ID and password. NIRF (`https://accounts.nirf.org.bd`) is the OpenID Connect provider. The package works with Flask, Django, FastAPI or any other framework.

It does the protocol work:

- authorization code flow with PKCE;
- verified RS256 ID tokens;
- NIRF's sign-out messages.

Your project keeps its own users and login, and stores the link between one of its users and a NIRF account.

- **Requirements:** Python 3.9 or newer, `requests` and `cryptography`.
- **Full guide:** `https://accounts.nirf.org.bd/developers`.

## Install

```sh
pip install ./nirf-login-python      # this folder, copied into your project
```

## Credentials

The NIRF Super Admin adds your project in **Login with NIRF → Add app** with these details:

- the return address, for example `https://your-app/auth/nirf/callback`;
- the sign-out address, for example `https://your-app/auth/nirf/logout`;
- the scopes it needs.

They give you the Client ID and the secret. Keep the secret in your environment, never in Git:

```dotenv
NIRF_CLIENT_ID=nirf_...
NIRF_CLIENT_SECRET=nirfsec_...
NIRF_REDIRECT_URI=https://your-app/auth/nirf/callback
```

## Use

```python
from nirf_login import NirfLogin, NirfLoginError

nirf = NirfLogin(
    client_id=os.environ["NIRF_CLIENT_ID"],
    client_secret=os.environ["NIRF_CLIENT_SECRET"],
    redirect_uri=os.environ["NIRF_REDIRECT_URI"],
    scopes=["profile", "staff_id"],          # "openid" is always added
    cache=django_cache,                       # optional: any object with get/set/add (see below)
)

url, pending = nirf.start()                   # 1. keep `pending` in the session, redirect to `url`
identity = nirf.finish(query_params, pending) # 2. on the callback: verified claims, or NirfLoginError
identity["sub"]                               #    NIRF's ID for this person in your project

claims = nirf.verify_logout_token(token)      # NIRF's sign-out message (POST /auth/nirf/logout)
nirf.disconnect(subject)                      # the person disconnected NIRF in your project
nirf.report_sign_out(subject)                 # they signed out of your project (for NIRF's dashboard)
```

`NirfLoginError` has two attributes:

- **`.reason`:** one of `failed`, `expired`, `cancelled` or `not_configured`;
- **`.message`:** text that is safe to show to the person.

### The usual pages

| Your address | What it does |
|---|---|
| `GET /auth/nirf/connect` | Signed-in users only. `start()`, remembering it is a "connect". |
| `GET /auth/nirf/login` | `start()` for signing in. |
| `GET /auth/nirf/callback` | `finish()`. For a connect, save `(user_id, sub)`. For a login, find the user by `sub` and sign them in. If nobody has that `sub`, ask them to sign in with their password and connect first. |
| `POST /auth/nirf/disconnect` | Signed-in users only. `disconnect(sub)`, then delete the link. |
| `POST /auth/nirf/logout` | NIRF's server calls this. No session or CSRF check. `verify_logout_token()`, then end that user's sessions, or delete the link when `nirf_reason == "disconnected"`. Answer 200, or 400 on error. |

[`examples/flask_app.py`](examples/flask_app.py) is a complete Flask version.

### Django

```python
# views.py
from django.core.cache import cache
from django.views.decorators.csrf import csrf_exempt
from django.views.decorators.http import require_POST

nirf = NirfLogin(..., cache=cache)            # Django's cache has get/set/add

def nirf_login(request):
    url, pending = nirf.start()
    request.session.setdefault("nirf_pending", {})[pending["state"]] = pending
    request.session.modified = True
    return redirect(url)

def nirf_callback(request):
    pending = request.session.get("nirf_pending", {}).pop(request.GET.get("state", ""), None)
    request.session.modified = True
    try:
        identity = nirf.finish(request.GET, pending)
    except NirfLoginError as error:
        messages.error(request, error.message)
        return redirect("login")
    link = NirfLink.objects.filter(subject=identity["sub"]).select_related("user").first()
    if link is None:
        messages.error(request, "Connect NIRF in Settings first.")
        return redirect("login")
    login(request, link.user)                 # django.contrib.auth.login
    return redirect("home")

@csrf_exempt
@require_POST
def nirf_backchannel(request):
    try:
        claims = nirf.verify_logout_token(request.POST.get("logout_token", ""))
    except NirfLoginError:
        return HttpResponse(status=400)
    ...                                       # end the user's sessions, or delete the link
    return HttpResponse(status=200)
```

### FastAPI

Use Starlette's `SessionMiddleware` for `request.session`. Then the views are the same as Flask's:

- `nirf.finish(dict(request.query_params), pending)`;
- read the sign-out message with `(await request.form()).get("logout_token")`.

## Notes

- **Session cookie:** `SameSite` must be `Lax`, the default in most frameworks, not `Strict`. With `Strict`, the session is lost when NIRF sends the person back.
- **Several workers:** pass a shared `cache` (Django's cache, Flask-Caching, or Redis behind `get/set/add`). Then NIRF's keys are fetched once, and a sign-out message cannot be replayed to another worker.
- **Checks:**
  - PKCE (S256), `state`, `nonce`;
  - the `iss` NIRF sends back (RFC 9207);
  - the RS256 signature against NIRF's published keys, fetched again once when NIRF changes its key;
  - issuer, audience, expiry;
  - sign-out messages: their type and event, no nonce, and each used once.
- **Tests:** `pip install pytest && pytest` runs the unit tests against a stand-in NIRF.
