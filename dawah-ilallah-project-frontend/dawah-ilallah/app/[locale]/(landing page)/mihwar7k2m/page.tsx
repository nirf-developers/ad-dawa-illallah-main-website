import type { Metadata } from "next";
import { LoginForm } from "@/components/auth/login-form";

export const metadata: Metadata = {
  robots: { index: false, follow: false },
};

export default function StaffEntrancePage() {
  return <LoginForm portal="staff" />;
}
