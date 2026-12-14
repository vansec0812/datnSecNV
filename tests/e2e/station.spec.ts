import { randomUUID } from "node:crypto";
import { expect, test, type APIRequestContext } from "@playwright/test";

async function csrf(context: APIRequestContext) {
  const info = await (await context.get("/api/csrf")).json();
  return { [info.header]: info.token };
}
test("IoT · tách trạm, chống trùng, kiểm tra quyền và giữ lịch sử sau tải lại", async ({
  page,
  request,
  baseURL,
}) => {
  test.setTimeout(120000);
  const lab = "/api/iot/stations/lab-01",
    path = "/api/iot/readings";
  const key = process.env.IOT_LAB_KEY;
  if (!key || new URL(baseURL!).hostname !== "127.0.0.1")
    throw new Error("Cần chạy thử trên máy cục bộ với khóa trạm thử.");
  const packet = (humidity: number) => ({
    temperature: 23.5,
    humidity,
    measuredAt: new Date().toISOString(),
    sampleId: randomUUID(),
  });
  const send = async (
    data: ReturnType<typeof packet>,
    station = "lab-01",
    password = key,
  ) =>
    (
      await request.post(path, {
        headers: { "X-Station-Id": station, "X-Station-Key": password },
        data,
        maxRedirects: 0,
      })
    ).status();
  expect(await send(packet(43), "archive-01")).toBe(401);
  expect(await send(packet(43), "lab-01", "invalid")).toBe(401);
  expect(await send(packet(103))).toBe(400);
  expect(
    await send({ ...packet(50), measuredAt: "2020-01-01T00:00:00Z" }),
  ).toBe(400);
  expect(
    await send({ ...packet(50), measuredAt: "2099-01-01T00:00:00Z" }),
  ).toBe(400);
  const first = packet(50);
  expect(await send(first)).toBe(201);
  expect(await send(first)).toBe(204);
  expect(await send({ ...first, humidity: 64 })).toBe(409);
  expect(await send({ ...first, sampleId: randomUUID() })).toBe(409);
  expect((await request.get(lab)).status()).toBe(401);
  const reporter = await request.post("/api/login", {
    headers: await csrf(request),
    form: { username: "nguoidan", password: process.env.REPORTER_PASSWORD! },
  });
  expect(reporter.status()).toBe(204);
  expect(
    (
      await request.post("/api/iot/simulate", {
        headers: await csrf(request),
        data: { scenario: "HUMID" },
      })
    ).status(),
  ).toBe(403);
  expect((await request.get(lab)).status()).toBe(403);
  expect(
    (
      await request.post(path, {
        headers: await csrf(request),
        data: packet(62),
      })
    ).status(),
  ).toBe(403);
  const officer = page.request;
  expect(
    (
      await officer.post("/api/login", {
        headers: await csrf(officer),
        form: { username: "canbo", password: process.env.OFFICER_PASSWORD! },
      })
    ).status(),
  ).toBe(204);
  for (const humidity of [71, 72, 73])
    expect(await send(packet(humidity))).toBe(201);
  const snapshot = async () => await (await officer.get(lab)).json();
  const before = await snapshot();
  expect(
    before.readings.slice(-4).map((p: { humidity: number }) => p.humidity),
  ).toEqual([50, 71, 72, 73]);
  expect(before.alerts[0].kind).toBe("HUMID");
  const ack = lab + "/alerts/" + before.alerts[0].id + "/ack";
  expect((await officer.post(ack)).status()).toBe(403);
  expect(
    (await request.post(ack, { headers: await csrf(request) })).status(),
  ).toBe(403);
  await page.goto("/bao-quan");
  const labButton = page.getByRole("button", { name: "Trạm thử", exact: true });
  await labButton.click();
  await page.getByRole("button", { name: "Ghi nhận cảnh báo" }).click();
  await expect(page.getByRole("status")).toContainText("Đã ghi nhận bởi canbo");
  await page.reload();
  await labButton.click();
  await expect(page.getByRole("status")).toContainText("Đã ghi nhận bởi canbo");
  expect(
    (await officer.post(ack, { headers: await csrf(officer) })).status(),
  ).toBe(409);
  expect(await send(packet(54))).toBe(201);
  const after = await snapshot();
  expect(after.alerts[0].closed_at).toBeTruthy();
  expect(after.alerts[0].acknowledged_by).toBe("canbo");
  await page.getByRole("button", { name: "Làm mới", exact: true }).click();
  await expect(page.getByRole("status")).toContainText("Chưa có cảnh báo");
  const physical = async () =>
    await (await officer.get("/api/iot/stations/archive-01")).json();
  const initial = await physical();
  expect(
    (
      await officer.post("/api/iot/simulate", { data: { scenario: "HUMID" } })
    ).status(),
  ).toBe(403);
  await page.getByRole("button", { name: "Phát 3 số đo ẩm cao" }).click();
  await expect(page.getByRole("status")).toContainText("Độ ẩm cao");
  await page.getByRole("button", { name: "Ghi nhận cảnh báo" }).click();
  await expect(page.getByRole("status")).toContainText("Đã ghi nhận bởi canbo");
  await page.getByRole("button", { name: "Gửi số đo bình thường" }).click();
  await expect(page.getByRole("status")).toContainText("Chưa có cảnh báo");
  expect(
    (await snapshot()).readings
      .slice(-4)
      .map((p: { humidity: number }) => p.humidity),
  ).toEqual([68, 71, 75, 52]);
  expect((await physical()).readings).toEqual(initial.readings);
});
