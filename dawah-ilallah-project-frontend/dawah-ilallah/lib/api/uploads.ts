import { apiClient } from "@/lib/api-client";
import { API_BASE_URL } from "@/lib/config";

/**
 * Access-checked download link for a private attachment (FileUpload id).
 * The API verifies the viewer may see the file, then redirects to a
 * short-lived signed URL - so use it as a plain link, not via axios.
 */
export function fileDownloadUrl(fileId: number): string {
  return `${API_BASE_URL}/files/${fileId}/download/`;
}

export type AttachmentUsedFor = "assignment_submission" | "assignment_instruction";

export type ImagePurpose =
  | "activity_cover"
  | "news_cover"
  | "branch_cover"
  | "public_course_thumbnail"
  | "course_thumbnail";

interface InitiateUploadResponse {
  file_id: number;
  upload_url: string;
  storage_key: string;
  expires_in: number;
}

interface ConfirmUploadResponse {
  id: number;
  original_filename: string;
  url: string;
  mime_type: string;
  size_bytes: number;
  used_for: AttachmentUsedFor;
  entity_id: number;
  status: string;
}

interface InitiateImageUploadResponse {
  upload_url: string;
  storage_key: string;
  expires_in: number;
}

async function putFileToStorage(uploadUrl: string, file: File) {
  const res = await fetch(uploadUrl, {
    method: "PUT",
    headers: { "Content-Type": file.type },
    body: file,
  });
  if (!res.ok) {
    throw new Error("Failed to upload file to storage.");
  }
}

/**
 * Uploads an attachment (assignment submission/instruction file) via the
 * presigned-URL flow and returns the confirmed FileUpload id/url.
 */
export async function uploadAttachment(
  file: File,
  usedFor: AttachmentUsedFor,
  entityId: number
): Promise<ConfirmUploadResponse> {
  const initiate = await apiClient.post<InitiateUploadResponse>("/files/initiate-upload/", {
    filename: file.name,
    content_type: file.type,
    size_bytes: file.size,
    used_for: usedFor,
    entity_id: entityId,
  });

  await putFileToStorage(initiate.data.upload_url, file);

  const confirm = await apiClient.post<ConfirmUploadResponse>(
    `/files/confirm-upload/${initiate.data.file_id}/`
  );
  return confirm.data;
}

/**
 * Uploads a cover/thumbnail image via the presigned-URL flow and returns the
 * public URL to store on the parent resource.
 */
export async function uploadImage(file: File, purpose: ImagePurpose): Promise<string> {
  const initiate = await apiClient.post<InitiateImageUploadResponse>(
    "/files/initiate-image-upload/",
    {
      filename: file.name,
      content_type: file.type,
      size_bytes: file.size,
      purpose,
    }
  );

  await putFileToStorage(initiate.data.upload_url, file);

  const confirm = await apiClient.post<{ url: string }>("/files/confirm-image-upload/", {
    key: initiate.data.storage_key,
    purpose,
  });
  return confirm.data.url;
}

/**
 * Uploads the current user's own profile photo via the presigned-URL flow.
 * Confirm writes User.profile_photo directly on the backend.
 */
export async function uploadProfilePhoto(file: File): Promise<string> {
  const initiate = await apiClient.post<InitiateImageUploadResponse>(
    "/accounts/users/initiate-profile-photo-upload/",
    {
      filename: file.name,
      content_type: file.type,
      size_bytes: file.size,
    }
  );

  await putFileToStorage(initiate.data.upload_url, file);

  const confirm = await apiClient.post<{ profile_photo: string }>(
    "/accounts/users/confirm-profile-photo-upload/",
    { key: initiate.data.storage_key }
  );
  return confirm.data.profile_photo;
}
