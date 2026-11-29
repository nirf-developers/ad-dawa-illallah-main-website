# Accounts API Contract — Profile Photo, Password Change & Password Reset

This document describes the authentication/account-management endpoints of the
`accounts` module: the current-user payload, R2-backed profile photo upload,
authenticated password change, and email-based forgot/reset password.

All endpoints below are mounted under `/api/accounts/`.

---

## 0. Current user — `GET /api/accounts/users/me/`

Returns the authenticated user plus their effective RBAC codes, so clients never
need to list all roles/permissions to work out what the user can do.

```json
{
  "id": 12, "username": "student_a", "full_name": "...", "institution": 3,
  "roles": [2],
  "role_codes": ["student"],
  "permission_codes": ["LEARNER_ACCESS"],
  "is_super_admin": false,
  "...": "other profile fields"
}
```

- `role_codes` are stable identifiers (`super_admin`, `institution_admin`, `instructor`,
  `student`); role display names can change, codes never do.
- `permission_codes` is the full set for super admins.
- `role_codes` / `permission_codes` / `is_super_admin` are only populated for the user
  themselves or a `USER_MANAGEMENT` holder; otherwise they are empty.

**User writes:** `institution`, `roles`, `is_active` and `profile_photo` are read-only
unless the caller holds `USER_MANAGEMENT`. Public sign-ups are always Student and are
placed in `DEFAULT_SIGNUP_INSTITUTION_CODE` (if configured). Non-super-admins cannot
grant `super_admin`, cannot grant roles carrying permissions they lack, cannot change
their own roles, and only see/modify users of their own institution.

---

## 1. Upload Profile Photo (presigned R2 flow)

### Step 1 — `POST /api/accounts/users/initiate-profile-photo-upload/`

**Request:** `{ "filename": "me.jpg", "content_type": "image/jpeg", "size_bytes": 12345 }`
(image types only, max 5 MB).

**Response `200`:** `{ "upload_url": "...", "storage_key": "profile_photos/12/...", "expires_in": 3600 }`

The client then `PUT`s the bytes to `upload_url` with the same `Content-Type` and a
`Content-Length` equal to `size_bytes`.

### Step 2 — `POST /api/accounts/users/confirm-profile-photo-upload/`

**Request:** `{ "key": "<storage_key from step 1>" }`

**Response `200`:** `{ "profile_photo": "https://<public-r2-base>/profile_photos/12/..." }`

**Auth:** required (JWT cookie); operates on the requesting user only.

**Errors:** `400` — wrong type/size, key not owned by the user, or object not uploaded.
`401` — not authenticated.

> Assignment attachments are **private**: their API payloads carry
> `/api/files/<id>/download/`, an access-checked endpoint that redirects to a
> 5-minute presigned URL. See `uploads-r2-api-contract.md`.

---

## 2. Change Password

### `POST /api/accounts/users/change-password/`

Changes the authenticated user's password. Requires knowledge of the current password.

**Auth:** required (JWT cookie).

**Request body:**
```json
{
  "old_password": "CurrentPass123",
  "new_password": "NewStrongerPass456"
}
```

**Response `200`:**
```json
{ "detail": "Password changed successfully." }
```

Every existing refresh token of the user is blacklisted (signing out other devices),
and fresh auth cookies are set on this response so the current session continues.

**Validation rules:**
- `old_password` must match the authenticated user's current password.
- `new_password` is run through Django's standard password validators (minimum length,
  not too common, not entirely numeric, not too similar to user attributes).

**Errors:**
- `400` — `old_password` incorrect, or `new_password` fails validation (error message
  returned under the corresponding field key).
- `401` — not authenticated.

---

## 3. Forgot Password

### `POST /api/accounts/auth/forgot-password/`

Requests a password reset link by email. Public endpoint (no auth required).

**Request body:**
```json
{ "email": "student@example.com" }
```

**Response `200`** (always this response, regardless of whether the email is
registered — prevents user enumeration):
```json
{ "detail": "If an account with that email exists, a password reset link has been sent." }
```

If a `User` with that email exists, an email is sent containing a link of the form:

```
{FRONTEND_URL}/reset-password?uid=<uid>&token=<token>
```

The frontend is expected to present a form on that page and submit `uid`, `token`, and
the new password to the reset endpoint below. The token is a standard Django
`default_token_generator` token and expires after `PASSWORD_RESET_TIMEOUT` seconds
(configurable via env, default 1 hour).

---

## 4. Reset Password

### `POST /api/accounts/auth/reset-password/`

Completes a password reset using the `uid`/`token` pair emailed in step 3. Public
endpoint (no auth required — the token itself is the credential).

**Request body:**
```json
{
  "uid": "MTI",
  "token": "c1a2b3-abcdef0123456789abcdef012345",
  "new_password": "NewStrongerPass456"
}
```

**Response `200`:**
```json
{ "detail": "Password has been reset successfully." }
```

**Errors:**
- `400` — `uid` doesn't decode to an existing user, or `token` is invalid/expired
  (`{"detail": "Invalid reset link."}` or `{"detail": "Invalid or expired reset link."}`),
  or `new_password` fails Django's password validators.

---

## 5. Configuration required

These features depend on the following environment variables (see `.env.example`):

| Variable | Purpose |
|---|---|
| `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET` | Cloudinary account credentials used for profile photo and assignment submission attachment uploads. |
| `EMAIL_HOST`, `EMAIL_PORT`, `EMAIL_USE_TLS`, `EMAIL_HOST_USER`, `EMAIL_HOST_PASSWORD`, `DEFAULT_FROM_EMAIL` | SMTP settings used to send the password reset email. |
| `FRONTEND_URL` | Base URL used to build the reset-password link sent by email. |
| `PASSWORD_RESET_TIMEOUT` | Seconds a reset link stays valid (default `3600`). |
