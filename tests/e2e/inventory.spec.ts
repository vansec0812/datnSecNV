import { test, expect, type APIRequestContext } from "@playwright/test";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { fileURLToPath } from "node:url";

async function token(request: APIRequestContext) {
  const csrf = await (await request.get("/api/csrf")).json();
  return { [csrf.header]: csrf.token };
}
async function login(
  request: APIRequestContext,
  username: string,
  key: string,
) {
  const res = await request.post("/api/login", {
    headers: await token(request),
    form: { username, password: process.env[key]! },
  });
  expect(res.status()).toBe(204);
}
async function send(req: APIRequestContext, url: string, data: unknown) {
  return req.post(url, { headers: await token(req), data });
}
const base = "/api/kiem-ke";
test("Kiểm kê qua hai video, đồng bộ lại và duyệt đủ từng ô", async ({
  page,
}) => {
  test.setTimeout(180000);
  const req = page.request;
  await login(req, "canbo", "OFFICER_PASSWORD");
  await page.goto("/kiem-ke");
  const created = page.waitForResponse(
    (r) => r.url().endsWith(base) && r.request().method() === "POST",
  );
  await page.getByRole("button", { name: "Tạo phiên" }).click();
  const path = base + "/" + (await (await created).json()).id;
  const get = async () => (await req.get(path)).json();
  const button = (name: string) =>
    page.getByRole("button", { name, exact: true });
  await expect(page.getByRole("combobox", { name: "Chọn phiên" })).toHaveValue(
    path.split("/").pop()!,
  );
  expect((await send(req, path + "/close", {})).status()).toBe(409);
  let interrupted = false;
  let replay: unknown;
  await page.route("**/api/kiem-ke/*/scan", async (route) => {
    if (!interrupted) {
      interrupted = true;
      replay = route.request().postDataJSON();
      await route.abort();
      return;
    }
    await route.continue();
  });
  await button("Quét thẻ QR").click();
  await button("Bắt đầu quét").click();
  await expect(page.getByText(/Đã hết video/)).toBeVisible({ timeout: 40000 });
  await expect
    .poll(
      async () => {
        const d = await get();
        return [
          d.events.length,
          d.slots.length,
          d.events.filter((e: { outcome: string }) => e.outcome === "DUPLICATE")
            .length,
        ];
      },
      { timeout: 10000 },
    )
    .toEqual([6, 5, 1]);
  expect(interrupted).toBe(true);
  expect((await send(req, path + "/scan", replay)).ok()).toBeTruthy();
  expect((await get()).events).toHaveLength(6);
  await expect(page.getByText("4/6", { exact: true })).toBeVisible();
  await expect(page.getByText("Cần quét lại · A03")).toBeVisible();
  await expect(page.getByText("Chưa thấy · A06")).toBeVisible();
  await expect(button("Đóng phiên")).toBeDisabled();
  if (process.env.VN_SHOTS) {
    await page.screenshot({
      path: join(tmpdir(), "VeNha1215", "desk.png"),
      fullPage: true,
    });
    await page.setViewportSize({ width: 360, height: 790 });
    await page.screenshot({
      path: join(tmpdir(), "VeNha1215", "mobile.png"),
      fullPage: true,
    });
    expect(
      await page.evaluate(() => document.body.scrollWidth),
    ).toBeLessThanOrEqual(360);
    await page.setViewportSize({ width: 1280, height: 800 });
  }
  await page.getByLabel("Nguồn hình").selectOption("EXTRA");
  await button("Bắt đầu quét").click();
  await expect(page.getByText("6/6", { exact: true })).toBeVisible({
    timeout: 25000,
  });
  await expect
    .poll(
      async () =>
        (await get()).slots.filter(
          (s: { state: string }) => s.state === "REVIEW",
        ).length,
      { timeout: 85000 },
    )
    .toBe(6);
  const data = await get();
  expect(data.events).toHaveLength(8);
  const codes = data.slots.map((s: { ocr: string }) => s.ocr);
  console.log("Kết quả OCR của sáu thẻ mẫu", codes);
  if (process.env.TEST_AI)
    expect(codes).toEqual(["A01", "A02", "A03", "A04", "A05", "A06"]);
  for (const code of ["A01", "A02", "A03", "A04", "A05", "A06"]) {
    await page.locator(".inv-slots button").filter({ hasText: code }).click();
    await button("Duyệt " + code).click();
    await expect(page.locator(".inv-review")).toContainText("Đã duyệt");
  }
  // Ảnh đã duyệt được gắn vào hồ sơ như đầu mối, rồi gỡ có lý do.
  await page.getByText("Gắn ảnh A06 vào hồ sơ").click();
  await page.getByLabel("Hồ sơ cần xác minh").selectOption({ index: 1 });
  await page.getByLabel("Vì sao ảnh này liên quan").fill("Trùng địa danh mẫu");
  await button("Gắn vào hồ sơ").click();
  await page.getByRole("link", { name: "Mở hồ sơ" }).click();
  await expect(page.getByAltText("Ảnh bia ở vị trí A06").first()).toBeVisible();
  await page.getByText("Gỡ khỏi hồ sơ").first().click();
  await page.getByLabel("Lý do gỡ").first().fill("Gắn nhầm");
  await button("Gỡ đầu mối").first().click();
  await expect(page.getByText(/đã gỡ lúc .* Gắn nhầm/).first()).toBeVisible();
  await page.goto("/kiem-ke");
  await page.getByLabel("Chọn phiên").selectOption(path.split("/").pop()!);
  await button("Đóng phiên").click();
  await expect(page.getByText("Đã đóng phiên")).toBeVisible();
  await page.reload();
  await expect(page.getByText("Đã duyệt đủ 6 vị trí")).toBeVisible();
  expect((await send(req, path + "/scan", replay)).status()).toBe(409);
});

test("Phiên được giao chỉ mở cho đúng người, tình nguyện viên không được duyệt", async ({
  page,
  playwright,
  baseURL,
}) => {
  const req = page.request;
  await login(req, "canbo", "OFFICER_PASSWORD");
  const volunteer = await playwright.request.newContext({ baseURL });
  await login(volunteer, "tinhnguyen", "VOLUNTEER_PASSWORD");
  const privateRun = (
    await (await send(req, base, { volunteer: false })).json()
  ).id;
  expect((await volunteer.get(base + "/" + privateRun)).status()).toBe(404);
  const id = (await (await send(req, base, { volunteer: true })).json()).id;
  const path = base + "/" + id;
  expect((await send(req, path + "/ping", {})).status()).toBe(403);
  expect((await send(volunteer, path + "/ping", {})).ok()).toBeTruthy();
  expect((await (await req.get(path)).json()).run.online).toBe(true);
  expect(
    (
      await send(volunteer, path + "/review", { event: id, approve: true })
    ).status(),
  ).toBe(403);
  expect((await send(volunteer, path + "/close", {})).status()).toBe(403);
  expect(
    (
      await send(volunteer, path + "/scan", {
        id,
        position: "A07",
        source: "FILE",
        sharpness: 100,
        jpeg: "invalid",
      })
    ).status(),
  ).toBe(400);
  await volunteer.dispose();
});

test("Webcam mô phỏng, yêu cầu quét lại, tệp cục bộ và từ chối quyền", async ({
  page,
}) => {
  test.setTimeout(120000);
  const req = page.request;
  await login(req, "canbo", "OFFICER_PASSWORD");
  const id = (await (await send(req, base, { volunteer: false })).json()).id;
  const path = base + "/" + id;
  await page.goto("/kiem-ke");
  await page.getByLabel("Chọn phiên").selectOption(id);
  // Only a generated card enters the media stream. Never request the laptop camera in tests.
  await page.evaluate(async () => {
    const card = new Image();
    card.src = "/the-kiem-ke/A03.png";
    await card.decode();
    const canvas = document.createElement("canvas");
    canvas.width = 768;
    canvas.height = 432;
    const ctx = canvas.getContext("2d")!;
    const fake = canvas.captureStream(12);
    const interval = setInterval(() => ctx.drawImage(card, 104, 78), 90);
    const track = fake.getVideoTracks()[0];
    Object.defineProperty(window, "testTrack", { value: track });
    navigator.mediaDevices.getUserMedia = async () => fake;
    const check = setInterval(() => {
      if (track.readyState === "ended") {
        clearInterval(interval);
        clearInterval(check);
      }
    }, 150);
  });
  const play = page.getByRole("button", { name: "Bắt đầu quét" });
  const source = page.getByLabel("Nguồn hình");
  await page.getByRole("button", { name: "Quét thẻ QR" }).click();
  await source.selectOption("CAMERA");
  await play.click();
  const third = page.locator(".inv-slots button").filter({ hasText: "A03" });
  await expect(third).toContainText(/Đang đọc|Chờ duyệt/, { timeout: 20000 });
  await page.getByRole("button", { name: "Dừng", exact: true }).click();
  expect(
    await page.evaluate(() => Reflect.get(window, "testTrack").readyState),
  ).toBe("ended");
  await third.click();
  const get = async () =>
    (await (await req.get(path)).json()).slots.find(
      (s: { position: string }) => s.position === "A03",
    );
  const first = (await get()).event_id;
  await page
    .getByRole("button", { name: "Yêu cầu quét lại" })
    .click({ timeout: 65000 });
  await expect(third).toContainText("Quét lại");
  await source.selectOption("FILE");
  await page
    .getByLabel("Chọn video chứa thẻ mẫu")
    .setInputFiles(
      fileURLToPath(
        new URL(
          "../../apps/web/public/the-kiem-ke/quet-bu.webm",
          import.meta.url,
        ),
      ),
    );
  await play.click();
  await expect(page.getByText(/Đã hết video/)).toBeVisible({ timeout: 18000 });
  await expect(page.getByText("2/6", { exact: true })).toBeVisible();
  expect((await get()).event_id).not.toBe(first);
  expect(
    (
      await send(req, path + "/review", { event: first, approve: true })
    ).status(),
  ).toBe(409);
  await page.evaluate(() => {
    navigator.mediaDevices.getUserMedia = async () => {
      throw new DOMException("denied", "NotAllowedError");
    };
  });
  await source.selectOption("CAMERA");
  await play.click();
  await expect(page.getByText(/Không mở được webcam/)).toBeVisible();
});
