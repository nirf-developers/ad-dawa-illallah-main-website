"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";

import { useAuthStore } from "@/store/auth-store";
import { isLearner, isStaff, isPendingNirfStaff } from "@/lib/navigation/app-nav";
import { useMyActiveCourses } from "@/lib/queries/dashboard";
import { PageHeader } from "@/components/app-shell/state-view";
import { LearnerHome } from "@/components/home/learner-home";
import { StaffHome } from "@/components/home/staff-home";
import { rememberedLoginPortal } from "@/lib/auth-portal";

function greetingKey() {
  const h = new Date().getHours();
  return h < 12 ? "greeting_morning" : h < 17 ? "greeting_afternoon" : "greeting_evening";
}

export default function DashboardPage() {
  const t = useTranslations("app.home");
  const user = useAuthStore((s) => s.user);
  // This page only renders on the client (behind RequireAuth), so the
  // visitor's local time is available on first render.
  const [greeting] = useState(greetingKey);

  const staff = isStaff(user) && (!isLearner(user) || rememberedLoginPortal() === "staff");
  const learner = isLearner(user) && !staff;
  const pending = isPendingNirfStaff(user);
  const { data: courses } = useMyActiveCourses(learner);

  const firstName = (user?.full_name || user?.username || "").split(" ")[0];

  return (
    <div className="mx-auto w-full max-w-6xl space-y-8 p-4 md:p-8">
      <PageHeader
        title={t(greeting, { name: firstName })}
        description={
          pending
            ? t("staff_pending")
            : learner
            ? courses
              ? t("learner_summary", { count: courses.length })
              : " "
            : t("staff_summary")
        }
      />
      {learner && <LearnerHome />}
      {staff && !pending && <StaffHome />}
    </div>
  );
}
