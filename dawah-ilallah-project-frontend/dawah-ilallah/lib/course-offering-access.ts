import type { CourseOffering } from "@/lib/api/course-offerings";
import type { User } from "@/store/auth-store";

/**
 * Users who see every course offering regardless of `is_instructor`:
 * super admins and institution admins (per the API's role codes). Never
 * derived from the username.
 */
export function isAdminUser(user: User | null | undefined): boolean {
    if (!user) return false;
    return Boolean(
        user.is_super_admin || user.role_codes?.includes("institution_admin")
    );
}

/**
 * Restricts a list of course offerings to the ones the current user is an
 * assigned instructor of (per the API's `is_instructor` flag), unless the
 * user is an admin, in which case all offerings are visible.
 */
export function filterInstructorOfferings(
    offerings: CourseOffering[],
    user: User | null | undefined
): CourseOffering[] {
    if (isAdminUser(user)) return offerings;
    return offerings.filter((o) => o.is_instructor === true);
}
