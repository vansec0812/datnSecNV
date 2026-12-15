import { test, expect, type Page } from "@playwright/test";
import { fileURLToPath } from "node:url";
import { tmpdir } from "node:os";
import { join } from "node:path";

const base = "/api/kiem-ke";

async function open(page: Page) {
  const req = page.request;
  async function post(url: string, data: unknown, form = false) {
    const { header, token } = await (await req.get("/api/csrf")).json();
    return req.post(url, {
      headers: { [header]: token },
      ...(form ? { form: data as Record<string, string> } : { data }),
    });
  }
  expect(
    (
      await post(
        "/api/login",
        { username: "canbo", password: process.env.OFFICER_PASSWORD! },
        true,
      )
    ).status(),
  ).toBe(204);
  const { id } = await (await post(base, { volunteer: false })).json();
  await page.goto("/kiem-ke");
  await page.getByLabel("Chọn phiên").selectOption(id);
  await expect(
    page.getByRole("button", { name: "AI nhận diện bia" }),
  ).toHaveAttribute("aria-pressed", "true");
  const path = base + "/" + id;
  return { get: async () => (await req.get(path)).json(), post, path };
}

const play = (page: Page) =>
  page.getByRole("button", { name: "Bắt đầu quét" }).click();
const preview = (page: Page) => page.getByAltText("Ảnh bia chờ xác nhận");
const save = (page: Page) => page.getByRole("button", { name: "Lưu ảnh bia" });
const pos = (page: Page) => page.getByLabel("Vị trí trên sơ đồ");

test("Video không QR · chỉ gửi vùng bia đã chọn, đối chiếu và duyệt", async ({
  page,
}) => {
  test.setTimeout(150000);
  const { get, post, path } = await open(page);
  const requests: Record<string, unknown>[] = [];
  page.on("request", (r) => {
    if (r.url().endsWith("/scan")) requests.push(r.postDataJSON());
  });
  await play(page);
  await expect(preview(page)).toBeVisible({ timeout: 18000 });
  await expect(save(page)).toBeDisabled();
  expect(requests).toHaveLength(0);
  expect((await get()).slots).toHaveLength(0);
  const firstBox = await page.locator(".vision-box").boundingBox();
  expect(firstBox).toBeTruthy();
  if (process.env.VN_VISION_SHOTS) {
    for (const width of [1280, 360, 320]) {
      await page.setViewportSize({ width, height: 850 });
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth),
      ).toBeLessThanOrEqual(width);
      await page.screenshot({
        path: join(tmpdir(), "VeNha1216", "vision-" + width + ".png"),
        fullPage: true,
      });
    }
    await page.setViewportSize({ width: 1280, height: 850 });
  }
  await page.getByRole("button", { name: "Bỏ qua" }).click();
  await expect(preview(page)).toBeHidden();
  await expect(preview(page)).toBeVisible({ timeout: 18000 });
  const nextBox = await page.locator(".vision-box").boundingBox();
  expect(nextBox!.x).toBeGreaterThan(firstBox!.x + 60);
  expect(requests).toHaveLength(0);
  await pos(page).selectOption("A05");
  await save(page).click();
  await expect(page.getByAltText("Ảnh bia A05")).toBeVisible({
    timeout: 10000,
  });
  await expect(preview(page)).toBeVisible({ timeout: 18000 });
  await expect(pos(page).locator("option[value=A05]")).toHaveCount(0);
  await pos(page).selectOption("A02");
  await save(page).click();
  await expect(page.getByText(/Đã hết video/)).toBeVisible({ timeout: 15000 });
  await expect
    .poll(
      async () =>
        (await get()).slots.filter(
          (s: { state: string }) => s.state === "REVIEW",
        ).length,
      { timeout: 75000 },
    )
    .toBe(2);
  const report = await get();
  expect(report.events).toHaveLength(2);
  expect(requests.map((item) => item.position)).toEqual(["A05", "A02"]);
  expect(
    requests.every((item) => item.detection === "HOG_MLP_V1"),
  ).toBeTruthy();
  console.log(
    "OCR ảnh cắt",
    report.slots.map((s: { ocr: string }) => s.ocr),
  );
  if (process.env.TEST_AI === "1")
    expect(
      report.slots.every(
        (s: { model: string; ocr: string }) => s.model && s.ocr?.trim(),
      ),
    ).toBeTruthy();
  const payload = { ...requests[0], id: crypto.randomUUID(), position: "A01" };
  expect((await post(path + "/scan", { ...payload, score: 2 })).status()).toBe(
    400,
  );
  expect(
    (
      await post(path + "/scan", { ...payload, detection: "QR", score: null })
    ).status(),
  ).toBe(400);
  const inscription = "MÔ PHỎNG\nTƯỞNG NIỆM";
  await page.getByLabel("Chữ đã đối chiếu trên bia").fill(inscription);
  await page.getByRole("button", { name: "Duyệt A02" }).click();
  await expect(page.locator(".inv-review")).toContainText("Đã duyệt");
  const saved = await get();
  expect(
    saved.events.find((e: { position: string }) => e.position === "A02")
      .inscription,
  ).toBe(inscription);
  expect(saved.slots[0].ocr).toBe(report.slots[0].ocr);
  await page.reload();
  await page.getByLabel("Chọn phiên").selectOption(path.split("/").pop()!);
  await page.locator(".inv-slots button").filter({ hasText: "A02" }).click();
  await expect(page.locator(".inv-review")).toContainText(
    "Bia do AI phát hiện",
  );
  await expect(page.locator(".inv-review")).not.toContainText("Khác mã");
  await expect(page.locator(".inv-review")).toContainText(inscription);
});

test("Webcam ảo · bỏ qua khung trống, dừng camera và đọc tệp riêng", async ({
  page,
}) => {
  test.setTimeout(90000);
  const { get } = await open(page);
  await page.evaluate(async () => {
    const image = new Image();
    image.src = "/the-kiem-ke/bia-mau.png";
    await image.decode();
    const canvas = document.createElement("canvas");
    canvas.width = 768;
    canvas.height = 432;
    const ctx = canvas.getContext("2d")!;
    const fake = canvas.captureStream(12);
    const track = fake.getVideoTracks()[0];
    const timer = setInterval(() => {
      if (track.readyState === "ended") {
        clearInterval(timer);
        return;
      }
      ctx.fillStyle = "#788574";
      ctx.fillRect(0, 0, 768, 432);
      if (document.body.dataset.stone === "show") ctx.drawImage(image, 0, 0);
    }, 90);
    Reflect.set(window, "testTrack", track);
    navigator.mediaDevices.getUserMedia = async () => fake;
  });
  const source = page.getByLabel("Nguồn hình");
  await source.selectOption("CAMERA");
  await play(page);
  await expect(page.getByText(/Đưa một bia đứng/)).toBeVisible({
    timeout: 12000,
  });
  await expect(preview(page)).toHaveCount(0);
  await page.evaluate(() => (document.body.dataset.stone = "show"));
  await expect(preview(page)).toBeVisible({ timeout: 15000 });
  expect(
    await page.evaluate(() => Reflect.get(window, "testTrack").readyState),
  ).toBe("ended");
  await page.getByRole("button", { name: "Bỏ qua" }).click();
  expect((await get()).events).toHaveLength(0);
  await source.selectOption("FILE");
  await page
    .getByLabel("Chọn video có bia")
    .setInputFiles(
      fileURLToPath(
        new URL(
          "../../apps/web/public/the-kiem-ke/bia-mo-phong.webm",
          import.meta.url,
        ),
      ),
    );
  await play(page);
  await expect(preview(page)).toBeVisible({ timeout: 16000 });
  await pos(page).selectOption("A06");
  await save(page).click();
  await expect.poll(async () => (await get()).events[0]?.source).toBe("FILE");
  await page.getByRole("button", { name: "Dừng", exact: true }).click();
  expect((await get()).events).toHaveLength(1);
});
