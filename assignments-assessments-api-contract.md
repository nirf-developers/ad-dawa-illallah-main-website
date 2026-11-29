# Assignments & Assessments API Contract

This document describes the API for **Assignments**, **Assignment Submissions**,
**Assessments**, **Assessment Results**, and **Course Results** in the `academics`
module. These are independent resources (no shared parent object), all scoped to a
`CourseOffering` either directly or transitively.

All endpoints below are mounted under `/api/academics/`.

All list endpoints are paginated using the project's standard pagination:

```json
{
  "results": [ ... ],
  "count": 3,       // total number of pages (not total item count)
  "next": "https://.../?page=2",
  "prev": null
}
```

All endpoints require `Authorization` (JWT cookie/session). Institution scoping and
role scoping (student / staff / superuser) is applied automatically based on the
authenticated user:
- **Students** only see rows tied to their own enrollments/submissions.
- **Staff** only see rows within their own institution.
- **Superusers** see everything.

---

## 1. Assignments

`Assignment` belongs to a `CourseOffering`. Represents homework, class tests, quizzes,
or projects assigned to a course offering.

### Permissions
| Method | Permission |
|---|---|
| GET | `COURSES_VIEW` |
| POST / PUT / PATCH / DELETE | `COURSES_MANAGE` |

### Type enum
`"homework"` | `"ct"` (Class Test) | `"quiz"` | `"project"`

### `GET /api/academics/assignments/`
List assignments (institution/role scoped).

Query params:
- `search` — matches against `title`.
- `ordering` — `due_at`, `created_at` (default: `-due_at`).

### `GET /api/academics/assignments/{id}/`
Retrieve one assignment.

**Response body:**
```json
{
  "id": 5,
  "course_offering": 11,
  "title": "Homework 1 — Arrays",
  "description": "Solve problems 1–10 from chapter 2.",
  "type": "homework",
  "max_marks": "20.00",
  "due_at": "2026-09-20T23:59:00Z",
  "allow_late_submission": true,
  "late_penalty_percent": "10.00",
  "instruction_file": 3,
  "created_at": "2026-09-01T10:00:00Z",
  "updated_at": "2026-09-01T10:00:00Z"
}
```
`instruction_file` is the numeric id of a `FileUpload` (from the `files` app), or
`null`. The frontend should resolve the actual download URL via the files app's own
endpoint using this id.

### `POST /api/academics/assignments/`
Create an assignment. `created_by` / `updated_by` are set automatically from the
authenticated user — do not send them.

**Request body:**
```json
{
  "course_offering": 11,
  "title": "Homework 1 — Arrays",
  "description": "Solve problems 1–10 from chapter 2.",
  "type": "homework",
  "max_marks": "20.00",
  "due_at": "2026-09-20T23:59:00Z",
  "allow_late_submission": true,
  "late_penalty_percent": "10.00",
  "instruction_file": 3
}
```

**Validation rules:**
- If `allow_late_submission` is `false`, `late_penalty_percent` must not be set.

### `PUT` / `PATCH /api/academics/assignments/{id}/`
Update an assignment. Same validation as create. `updated_by` is set automatically.

### `DELETE /api/academics/assignments/{id}/`
Deletes the assignment and cascades to all of its `AssignmentSubmission` rows.

---

## 2. Assignment Submissions

`AssignmentSubmission` is a student's submission for one `Assignment`. One submission
per student per assignment (`unique_together`).

### Permissions
| Method | Permission | Notes |
|---|---|---|
| GET | `COURSES_VIEW` | |
| POST | `COURSES_VIEW` | students submit their own work |
| PUT / PATCH | `COURSES_MANAGE` | grading only |
| DELETE | `COURSES_MANAGE` | |

### `GET /api/academics/assignment-submissions/`
List submissions (institution/role scoped — students only see their own).

Query params:
- `search` — matches against `student__full_name`.
- `ordering` — `submitted_at` (default: `-submitted_at`).

### `GET /api/academics/assignment-submissions/{id}/`
Retrieve one submission.

**Response body:**
```json
{
  "id": 22,
  "assignment": 5,
  "student": 40,
  "submitted_at": "2026-09-19T14:00:00Z",
  "text_answer": "See attached file.",
  "attachment": 8,
  "marks_obtained": "18.00",
  "feedback": "Good work, minor mistake in Q7.",
  "graded_by": 2,
  "graded_at": "2026-09-22T09:00:00Z"
}
```
`attachment` is the numeric id of a `FileUpload` (from the `files` app). Resolve the
actual downloadable URL via that `FileUpload` row's `file_url` (Cloudinary-hosted
uploads — see below) or `file` (legacy local uploads).

### `POST /api/academics/assignment-submissions/`
Submit an assignment. `student` is set automatically to the authenticated user — do
not send it. `submitted_at` is set automatically. `attachment` / `marks_obtained` /
`feedback` / `graded_by` / `graded_at` are read-only (not accepted directly).

> **Breaking change:** `attachment` can no longer be set by passing a `FileUpload` id
> directly. Instead, send the raw file as `attachment_file` and the API uploads it to
> Cloudinary and creates the `FileUpload` row for you, then populates `attachment`
> with its id.

**Request:** `multipart/form-data` (required when attaching a file; use plain JSON if
there is no attachment)

| Field | Type | Required |
|---|---|---|
| `assignment` | integer (id) | yes |
| `text_answer` | string | no |
| `attachment_file` | file | no — write-only, uploaded to Cloudinary under `assignment_submissions/{assignment_id}/` |

Example (multipart fields):
```
assignment: 5
text_answer: See attached file.
attachment_file: <binary file>
```

The created `FileUpload` row is populated as: `original_filename` (from the uploaded
file), `file_url` (Cloudinary `secure_url`), `cloudinary_public_id`, `mime_type`,
`size_bytes`, `used_for="assignment_submission"`, `entity_type="assignment_submission"`,
`entity_id=<assignment id>`.

**Validation rules:**
- The submitting student must be enrolled (status `pending`, `active`, or
  `completed`) in the assignment's course offering.
- If `assignment.due_at` has passed and `assignment.allow_late_submission` is
  `false`, submission is rejected.

### `PUT` / `PATCH /api/academics/assignment-submissions/{id}/`
Grade a submission, or replace the attachment. `graded_by` is set to the
authenticated user and `graded_at` to now automatically on every update — do not send
them.

**Request body (grading):**
```json
{
  "marks_obtained": "18.00",
  "feedback": "Good work, minor mistake in Q7."
}
```

**Request (replacing the attachment):** `multipart/form-data` with `attachment_file`,
same upload behavior as on create — the old `FileUpload` row is not deleted, the
submission's `attachment` FK is simply repointed to the newly created one.

> Note: `PUT`/`PATCH` always stamps `graded_by`/`graded_at`, even if only unrelated
> fields are changed. Use `PATCH` with just the fields being graded.

### `DELETE /api/academics/assignment-submissions/{id}/`
Deletes the submission.

---

## 3. Assessments

`Assessment` belongs to a `CourseOffering`. Represents a scheduled graded event
(class test, oral, midterm, final) with a max mark and optional weight toward the
final course result.

### Permissions
| Method | Permission |
|---|---|
| GET | `COURSES_VIEW` |
| POST / PUT / PATCH / DELETE | `COURSES_MANAGE` |

### Type enum
`"ct"` (Class Test) | `"oral"` | `"midterm"` | `"final"`

### `GET /api/academics/assessments/`
List assessments (institution/role scoped). Default ordering: `assessment_date`
ascending.

### `GET /api/academics/assessments/{id}/`
Retrieve one assessment.

**Response body** (serializer uses `fields = "__all__"`):
```json
{
  "id": 7,
  "course_offering": 11,
  "title": "Midterm Exam",
  "description": "Covers chapters 1-5.",
  "type": "midterm",
  "assessment_date": "2026-10-15",
  "max_marks": "50.00",
  "weight_percent": "30.00",
  "created_at": "2026-09-01T10:00:00Z",
  "updated_at": "2026-09-01T10:00:00Z",
  "created_by": 2,
  "updated_by": 2
}
```

### `POST /api/academics/assessments/`
Create an assessment.

**Request body:**
```json
{
  "course_offering": 11,
  "title": "Midterm Exam",
  "description": "Covers chapters 1-5.",
  "type": "midterm",
  "assessment_date": "2026-10-15",
  "max_marks": "50.00",
  "weight_percent": "30.00"
}
```

> Note: since this serializer uses `fields = "__all__"` with no `read_only_fields`,
> `created_by` / `updated_by` are **not** auto-populated by the view (unlike
> `Assignment`) — the frontend does not need to send them, but they will simply stay
> `null` unless explicitly passed. Do not rely on them being set.

### `PUT` / `PATCH /api/academics/assessments/{id}/`
Update an assessment. Same body shape as create.

### `DELETE /api/academics/assessments/{id}/`
Deletes the assessment and cascades to all of its `AssessmentResult` rows.

---

## 4. Assessment Results

`AssessmentResult` is one student's (enrollment's) marks for one `Assessment`. One
result per assessment per enrollment (`unique_together`).

### Permissions
| Method | Permission |
|---|---|
| GET | `COURSES_VIEW` |
| POST / PUT / PATCH / DELETE | `COURSES_MANAGE` |

### `GET /api/academics/assessment-results/`
List results (institution/role scoped — students only see their own via
`enrollment__student`).

### `GET /api/academics/assessment-results/{id}/`
Retrieve one result, with the nested assessment details.

**Response body:**
```json
{
  "id": 30,
  "assessment": 7,
  "assessment_details": {
    "id": 7,
    "course_offering": 11,
    "title": "Midterm Exam",
    "description": "Covers chapters 1-5.",
    "type": "midterm",
    "assessment_date": "2026-10-15",
    "max_marks": "50.00",
    "weight_percent": "30.00",
    "created_at": "2026-09-01T10:00:00Z",
    "updated_at": "2026-09-01T10:00:00Z",
    "created_by": 2,
    "updated_by": 2
  },
  "enrollment": 55,
  "marks_obtained": "42.00",
  "remarks": "Well done.",
  "graded_by": 2,
  "created_at": "2026-10-16T09:00:00Z"
}
```

### `POST /api/academics/assessment-results/`
Enter a result for an enrollment on an assessment.

**Request body:**
```json
{
  "assessment": 7,
  "enrollment": 55,
  "marks_obtained": "42.00",
  "remarks": "Well done.",
  "graded_by": 2
}
```

> Note: `graded_by` is a plain writable field on this serializer (not auto-set by
> the view) — the frontend must send the grading user's id explicitly if it should
> be recorded.

### `PUT` / `PATCH /api/academics/assessment-results/{id}/`
Update a result. Same body shape as create.

### `DELETE /api/academics/assessment-results/{id}/`
Deletes the result.

---

## 5. Course Results

`CourseResult` is the final, published result for one enrollment (one row per
enrollment — `OneToOneField`), independent of individual assessments/assignments
(it is entered directly, not auto-computed from `AssessmentResult` rows).

### Permissions
| Method | Permission |
|---|---|
| GET | `COURSES_VIEW` |
| POST / PUT / PATCH / DELETE | `COURSES_MANAGE` |

### Result status enum
`"pass"` | `"fail"` | `"incomplete"`

### `GET /api/academics/course-results/`
List course results (institution/role scoped — students only see their own via
`enrollment__student`).

### `GET /api/academics/course-results/{id}/`
Retrieve one course result.

**Response body** (serializer uses `fields = "__all__"`):
```json
{
  "id": 12,
  "enrollment": 55,
  "total_marks": "88.50",
  "grade": "A",
  "grade_point": "4.00",
  "result_status": "pass",
  "published_at": "2026-12-20T12:00:00Z",
  "remarks": "Excellent performance."
}
```

### `POST /api/academics/course-results/`
Create the final result for an enrollment. Fails if one already exists for that
enrollment (`OneToOneField` DB constraint).

**Request body:**
```json
{
  "enrollment": 55,
  "total_marks": "88.50",
  "grade": "A",
  "grade_point": "4.00",
  "result_status": "pass",
  "published_at": "2026-12-20T12:00:00Z",
  "remarks": "Excellent performance."
}
```
`published_at` may be left `null` to save a result as a draft (not yet visible/final)
if the frontend chooses to treat it that way — the API itself does not enforce any
gating on this field; it's a plain nullable datetime.

### `PUT` / `PATCH /api/academics/course-results/{id}/`
Update a course result. Same body shape as create.

### `DELETE /api/academics/course-results/{id}/`
Deletes the course result.

---

## 6. Common error cases

- `400` — validation errors (e.g. late-submission-past-due, capacity/enrollment
  checks, `allow_late_submission=false` with a `late_penalty_percent` set).
- `403` — user lacks the required permission code for the method.
- `404` — object doesn't exist or isn't visible to the user (out of
  institution/enrollment scope).
- `409`-equivalent (`400` from DB `IntegrityError` surfaced by DRF) — duplicate
  `AssignmentSubmission` (same student + assignment), duplicate `AssessmentResult`
  (same enrollment + assessment), or duplicate `CourseResult` (enrollment already has
  one).
