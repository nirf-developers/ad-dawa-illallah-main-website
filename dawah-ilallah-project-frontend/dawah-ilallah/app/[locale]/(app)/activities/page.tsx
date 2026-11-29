"use client";

import { PermissionGuard } from "@/components/auth/permission-guard";
import { Forbidden } from "@/components/auth/forbidden";
import { PostsManager } from "@/components/org-admin/content/posts-manager";

export default function Page() {
  return (
    <PermissionGuard permission="CONTENT_MANAGE" fallback={<Forbidden />}>
      <PostsManager resource="activities" />
    </PermissionGuard>
  );
}
