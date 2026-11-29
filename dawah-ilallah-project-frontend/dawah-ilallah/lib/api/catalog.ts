import { apiClient } from "@/lib/api-client";
import { API_BASE_URL } from "@/lib/config";

/* ───────────────────────────── Types ───────────────────────────── */

export type Paged<T> = { results: T[]; count: number; total_pages?: number; page?: number };

export type PaymentMethod = "bkash" | "nagad" | "rocket" | "bank" | "cash" | "other";
export const PAYMENT_METHODS: PaymentMethod[] = ["bkash", "nagad", "rocket", "bank", "cash", "other"];

export type Batch = {
  id: number;
  section_code: string;
  term: string;
  mode: "online" | "offline" | "hybrid";
  status: string;
  start_date: string | null;
  end_date: string | null;
  max_students: number | null;
  seats_left: number | null;
  is_full: boolean;
};

export type Listing = {
  id: number;
  slug: string;
  title: string;
  headline: string;
  description: string;
  thumbnail: string;
  category: string;
  level: string;
  duration: string;
  language: string;
  course: number;
  course_code: string;
  public_course: number | null;
  price: string;
  sale_price: string | null;
  is_free: boolean;
  effective_price: string;
  enrollment_open: boolean;
  requires_approval: boolean;
  featured: boolean;
  next_start_date: string | null;
  seats_left: number | null;
};

export type ListingDetail = Listing & {
  outcomes: string[];
  requirements: string[];
  faqs: { q: string; a: string }[];
  outline: { id: number; title: string; description: string; lessons: string[] }[];
  syllabus: string;
  instructors: { id: number; name: string; photo: string }[];
  batches: Batch[];
};

export type ManageListing = Omit<Listing, "next_start_date" | "seats_left"> & {
  institution: number;
  summary: string;
  thumbnail_url: string;
  duration_text: string;
  is_published: boolean;
  order: number;
  offerings: number[];
  outcomes: string[];
  requirements: string[];
  faqs: { q: string; a: string }[];
  pending_requests: number;
};

export type CourseOption = {
  id: number;
  code: string;
  title: string;
  listing: number | null;
  offerings: { id: number; label: string; status: string; start_date: string | null; max_students: number | null }[];
};

export type PaymentInstruction = {
  id: number;
  institution: number;
  method: PaymentMethod;
  method_display: string;
  label: string;
  account_name: string;
  account_number: string;
  account_type: string;
  bank_name: string;
  branch_name: string;
  routing_number: string;
  instructions: string;
  is_active: boolean;
  order: number;
};

export type Coupon = {
  id: number;
  code: string;
  description: string;
  discount_type: "percent" | "fixed";
  value: string;
  listing: number | null;
  listing_slug: string;
  valid_from: string | null;
  valid_until: string | null;
  max_uses: number | null;
  used_count: number;
  is_active: boolean;
  created_at: string;
};

export type CouponQuote = {
  valid: boolean;
  code?: string;
  list_price?: string;
  discount?: string;
  amount_due?: string;
  message: string;
};

export type StudentMini = { id: number; username: string; full_name: string; email: string; phone: string };

export type PaymentStatus = "pending" | "verified" | "rejected";

export type ManualPayment = {
  id: number;
  enrollment_request: number | null;
  student: number;
  student_detail: StudentMini;
  course_title: string;
  method: PaymentMethod;
  method_display: string;
  amount: string;
  reference: string;
  payer_phone: string;
  paid_at: string | null;
  proof: number | null;
  proof_url: string;
  note: string;
  status: PaymentStatus;
  verified_at: string | null;
  verified_by_name: string;
  rejection_reason: string;
  receipt_number: string;
  recorded_by: number | null;
  recorded_by_name: string;
  created_at: string;
};

export type RequestStatus = "pending" | "approved" | "rejected" | "cancelled";
export type RequestPaymentStatus = "not_required" | "awaiting" | "submitted" | "verified" | "rejected";

export type EnrollmentRequest = {
  id: number;
  student: number;
  student_detail: StudentMini;
  listing: number | null;
  listing_slug: string;
  listing_thumbnail: string;
  course_offering: number;
  course_title: string;
  course_code: string;
  offering: Batch;
  status: RequestStatus;
  list_price: string;
  discount: string;
  amount_due: string;
  amount_paid: string;
  payment_status: RequestPaymentStatus;
  coupon_code: string;
  note: string;
  decision_reason: string;
  reviewed_by_name: string;
  reviewed_at: string | null;
  enrollment: number | null;
  requires_approval: boolean;
  payments: ManualPayment[];
  created_at: string;
};

export type Receipt = {
  receipt_number: string;
  issued_at: string;
  institution: { name: string; code: string; address: string; phone: string; email: string };
  student: { id: number; name: string; username: string; phone: string; email: string };
  course: { title: string; code: string; batch: string } | null;
  list_price: string | null;
  discount: string | null;
  coupon_code: string;
  amount: string;
  method: PaymentMethod;
  method_display: string;
  reference: string;
  paid_at: string | null;
  verified_by: string;
};

export type PaymentSubmit = {
  method: PaymentMethod;
  amount: string;
  reference?: string;
  payer_phone?: string;
  paid_at?: string | null;
  note?: string;
  proof?: number | null;
};

export type Params = Record<string, string | number | boolean | undefined | null>;

const clean = (p?: Params) =>
  Object.fromEntries(Object.entries(p ?? {}).filter(([, v]) => v !== undefined && v !== null && v !== ""));

/* ───────────────────────────── Public ───────────────────────────── */

export async function listListings(params?: Params) {
  return (await apiClient.get<Paged<Listing>>("/catalog/listings/", { params: clean(params) })).data;
}
export async function getListing(slug: string) {
  return (await apiClient.get<ListingDetail>(`/catalog/listings/${encodeURIComponent(slug)}/`)).data;
}
export async function getFacets() {
  return (await apiClient.get<{ categories: string[]; levels: string[] }>("/catalog/listings/facets/")).data;
}

/* ───────────────────────────── Student ───────────────────────────── */

export async function validateCoupon(listing: string, code: string) {
  return (await apiClient.post<CouponQuote>("/catalog/coupons/validate/", { listing, code })).data;
}
export async function listPaymentInstructions(params?: Params) {
  return (await apiClient.get<PaymentInstruction[]>("/catalog/payment-instructions/", { params: clean(params) })).data;
}
export async function listRequests(params?: Params) {
  return (await apiClient.get<Paged<EnrollmentRequest>>("/catalog/requests/", { params: clean(params) })).data;
}
export async function getRequest(id: number) {
  return (await apiClient.get<EnrollmentRequest>(`/catalog/requests/${id}/`)).data;
}
export async function applyForCourse(body: { listing: string; course_offering: number; coupon_code?: string; note?: string }) {
  return (await apiClient.post<EnrollmentRequest>("/catalog/requests/", body)).data;
}
export async function cancelRequest(id: number) {
  return (await apiClient.post<EnrollmentRequest>(`/catalog/requests/${id}/cancel/`)).data;
}
export async function submitPayment(id: number, body: PaymentSubmit) {
  return (await apiClient.post<ManualPayment>(`/catalog/requests/${id}/pay/`, body)).data;
}

/** Uploads a payment screenshot/PDF via presigned URL; returns the FileUpload id. */
export async function uploadPaymentProof(file: File): Promise<number> {
  const init = await apiClient.post<{ file_id: number; upload_url: string }>("/catalog/payments/proof-upload/", {
    filename: file.name,
    content_type: file.type,
    size_bytes: file.size,
  });
  const res = await fetch(init.data.upload_url, { method: "PUT", headers: { "Content-Type": file.type }, body: file });
  if (!res.ok) throw new Error("upload failed");
  await apiClient.post(`/files/confirm-upload/${init.data.file_id}/`);
  return init.data.file_id;
}

/* ───────────────────────────── Staff ───────────────────────────── */

export async function approveRequest(id: number, reason = "") {
  return (await apiClient.post<EnrollmentRequest>(`/catalog/requests/${id}/approve/`, { reason })).data;
}
export async function rejectRequest(id: number, reason = "") {
  return (await apiClient.post<EnrollmentRequest>(`/catalog/requests/${id}/reject/`, { reason })).data;
}
export async function bulkApprove(ids: number[]) {
  return (await apiClient.post<{ approved: number[]; failed: { id: number; error: string }[] }>(
    "/catalog/requests/bulk-approve/",
    { ids }
  )).data;
}
export async function getRequestSummary() {
  return (await apiClient.get<Record<RequestStatus | "payments_to_verify", number>>("/catalog/requests/summary/")).data;
}

export async function listPayments(params?: Params) {
  return (await apiClient.get<Paged<ManualPayment>>("/catalog/payments/", { params: clean(params) })).data;
}
export async function getPaymentSummary(params?: Params) {
  return (await apiClient.get<{
    by_status: Partial<Record<PaymentStatus, { count: number; total: string }>>;
    verified_by_method: Partial<Record<PaymentMethod, string>>;
  }>("/catalog/payments/summary/", { params: clean(params) })).data;
}
export async function verifyPayment(id: number) {
  return (await apiClient.post<ManualPayment>(`/catalog/payments/${id}/verify/`)).data;
}
export async function rejectPayment(id: number, reason = "") {
  return (await apiClient.post<ManualPayment>(`/catalog/payments/${id}/reject/`, { reason })).data;
}
export async function recordPayment(body: PaymentSubmit & {
  student?: number;
  enrollment_request?: number;
  listing?: string;
  course_offering?: number;
}) {
  return (await apiClient.post<ManualPayment>("/catalog/payments/record/", body)).data;
}
export async function searchStudents(q: string) {
  return (await apiClient.get<StudentMini[]>("/catalog/payments/students/", { params: { q } })).data;
}
export async function getReceipt(paymentId: number) {
  return (await apiClient.get<Receipt>(`/catalog/payments/${paymentId}/receipt/`)).data;
}
export async function downloadPaymentsCsv(params?: Params) {
  const res = await apiClient.get<Blob>("/catalog/payments/export/", { params: clean(params), responseType: "blob" });
  const url = URL.createObjectURL(res.data);
  const a = document.createElement("a");
  a.href = url;
  a.download = `payments-${new Date().toISOString().slice(0, 10)}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}
export function paymentProofUrl(paymentId: number) {
  return `${API_BASE_URL}/catalog/payments/${paymentId}/proof/`;
}

/* ───────────────────────────── Catalog management ───────────────────────────── */

export async function listManageListings(params?: Params) {
  return (await apiClient.get<Paged<ManageListing>>("/catalog/manage/listings/", { params: clean({ page_size: 100, ...params }) })).data;
}
export async function saveListing(body: Partial<ManageListing> & { id?: number }) {
  const { id, ...rest } = body;
  return id
    ? (await apiClient.patch<ManageListing>(`/catalog/manage/listings/${id}/`, rest)).data
    : (await apiClient.post<ManageListing>("/catalog/manage/listings/", rest)).data;
}
export async function deleteListing(id: number) {
  await apiClient.delete(`/catalog/manage/listings/${id}/`);
}
export async function listCourseOptions() {
  return (await apiClient.get<CourseOption[]>("/catalog/manage/listings/course-options/")).data;
}

export async function listCoupons() {
  return (await apiClient.get<Paged<Coupon>>("/catalog/coupons/", { params: { page_size: 100 } })).data;
}
export async function saveCoupon(body: Partial<Coupon> & { id?: number }) {
  const { id, ...rest } = body;
  return id
    ? (await apiClient.patch<Coupon>(`/catalog/coupons/${id}/`, rest)).data
    : (await apiClient.post<Coupon>("/catalog/coupons/", rest)).data;
}
export async function deleteCoupon(id: number) {
  await apiClient.delete(`/catalog/coupons/${id}/`);
}

export async function savePaymentInstruction(body: Partial<PaymentInstruction> & { id?: number }) {
  const { id, ...rest } = body;
  return id
    ? (await apiClient.patch<PaymentInstruction>(`/catalog/payment-instructions/${id}/`, rest)).data
    : (await apiClient.post<PaymentInstruction>("/catalog/payment-instructions/", rest)).data;
}
export async function deletePaymentInstruction(id: number) {
  await apiClient.delete(`/catalog/payment-instructions/${id}/`);
}

/* ───────────────────────────── Legacy website courses ───────────────────────────── */

export type PublicCourse = {
  id: number;
  title: string;
  description: string | null;
  thumbnail_url: string | null;
  category: string | null;
  level: string;
  duration: string | null;
  syllabus: string | null;
  is_published: boolean;
  order: number;
};

export async function listPublicCourses(params?: Params) {
  const data = (await apiClient.get<Paged<PublicCourse> | PublicCourse[]>("/public-courses/", { params: clean({ page_size: 200, ...params }) })).data;
  return Array.isArray(data) ? data : data.results;
}
export async function savePublicCourse(body: Partial<PublicCourse> & { id?: number }) {
  const { id, ...rest } = body;
  return id
    ? (await apiClient.patch<PublicCourse>(`/public-courses/${id}/`, rest)).data
    : (await apiClient.post<PublicCourse>("/public-courses/", rest)).data;
}
export async function deletePublicCourse(id: number) {
  await apiClient.delete(`/public-courses/${id}/`);
}

/** Pull a human message out of a DRF error response. */
export function apiErrorMessage(error: unknown, fallback: string): string {
  const data = (error as { response?: { data?: unknown } })?.response?.data;
  if (!data) return fallback;
  if (typeof data === "string") return data.length < 300 ? data : fallback;
  if (Array.isArray(data)) return String(data[0] ?? fallback);
  if (typeof data === "object") {
    const obj = data as Record<string, unknown>;
    const first = obj.detail ?? obj.non_field_errors ?? Object.values(obj)[0];
    if (Array.isArray(first)) return String(first[0] ?? fallback);
    if (typeof first === "string") return first;
  }
  return fallback;
}
