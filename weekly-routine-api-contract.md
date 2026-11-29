# Weekly Routine & Routine Slot API Contract

This document describes the API for the **Weekly Class Routine** feature added to the
`academics` module. It replaces the old per-course-offering `ClassRoutine` model.

## Concept

- Each **Academic Term** has exactly **one** `WeeklyRoutine` (a 1:1 relationship).
- A `WeeklyRoutine` contains many `RoutineSlot` entries — each slot is one recurring
  weekday + time-of-day block for one course offering (course code + section),
  e.g. "CS101 Section A — Sunday 09:00–10:30".
- `ClassSession` rows (dated, actual classes) can be **generated** from:
  - the **entire routine** (all slots, over the full term or a custom date range), or
  - a **specific part** of the routine — one or more slots, one or more course
    offerings, and/or specific weekdays only.
- Generation is idempotent: if a `ClassSession` already exists for a given course
  offering + date, it is skipped unless `overwrite: true` is passed (and even then,
  only sessions that were themselves auto-generated, or never touched, are updated —
  manually created sessions with a different origin are left alone).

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

All endpoints require `Authorization` (JWT cookie/session) unless noted. Institution
scoping and role scoping (student / staff / superuser) is applied automatically based
on the authenticated user — students only see routines/slots for courses they are
enrolled in.

Required permission codes (existing codes, unchanged):
| Method | Permission |
|---|---|
| GET | `COURSES_VIEW` |
| POST / PUT / PATCH / DELETE | `COURSES_MANAGE` |

---

## Weekday enum

Used by `RoutineSlot.weekday` (and the `weekdays` filter on session generation):

| Value | Day |
|---|---|
| 0 | Sunday |
| 1 | Monday |
| 2 | Tuesday |
| 3 | Wednesday |
| 4 | Thursday |
| 5 | Friday |
| 6 | Saturday |

## Class type enum

Used by `RoutineSlot.class_type` and `ClassSession.class_type`:
`"lecture"` | `"tutorial"` | `"qa"`

---

## 1. Weekly Routine

### `GET /api/academics/weekly-routines/`
List weekly routines (institution/role scoped).

Query params: standard `ordering` (`academic_term__start_date`, `created_at`).

### `GET /api/academics/weekly-routines/{id}/`
Retrieve one routine, including all its slots nested.

**Response body** (`WeeklyRoutine`):
```json
{
  "id": 1,
  "academic_term": 4,
  "academic_term_name": "Fall 2026",
  "name": "Fall 2026 Routine",
  "is_published": true,
  "slots_count": 12,
  "created_at": "2026-07-01T10:00:00Z",
  "updated_at": "2026-07-02T09:00:00Z",
  "slots": [
    {
      "id": 10,
      "weekly_routine": 1,
      "course_offering": 11,
      "course_code": "CS101",
      "course_title": "Introduction to Computer Science",
      "section_code": "A",
      "weekday": 0,
      "weekday_display": "Sunday",
      "start_time": "09:00:00",
      "end_time": "10:30:00",
      "class_type": "lecture",
      "location": "Room 204",
      "zoom_link": null,
      "youtube_link": null
    }
  ]
}
```

### `POST /api/academics/weekly-routines/`
Create the (single) weekly routine for an academic term. Fails if one already exists
for that term (`OneToOneField` DB constraint / unique validation).

**Request body:**
```json
{
  "academic_term": 4,
  "name": "Fall 2026 Routine",
  "is_published": false
}
```

### `PUT` / `PATCH /api/academics/weekly-routines/{id}/`
Update `name` / `is_published`. `academic_term` may be changed as long as no routine
already exists for the target term.

### `DELETE /api/academics/weekly-routines/{id}/`
Deletes the routine and cascades to all of its `RoutineSlot` rows. `ClassSession`
rows already generated are **not** deleted (their `routine_slot` FK is set to null).

---

## 2. Routine Slot

A single weekday/time recurrence within a `WeeklyRoutine`, for one course offering.

### `GET /api/academics/routine-slots/?weekly_routine={id}`
List slots. Filter by `?weekly_routine={id}` to get all slots for one routine
(alternative to reading the nested `slots` array on the routine).

Query params: `ordering` (`weekday`, `start_time`), `weekly_routine` (filter).

### `GET /api/academics/routine-slots/{id}/`
Retrieve one slot. Same shape as the nested slot object shown above.

### `POST /api/academics/routine-slots/`
Add a slot (a course + section's recurring class time) to a routine.

**Request body:**
```json
{
  "weekly_routine": 1,
  "course_offering": 11,
  "weekday": 2,
  "start_time": "11:00:00",
  "end_time": "12:30:00",
  "class_type": "lecture",
  "location": "Room 204",
  "zoom_link": null,
  "youtube_link": null
}
```

**Validation rules:**
- `end_time` must be after `start_time`.
- `course_offering.academic_term` must match `weekly_routine.academic_term`.
- No two slots in the same routine may have the **same course offering** with an
  **overlapping time range** on the **same weekday**.
- No two slots in the same routine may share the **same location** with an
  **overlapping time range** on the **same weekday** (room double-booking guard).
- Uniqueness constraint: `(weekly_routine, course_offering, weekday, start_time)`.

Any violation returns `400` with a `non_field_errors` message describing the conflict.

### `PUT` / `PATCH /api/academics/routine-slots/{id}/`
Update a slot. Same validation as create.

### `DELETE /api/academics/routine-slots/{id}/`
Remove a slot from the routine. Previously generated `ClassSession` rows referencing
it keep existing but have `routine_slot` set to null.

---

## 3. Generating Class Sessions

Two entry points, depending on whether you want the **full routine** or a
**specific part** of it.

### 3a. Generate for the whole routine (or a filtered subset of it)

`POST /api/academics/weekly-routines/{id}/generate-sessions/`

**Request body** (all fields optional):
```json
{
  "start_date": "2026-09-01",
  "end_date": "2026-12-15",
  "slot_ids": [10, 11],
  "course_offering_ids": [11],
  "weekdays": [0, 2, 4],
  "overwrite": false
}
```

| Field | Type | Default | Meaning |
|---|---|---|---|
| `start_date` | date | academic term's `start_date` | first date to generate from |
| `end_date` | date | academic term's `end_date` | last date to generate up to (inclusive) |
| `slot_ids` | int[] | all slots in the routine | restrict generation to these specific slots — this is how you generate **a specific part of the routine** |
| `course_offering_ids` | int[] | all offerings | restrict generation to these course offerings only |
| `weekdays` | int[] (0-6) | all weekdays | restrict generation to these weekdays only |
| `overwrite` | bool | `false` | if a session already exists for a date and it was previously auto-generated (or untouched), update its time/type from the slot instead of skipping it |

`slot_ids`, `course_offering_ids`, and `weekdays` are combined with AND — e.g. passing
both `course_offering_ids` and `weekdays` generates sessions only for that offering on
those weekdays.

**Response `200`:**
```json
{
  "created_count": 24,
  "updated_count": 0,
  "skipped_count": 3,
  "created": [
    {
      "id": 101,
      "course_offering": 11,
      "routine_slot": 10,
      "session_date": "2026-09-06",
      "start_time": "09:00:00",
      "end_time": "10:30:00",
      "topic": null,
      "class_type": "lecture",
      "recording_url": null,
      "notes": null
    }
  ]
}
```
`created` lists only the newly-created sessions (not updated/skipped ones), so the
frontend can show what actually changed.

### 3b. Generate for one specific slot only

`POST /api/academics/routine-slots/{id}/generate-sessions/`

Shorthand for generating just this slot's sessions — equivalent to calling 3a with
`slot_ids: [id]`, useful when acting from a single slot's row in the UI.

**Request body** (all optional):
```json
{
  "start_date": "2026-09-01",
  "end_date": "2026-12-15",
  "overwrite": false
}
```

**Response:** same shape as 3a.

### Errors

- `400` if `start_date > end_date`.
- `400` if neither the request nor the academic term provides usable dates (term has
  no `start_date`/`end_date` and none were passed in the request).
- `403` if the user lacks `COURSES_MANAGE`.
- `404` if the routine/slot doesn't exist or isn't visible to the user.

---

## 4. Class Sessions (existing endpoint, extended)

`ClassSession` (`/api/academics/class-sessions/`) is unchanged except for one new
read-only field:

| Field | Type | Notes |
|---|---|---|
| `routine_slot` | int, nullable | The `RoutineSlot` this session was auto-generated from, if any. `null` for manually created sessions. Read-only — set automatically by the generation endpoints. |

Manually creating/editing sessions via `POST`/`PUT`/`PATCH` on `class-sessions/` works
exactly as before and is unaffected by the routine feature.

---

## 5. Migration notes for frontend

- `/api/academics/class-routines/` (old `ClassRoutine` list/detail endpoint) **no
  longer exists**. Replace any usage with:
  - `/api/academics/weekly-routines/` for the per-term routine, and
  - `/api/academics/routine-slots/` for individual weekday/time entries.
- Existing class-routine data was migrated automatically: one `WeeklyRoutine` was
  created per academic term that had routine rows, and all existing slots were
  attached to it — no data was lost.
