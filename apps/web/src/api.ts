export interface User {
  username: string;
  name: string;
  role: "REPORTER" | "OFFICER" | "FAMILY" | "VOLUNTEER" | "RESTORER";
}
export interface CaseRow {
  id: string;
  code: string;
  title: string;
  location: string;
  status: string;
  created_at: string;
}
export interface Detail extends CaseRow {
  version: number;
  story?: string;
  source_note?: string;
  events: { message: string; status: string; created_at: string }[];
  files: { id: string; original_name: string; shared: boolean }[];
}
export interface Grant {
  case_id: string;
  code: string;
  username: string;
  reason: string;
  state: string;
}
export const labels: Record<string, string> = {
  SUBMITTED: "Đã gửi",
  RECEIVED: "Đã tiếp nhận",
  REVIEW: "Đang rà soát",
  WAITING: "Chờ bổ sung",
  ANSWERED: "Đã phản hồi",
  CLOSED: "Đã đóng",
  SUPPLEMENT: "Tư liệu bổ sung",
  REQUESTED: "Chờ xác minh",
  GRANTED: "Đã cấp quyền",
  DENIED: "Đã từ chối",
  REVOKED: "Đã thu hồi",
};
export function date(value: string) {
  return new Date(value).toLocaleString("vi-VN", {
    dateStyle: "short",
    timeStyle: "short",
    timeZone: "Asia/Ho_Chi_Minh",
  });
}
export class ApiError extends Error {
  constructor(public status: number) {
    super(
      (
        {
          400: "Vui lòng kiểm tra các trường đã nhập.",
          401: "Vui lòng kiểm tra tài khoản hoặc đăng nhập lại.",
          403: "Bạn chưa có quyền thực hiện thao tác này.",
          404: "Hồ sơ hoặc tư liệu không còn khả dụng.",
          409: "Hồ sơ đã thay đổi. Hãy tải lại trước khi gửi.",
          413: "Tệp vượt quá 10 MB.",
          415: "Chỉ chấp nhận ảnh JPG, PNG hoặc tài liệu PDF.",
          429: "Vui lòng đợi một phút rồi thử lại.",
        } as Record<number, string>
      )[status] ?? "Chưa xử lý được yêu cầu. Vui lòng thử lại.",
    );
  }
}
export async function api<T>(path: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers);
  if (init.method && init.method !== "GET") {
    const token = await api<{ header: string; token: string }>("/csrf");
    headers.set(token.header, token.token);
    if (typeof init.body === "string")
      headers.set("Content-Type", "application/json");
  }
  const response = await fetch("/api" + path, {
    ...init,
    headers,
    cache: "no-store",
  });
  if (!response.ok) throw new ApiError(response.status);
  const body = await response.text();
  return (body ? JSON.parse(body) : undefined) as T;
}
export const post = <T>(path: string, data: unknown) =>
  api<T>(path, { method: "POST", body: JSON.stringify(data) });
