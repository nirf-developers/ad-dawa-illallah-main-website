import pytest

from academics.models import Course
from accounts.models import NirfIdentity, Permission, Role, User
from tests.conftest import results


pytestmark = pytest.mark.django_db


@pytest.fixture
def nirf_staff():
    user = User.objects.create_user(username="nirf-global", full_name="NIRF Staff")
    NirfIdentity.objects.create(user=user, subject="global-staff-subject")
    return user


def grant(user, *codes):
    role = Role.objects.create(name="Scoped NIRF Staff")
    role.permissions.set(Permission.objects.filter(code__in=codes))
    user.roles.add(role)
    user.invalidate_rbac_cache()


def test_course_view_permission_applies_across_institutions_but_not_to_other_features(
    api, nirf_staff, academic_setup, inst_b
):
    other = Course.objects.create(institution=inst_b, code="OTHER", title="Other course")
    grant(nirf_staff, "COURSES_VIEW")
    client = api(nirf_staff)
    rows = results(client.get("/api/academics/courses/"))
    assert {row["id"] for row in rows} == {academic_setup["course"].id, other.id}
    assert client.post("/api/academics/courses/", {"institution": inst_b.id, "code": "NEW", "title": "New"}, format="json").status_code == 403
    assert client.get("/api/accounts/users/").status_code == 403
    assert not nirf_staff.is_super_admin and not nirf_staff.is_staff


def test_course_management_can_create_for_an_explicit_institution(api, nirf_staff, inst_b):
    grant(nirf_staff, "COURSES_VIEW", "COURSES_MANAGE")
    response = api(nirf_staff).post(
        "/api/academics/courses/",
        {"institution": inst_b.id, "code": "GLOBAL", "title": "Globally managed"},
        format="json",
    )
    assert response.status_code == 201, response.data
    assert Course.objects.get(code="GLOBAL").institution_id == inst_b.id


def test_user_management_is_global_but_does_not_grant_super_admin(api, nirf_staff, student_a, admin_b):
    grant(nirf_staff, "USER_MANAGEMENT")
    client = api(nirf_staff)
    response = client.get("/api/accounts/users/")
    assert response.status_code == 200
    assert {student_a.id, admin_b.id}.issubset({row["id"] for row in results(response)})
    super_role = Role.objects.get(code="super_admin")
    denied = client.patch(f"/api/accounts/users/{student_a.id}/", {"roles": [super_role.id]}, format="json")
    assert denied.status_code == 400


def test_course_manager_can_manage_content_in_different_institutions(api, nirf_staff, academic_setup, inst_b):
    from courses.models import Module

    other = Course.objects.create(institution=inst_b, code="MODB", title="Other")
    first = Module.objects.create(course=academic_setup["course"], title="A")
    second = Module.objects.create(course=other, title="B")
    grant(nirf_staff, "COURSES_MANAGE")
    client = api(nirf_staff)
    assert {first.id, second.id}.issubset({row["id"] for row in results(client.get("/api/courses/modules/"))})
    assert client.post("/api/courses/modules/", {"course": other.id, "title": "New", "order": 1}, format="json").status_code == 201
    assert client.get("/api/accounts/users/").status_code == 403


def test_exam_author_can_work_across_institutions_only_with_exam_permission(api, nirf_staff, academic_setup, inst_b):
    from exams.models import Exam

    exam = Exam.objects.create(institution=academic_setup["course"].institution, course_offering=academic_setup["offering"], title="A")
    grant(nirf_staff, "EXAM_MANAGE")
    client = api(nirf_staff)
    response = client.get("/api/exams/exams/")
    assert response.status_code == 200
    assert exam.id in {row["id"] for row in results(response)}
    assert client.get("/api/analytics/overview/").status_code == 403


def test_catalog_management_is_global_without_granting_enrollment_review(api, nirf_staff, academic_setup, inst_b):
    from catalog.models import CourseListing

    other = Course.objects.create(institution=inst_b, code="CATB", title="Other")
    one = CourseListing.objects.create(institution=academic_setup["course"].institution, course=academic_setup["course"], slug="course-a")
    two = CourseListing.objects.create(institution=inst_b, course=other, slug="course-b")
    grant(nirf_staff, "CATALOG_MANAGE")
    client = api(nirf_staff)
    response = client.get("/api/catalog/manage/listings/")
    assert response.status_code == 200
    assert {one.id, two.id}.issubset({row["id"] for row in results(response)})
    assert client.get("/api/catalog/requests/summary/").status_code == 403


def test_analytics_permission_includes_other_institutions_but_not_audit_logs(api, nirf_staff, academic_setup):
    grant(nirf_staff, "ANALYTICS_VIEW")
    client = api(nirf_staff)
    assert client.get("/api/analytics/overview/").status_code == 200
    assert client.get("/api/analytics/audit-logs/").status_code == 403


def test_academic_institution_options_require_the_relevant_permission(api, nirf_staff, inst_a, inst_b):
    grant(nirf_staff, "COURSES_MANAGE")
    response = api(nirf_staff).get("/api/institutions/institutions/academic-options/")
    assert response.status_code == 200
    assert {row["id"] for row in response.data} == {inst_a.id, inst_b.id}
    assert all(set(row) == {"id", "name"} for row in response.data)


def test_academic_institution_options_do_not_follow_unrelated_permissions(api, nirf_staff):
    grant(nirf_staff, "BILLING_VIEW")
    assert api(nirf_staff).get("/api/institutions/institutions/academic-options/").status_code == 403
