# Upload API Contract — Cloudflare R2 Migration

This document describes the new presigned-upload endpoints that replace **all** Cloudinary
usage in the backend: profile photo, assignment submission/instruction attachments, and the
cover/thumbnail images for activities, news, branches, public courses, and course listings.

Every upload now follows the same four-step, browser-direct flow:

```
1. POST initiate-*    → Django returns a presigned PUT url + storage key
2. PUT <file bytes>    → directly to that url (Cloudflare R2), not to Django
3. POST confirm-*      → Django verifies the object landed in R2
4. use the returned url → store it on the parent resource
```

There is no multipart body sent to Django for any of these endpoints anymore.

---

## 1. Attachments (assignment submissions & instruction files)

Creates a `FileUpload` row up front. Any MIME type is accepted (per requirement — students
may submit any file type). Mounted under `/api/files/`.

### `POST /api/files/initiate-upload/`

**Auth:** required.

**Request body:**
```json
{
  "filename": "essay-final.docx",
  "content_type": "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "size_bytes": 184320,
  "used_for": "assignment_submission",
  "entity_id": 42
}
```

`used_for` is one of `assignment_submission` | `assignment_instruction` (registry below).
`entity_id` depends on `used_for`:
- `assignment_submission` → the `Assignment` id; caller must be enrolled in its offering.
- `assignment_instruction` → the `CourseOffering` id (the assignment may not exist yet);
  caller must be an instructor of that offering.
Platform admins may upload either.

**Response `201`:**
```json
{
  "file_id": 918,
  "upload_url": "https://<bucket>.r2.cloudflarestorage.com/...",
  "storage_key": "assignment_submissions/2026/07/06/<uuid>.docx",
  "expires_in": 3600
}
```

**Errors:** `400` — file type/size not allowed for the given `used_for`;
`403` — caller may not attach files to that entity.

### `POST /api/files/confirm-upload/<file_id>/`

**Auth:** required, and only the user who initiated the upload may confirm it.

**Request body:** empty.

**Response `200`:**
```json
{
  "id": 918,
  "original_filename": "essay-final.docx",
  "url": "https://api.example.com/api/files/918/download/",
  "mime_type": "application/vnd...document",
  "size_bytes": 184320,
  "used_for": "assignment_submission",
  "entity_id": 42,
  "status": "uploaded"
}
```

**Errors:**
- `400` — object not found in R2 yet (upload not actually finished).
- `404` — unknown or not-owned `file_id`.

### `GET /api/files/<file_id>/download/`

Attachments are private (never served from the public bucket URL). This endpoint checks
access and answers `302` to a presigned R2 URL valid for 5 minutes.

Allowed: the uploader; platform admins; for submissions — the submitting student, the
offering's instructors, and `COURSES_VIEW` staff of the same institution; for
instructions — students enrolled in the offering, its instructors, and same-institution
staff. Anyone else gets `404` (so ids can't be probed). Submission/assignment payloads
(`attachment_details.url`) already point here.

### Consuming the attachment

`POST/PATCH /api/academics/assignment-submissions/` now takes `attachment_file_id` (the
`file_id` from step above) instead of a raw file upload. The serializer validates that the
referenced `FileUpload` has `used_for="assignment_submission"`, matches the assignment's
`entity_id`, is `status="uploaded"`, and is owned by the requesting user.

`Assignment.instruction_file` is unchanged as a plain FK — instructors upload via the same
endpoints with `used_for="assignment_instruction"` and `entity_id=<course_offering id>`,
then pass the resulting `file_id` when creating/updating the `Assignment`. The file must
be uploaded by the caller.

---

## 2. Cover & thumbnail images

Stateless — no `FileUpload` row is created. Used for `activities.cover_pic`,
`news.cover_pic`, `branches.cover_pic`, `public_courses.thumbnail_url`, and
`academics.Course.thumbnail_url`. Image-only, 5 MB cap, admin-gated (registry below).

### `POST /api/files/initiate-image-upload/`

**Auth:** required + purpose-specific permission.

**Request body:**
```json
{
  "filename": "eid-camp-2026.jpg",
  "content_type": "image/jpeg",
  "size_bytes": 612000,
  "purpose": "activity_cover"
}
```

**Response `201`:**
```json
{
  "upload_url": "https://<bucket>.r2.cloudflarestorage.com/...",
  "storage_key": "activities/covers/2026/07/06/<uuid>.jpg",
  "expires_in": 3600
}
```

**Errors:** `400` — not an image / too large. `403` — not permitted for this purpose.

### `POST /api/files/confirm-image-upload/`

**Request body:**
```json
{
  "key": "activities/covers/2026/07/06/<uuid>.jpg",
  "purpose": "activity_cover"
}
```

**Response `200`:**
```json
{ "url": "https://files.example.com/activities/covers/2026/07/06/<uuid>.jpg" }
```

**Errors:** `400` — key doesn't match purpose, or not found in storage yet. `403` — not
permitted for this purpose.

### Consuming the image

No backend changes were needed for activities/news/branches/public_courses/course — those
fields are already plain writable `CharField`s. After `confirm-image-upload` returns `url`,
do a normal `POST`/`PATCH` to the resource, e.g.:

```json
PATCH /api/activities/7/
{ "cover_pic": "https://files.example.com/activities/covers/2026/07/06/<uuid>.jpg" }
```

---

## 3. Profile photo

Kept separate from the image registry above: any authenticated user may set **their own**
photo, without the `USER_MANAGEMENT` permission normally required to edit a user record.
Confirm writes `User.profile_photo` directly (no extra PATCH needed).

### `POST /api/accounts/users/initiate-profile-photo-upload/`

**Auth:** required.

**Request body:**
```json
{
  "filename": "avatar.png",
  "content_type": "image/png",
  "size_bytes": 204800
}
```

**Response `201`:**
```json
{
  "upload_url": "https://<bucket>.r2.cloudflarestorage.com/...",
  "storage_key": "profile_photos/57/2026/07/06/<uuid>.png",
  "expires_in": 3600
}
```

**Errors:** `400` — not an image / over 5 MB.

### `POST /api/accounts/users/confirm-profile-photo-upload/`

**Request body:**
```json
{ "key": "profile_photos/57/2026/07/06/<uuid>.png" }
```

**Response `200`:**
```json
{ "profile_photo": "https://files.example.com/profile_photos/57/2026/07/06/<uuid>.png" }
```

**Errors:**
- `400` — object not found in storage yet.
- `403` — key doesn't belong to the requesting user.

---

## 4. Purpose registries (server-enforced, not client-trusted)

`used_for` / `purpose` values are validated server-side — size cap and MIME restriction
always apply regardless of what the client sends.

### Attachments (`used_for`)

| Value | Max size | MIME | Consumer |
|---|---|---|---|
| `assignment_submission` | 25 MB | any | `AssignmentSubmission.attachment` |
| `assignment_instruction` | 25 MB | any | `Assignment.instruction_file` |

### Images (`purpose`)

| Value | Max size | MIME | Permission required |
|---|---|---|---|
| `activity_cover` | 5 MB | `image/*` | `is_staff` / `is_superuser` |
| `news_cover` | 5 MB | `image/*` | `is_staff` / `is_superuser` |
| `branch_cover` | 5 MB | `image/*` | `is_staff` / `is_superuser` |
| `public_course_thumbnail` | 5 MB | `image/*` | `is_staff` / `is_superuser` |
| `course_thumbnail` | 5 MB | `image/*` | `has_permission_code("COURSES_MANAGE")` |

---

## 5. Error shape

All non-2xx responses from these endpoints follow DRF's standard shape:

```json
{ "detail": "Upload not found in storage. Please complete the upload first." }
```

---

## 6. Configuration required

Cloudinary env vars have been removed. These features depend on (see `.env.example`):

| Variable | Purpose |
|---|---|
| `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY` | R2 API token credentials. |
| `AWS_S3_BUCKET_NAME` | R2 bucket name. |
| `AWS_S3_REGION_NAME` | Use `auto` for R2. |
| `AWS_S3_ENDPOINT_URL` | `https://<account_id>.r2.cloudflarestorage.com`. |
| `AWS_S3_PRESIGNED_EXPIRY` | Seconds a presigned upload URL stays valid (default `3600`). |
| `AWS_S3_PUBLIC_URL` | Public base URL for reading objects (R2 custom domain or `r2.dev` subdomain) — used to build the permanent URLs returned above. |

**Note:** PUT the raw file bytes to `upload_url` with the exact `Content-Type` header you
declared in the initiate call — R2 rejects mismatches.

