import {
  expect,
  type APIRequestContext,
  type Page,
  type Playwright,
} from "@playwright/test";
import { randomUUID } from "node:crypto";

export const env = process.env as Record<string, string>;
export async function token(c: APIRequestContext) {
  const csrf = await (await c.get("/api/csrf")).json();
  return { [csrf.header]: csrf.token };
}
export const send = async (c: APIRequestContext, path: string, data: unknown) =>
  c.post(path, { headers: await token(c), data });
/** Nginx giới hạn 10 lần đăng nhập mỗi phút, chờ rồi thử lại khi gặp 429. */
export async function signIn(
  c: APIRequestContext,
  username: string,
  password: string,
  expected = 204,
) {
  for (let attempt = 0; ; attempt++) {
    const r = await c.post("/api/login", {
      headers: await token(c),
      form: { username, password },
    });
    if (r.status() !== 429 || attempt === 8) {
      expect(r.status(), username).toBe(expected);
      return;
    }
    await new Promise((done) => setTimeout(done, 7000));
  }
}
export async function login(
  p: Playwright,
  baseURL: string,
  username: string,
  password: string,
) {
  const c = await p.request.newContext({ baseURL });
  await signIn(c, username, password);
  return c;
}
/** Bấm Đăng nhập trong hộp thoại đã điền, chờ rồi thử lại khi gặp giới hạn. */
export async function submitLogin(page: Page) {
  for (let attempt = 0; ; attempt++) {
    const reply = page.waitForResponse("**/api/login");
    await page
      .getByRole("dialog")
      .getByRole("button", { name: "Đăng nhập" })
      .click();
    const status = (await reply).status();
    if (status !== 429 || attempt === 8) {
      expect(status).toBe(204);
      return;
    }
    await page.waitForTimeout(7000);
  }
}
export async function ok(
  r: Promise<{ status(): number; text(): Promise<string> }>,
  status = 204,
) {
  const response = await r;
  expect(response.status(), await response.text()).toBe(status);
  return response;
}
export async function newCase(
  reporter: APIRequestContext,
  data: Partial<Record<"title" | "location" | "source" | "story", string>> = {},
) {
  const made = await reporter.post("/api/ho-so", {
    headers: { ...(await token(reporter)), "Idempotency-Key": randomUUID() },
    data: {
      title: "Hồ sơ mô phỏng",
      location: "Địa bàn mô phỏng",
      source: "Sổ tay mô phỏng",
      story: "Nội dung mô phỏng",
      ...data,
    },
  });
  expect(made.status()).toBe(201);
  return (await made.json()) as { id: string; code: string };
}
/** Đưa hồ sơ từ Đã gửi tới Đang rà soát. */
export async function toReview(officer: APIRequestContext, id: string) {
  for (const [version, status] of ["RECEIVED", "REVIEW"].entries())
    await ok(
      send(officer, `/api/ho-so/${id}/trang-thai`, {
        status,
        message: "Cập nhật",
        version,
      }),
    );
}
