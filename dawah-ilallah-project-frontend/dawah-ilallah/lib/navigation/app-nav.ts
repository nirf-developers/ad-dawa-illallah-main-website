import {
  Award,
  Bell,
  BookOpenText,
  ChartColumn,
  CheckCheck,
  FileClock,
  FilePen,
  Library,
  Medal,
  Receipt,
  School,
  ScrollText,
  Store,
  Timer,
  Building2,
  CalendarClock,
  CalendarDays,
  ClipboardCheck,
  ClipboardList,
  Coins,
  FileText,
  GraduationCap,
  House,
  Inbox,
  Landmark,
  Layers,
  type LucideIcon,
  MapPin,
  Megaphone,
  Newspaper,
  NotebookPen,
  ShieldCheck,
  Trophy,
  UserCheck,
  Users,
} from "lucide-react";

import type { User } from "@/store/auth-store";

/**
 * Single source of truth for the authenticated app's navigation: the
 * sidebar, the breadcrumbs and the home screen all read from here.
 *
 * Visibility mirrors the backend RBAC (permission codes from /users/me/).
 * It is a convenience only - every endpoint enforces access server-side.
 */

export type NavGroupKey = "learn" | "teach" | "organization" | "content" | "finance" | "admin";

export type NavItem = {
  /** Key under `app.nav.*` in messages/{locale}.json */
  key: string;
  href: string;
  icon: LucideIcon;
  group?: NavGroupKey;
  /** Visible if the user holds ANY of these permission codes. */
  anyOf?: string[];
  /** Only for learners (students), not for staff who hold every permission. */
  learnerOnly?: boolean;
};

export const LEARNER_PERMISSION = "LEARNER_ACCESS";

export const HOME_ITEM: NavItem = { key: "home", href: "/dashboard", icon: House };

export const NAV_ITEMS: NavItem[] = [
  // Learning (students)
  { key: "my_courses", href: "/course-content", icon: BookOpenText, group: "learn", learnerOnly: true },
  { key: "assignments", href: "/assignments", icon: NotebookPen, group: "learn", learnerOnly: true },
  { key: "exams", href: "/exams", icon: Timer, group: "learn", learnerOnly: true },
  { key: "results", href: "/results", icon: Trophy, group: "learn", learnerOnly: true },
  { key: "leaderboard", href: "/leaderboard", icon: Medal, group: "learn", anyOf: ["LEARNER_ACCESS", "COURSES_VIEW"] },
  { key: "certificates", href: "/certificates", icon: Award, group: "learn", anyOf: ["LEARNER_ACCESS", "CERTIFICATES_MANAGE"] },
  { key: "my_enrollments", href: "/my-enrollments", icon: Library, group: "learn", learnerOnly: true },
  { key: "announcements", href: "/announcements", icon: Megaphone, group: "learn" },
  { key: "notifications", href: "/notifications", icon: Bell, group: "learn" },

  // Teaching & academics (instructors, institution admins)
  { key: "teaching", href: "/teaching", icon: School, group: "teach", anyOf: ["COURSES_VIEW"] },
  { key: "grading", href: "/grading", icon: CheckCheck, group: "teach", anyOf: ["ASSIGNMENTS_GRADE", "EXAMS_GRADE"] },
  { key: "exam_builder", href: "/exam-builder", icon: FilePen, group: "teach", anyOf: ["EXAM_MANAGE"] },
  { key: "gradebook", href: "/gradebook", icon: ScrollText, group: "teach", anyOf: ["COURSES_VIEW"] },
  { key: "course_offerings", href: "/course-offerings", icon: Layers, group: "teach", anyOf: ["COURSES_OFFER"] },
  { key: "courses", href: "/courses", icon: GraduationCap, group: "teach", anyOf: ["COURSES_MANAGE"] },
  { key: "enrollments", href: "/enrollments", icon: UserCheck, group: "teach", anyOf: ["COURSES_MANAGE"] },
  { key: "routine", href: "/routine-planner", icon: CalendarClock, group: "teach", anyOf: ["COURSES_MANAGE"] },
  { key: "attendance", href: "/attendance", icon: ClipboardCheck, group: "teach", anyOf: ["COURSES_MANAGE", "ATTENDANCE_MANAGE"] },
  { key: "assessments", href: "/assessments", icon: ClipboardList, group: "teach", anyOf: ["COURSES_MANAGE", "EXAM_MANAGE"] },
  { key: "academic_terms", href: "/academic-terms", icon: CalendarDays, group: "teach", anyOf: ["ACADEMIC_TERM_MANAGE"] },

  // Organization
  { key: "institutions", href: "/institutions", icon: Landmark, group: "organization", anyOf: ["INSTITUTION_MANAGE"] },
  { key: "departments", href: "/departments", icon: Building2, group: "organization", anyOf: ["DEPARTMENT_MANAGE", "INSTITUTION_MANAGE"] },
  { key: "branches", href: "/branches", icon: MapPin, group: "organization", anyOf: ["CONTENT_MANAGE"] },

  // Public website content
  { key: "public_courses", href: "/public-courses", icon: FileText, group: "content", anyOf: ["CONTENT_MANAGE"] },
  { key: "news", href: "/news-management", icon: Newspaper, group: "content", anyOf: ["CONTENT_MANAGE"] },
  { key: "activities", href: "/activities", icon: Megaphone, group: "content", anyOf: ["CONTENT_MANAGE"] },
  { key: "form_responses", href: "/form-responses", icon: Inbox, group: "content", anyOf: ["FORMS_VIEW"] },

  // Finance
  { key: "enrollment_requests", href: "/enrollment-requests", icon: FileClock, group: "finance", anyOf: ["ENROLLMENT_REVIEW"] },
  { key: "payments", href: "/payments", icon: Receipt, group: "finance", anyOf: ["ENROLLMENT_REVIEW", "BILLING_VIEW"] },
  { key: "catalog_manage", href: "/catalog-manage", icon: Store, group: "finance", anyOf: ["CATALOG_MANAGE"] },
  { key: "fund_management", href: "/fund-management", icon: Coins, group: "finance", anyOf: ["FUND_ACCOUNT_VIEW"] },

  // Administration
  { key: "users", href: "/user-management", icon: Users, group: "admin", anyOf: ["USER_MANAGEMENT"] },
  { key: "roles", href: "/roles", icon: ShieldCheck, group: "admin", anyOf: ["USER_MANAGEMENT"] },
  { key: "analytics", href: "/analytics", icon: ChartColumn, group: "admin", anyOf: ["ANALYTICS_VIEW"] },
  { key: "audit_log", href: "/audit-log", icon: ScrollText, group: "admin", anyOf: ["SYSTEM_VIEW_AUDIT_LOGS"] },
];

export const GROUP_ORDER: NavGroupKey[] = ["learn", "teach", "organization", "content", "finance", "admin"];

export function hasAnyPermission(user: User | null, codes: string[]): boolean {
  if (!user) return false;
  if (user.is_super_admin) return true;
  const held = user.permission_codes ?? [];
  return codes.some((c) => held.includes(c));
}

/** True for students: holds LEARNER_ACCESS and isn't a super admin. */
export function isLearner(user: User | null): boolean {
  return Boolean(
    user && !user.is_super_admin && (user.permission_codes ?? []).includes(LEARNER_PERMISSION)
  );
}

/** Staff = anyone with academic/administrative permissions beyond learning. */
export function isStaff(user: User | null): boolean {
  if (!user) return false;
  if (user.is_super_admin || user.is_staff || user.is_nirf_staff) return true;
  return (user.permission_codes ?? []).some((c) => c !== LEARNER_PERMISSION);
}

export function isPendingNirfStaff(user: User | null): boolean {
  return Boolean(user?.is_nirf_staff && !user.is_super_admin && !(user.permission_codes?.length));
}

export function canSee(item: NavItem, user: User | null): boolean {
  if (!user) return false;
  if (item.learnerOnly) return isLearner(user);
  if (item.anyOf?.length) return hasAnyPermission(user, item.anyOf);
  return true;
}

export function visibleGroups(user: User | null) {
  if (isPendingNirfStaff(user)) return [];
  return GROUP_ORDER.map((group) => ({
    group,
    items: NAV_ITEMS.filter((i) => i.group === group && canSee(i, user)),
  })).filter((g) => g.items.length > 0);
}

/** Longest nav item whose href is a prefix of `pathname` (segment-aware). */
export function matchNavItem(pathname: string): NavItem | undefined {
  const all = [HOME_ITEM, ...NAV_ITEMS];
  return all
    .filter((i) => pathname === i.href || pathname.startsWith(`${i.href}/`))
    .sort((a, b) => b.href.length - a.href.length)[0];
}

export function isActive(pathname: string, href: string): boolean {
  return matchNavItem(pathname)?.href === href;
}
