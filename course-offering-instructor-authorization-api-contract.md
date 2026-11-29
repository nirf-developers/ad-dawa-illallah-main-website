# Course Offering Instructor Details & Authorization API Contract

This document describes two related changes to the `academics` module:

1. `CourseOffering` responses now return richer instructor data plus a computed
   `is_instructor` flag for the requesting user.
2. Write operations (create/update/delete) on `CourseOffering` and everything
   scoped to a specific course offering — class routine slots, class sessions,
   attendance, assignments, assignment grading, assessments and assessment
   results — are now restricted to users who are an assigned instructor of
   that course offering (or a superuser).

All endpoints below are mounted under `/api/academics/` and require
`Authorization` (JWT cookie/session) unless noted.

---

## 1. Course Offering — instructor details

`CourseInstructor` entries nested under a `CourseOffering` now include the
instructor's user id, name and profile picture, not just the raw `user` FK id.

`GET /api/academics/course-offerings/{id}/` and
`GET /api/academics/course-offerings/` response shape (`CourseOffering`):

```json
{
  "id": 11,
  "institution": 1,
  "course": 5,
  "academic_term": 4,
  "section_code": "A",
  "mode": "online",
  "max_students": 40,
  "start_date": "2026-09-01",
  "end_date": "2026-12-15",
  "coordinator": 2,
  "primary_educator": 3,
  "status": "running",
  "course_name": "Introduction to Computer Science",
  "academic_term_name": "Fall 2026",
  "is_instructor": true,
  "instructors": [
    {
      "id": 7,
      "user": 3,
      "user_id": 3,
      "name": "Jane Doe",
      "profile_picture": "https://.../jane.jpg",
      "role": "primary"
    }
  ],
  "created_at": "2026-07-01T10:00:00Z",
  "updated_at": "2026-07-02T09:00:00Z"
}
```

### New / changed fields

| Field | Type | Notes |
|---|---|---|
| `is_instructor` | bool | Read-only. `true` if the **requesting user** is one of this offering's assigned instructors (any role), `false` otherwise (including for anonymous/unauthenticated requests). |
| `instructors[].id` | int | Unchanged — the `CourseInstructor` assignment row id (used to identify a specific assignment for edits). |
| `instructors[].user` | int | Unchanged — writable FK, the instructor's user id. Used when creating/updating the `instructors` list via `POST`/`PUT`/`PATCH` on the course offering. |
| `instructors[].user_id` | int | **New**, read-only. Same value as `user`, provided alongside `name`/`profile_picture` for convenience. |
| `instructors[].name` | string | **New**, read-only. Instructor's `full_name`. |
| `instructors[].profile_picture` | string, nullable | **New**, read-only. Instructor's `profile_photo` URL. |

No request body changes — `instructors` is still written the same way (list of
`{ "user": <id>, "role": "primary" | "assistant" | "guest" }`).

---

## 2. Instructor-only write access

A new permission, `IsCourseOfferingInstructor`, is now enforced (in addition
to the existing `COURSES_MANAGE` / `COURSES_OFFER` permission-code checks) on
every write endpoint (`POST` / `PUT` / `PATCH` / `DELETE`) tied to a course
offering. `GET` requests are unaffected.

**Rule:** the authenticated user must have a `CourseInstructor` row for the
relevant course offering, or be a superuser. Otherwise the request is
rejected with `403 Forbidden`.

This applies to:

| Resource | Endpoint | Course offering resolved from |
|---|---|---|
| Course Offering | `/api/academics/course-offerings/{id}/` (`PUT`/`PATCH`/`DELETE`) | the offering itself |
| Routine Slot | `/api/academics/routine-slots/` | `course_offering` field |
| Class Session | `/api/academics/class-sessions/` | `course_offering` field |
| Attendance | `/api/academics/attendance/` | `class_session.course_offering` |
| Assignment | `/api/academics/assignments/` | `course_offering` field |
| Assignment Submission (grading only) | `/api/academics/assignment-submissions/{id}/` (`PUT`/`PATCH`/`DELETE`) | `assignment.course_offering` |
| Assessment | `/api/academics/assessments/` | `course_offering` field |
| Assessment Result | `/api/academics/assessment-results/` | `assessment.course_offering` |

Notes:

- **Creating** a `CourseOffering` itself is not instructor-gated (there are no
  instructors assigned yet) — only its `PUT`/`PATCH`/`DELETE` are.
- **Creating** an `AssignmentSubmission` is not instructor-gated — students
  submit their own work; only the grading update (`PUT`/`PATCH`) and delete
  are restricted to the offering's instructors.
- For nested resources (attendance, assessment results), the check resolves
  the course offering through the parent (`class_session` / `assessment`) sent
  in the request body on create, and through the existing object's relations
  on update/delete.
- Superusers bypass this check entirely, same as the existing
  `COURSES_MANAGE`/`COURSES_OFFER` checks.
- This check is additive: existing permission-code requirements
  (`COURSES_MANAGE`, `COURSES_OFFER`, etc.) still apply first.

### Error response

```json
403 Forbidden
{
  "detail": "You do not have permission to perform this action."
}
```

Returned when an authenticated non-superuser who is **not** an instructor of
the relevant course offering attempts a write on any of the resources above.

---

## 3. Migration notes for frontend

- Use the new `is_instructor` field on `CourseOffering` to decide whether to
  show edit/manage controls for class routine, attendance, assignments and
  assessments belonging to that offering, instead of relying solely on
  permission codes.
- Use `instructors[].name` / `instructors[].profile_picture` directly instead
  of resolving the instructor's user id against a separate users lookup.
- If a write request that previously succeeded now returns `403`, check
  whether the acting user is actually assigned as an instructor
  (`CourseInstructor`) on that course offering.
