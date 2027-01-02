import { expect, test } from "@playwright/test";
import { execFileSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import { env, login, newCase, ok, send, signIn, toReview, token } from "./help";

test("Tài khoản · đổi mật khẩu làm mất hiệu lực phiên cũ, ngày nghỉ do quản trị giữ", async ({
  page,
  playwright,
  baseURL,
}) => {
  test.setTimeout(150000);
  const admin = await login(
    playwright,
    baseURL!,
    "quantri",
    env.ADMIN_PASSWORD,
  );
  const username = "thu" + Date.now().toString(36),
    first = randomUUID(),
    next = randomUUID();
  await ok(
    send(admin, "/api/quan-tri/tai-khoan", {
      username,
      name: "Tài khoản thử",
      role: "REPORTER",
      password: first,
    }),
    201,
  );
  const old = await login(playwright, baseURL!, username, first);
  await signIn(page.request, username, first);
  await page.goto("/tai-khoan");
  const fill = async (current: string, again: string) => {
    await page.getByLabel("Mật khẩu hiện tại").fill(current);
    await page.getByLabel("Mật khẩu mới, từ 12 ký tự").fill(next);
    await page.getByLabel("Nhập lại mật khẩu mới").fill(again);
    await page.getByRole("button", { name: "Đổi mật khẩu" }).click();
  };
  await fill(first, "khac-nhau-hoan-toan");
  await expect(page.getByRole("alert")).toContainText("khác nhau");
  await fill("sai-mat-khau-cu", next);
  await expect(page.getByRole("alert")).toContainText("chưa đúng");
  await fill(first, next);
  await expect(page.getByRole("status")).toContainText("Đã đổi mật khẩu");
  expect((await old.get("/api/me")).status()).toBe(401);
  await signIn(old, username, first, 401);
  await signIn(old, username, next);
  expect((await old.get("/api/me")).status()).toBe(200);

  const path = "/api/quan-tri/ngay-nghi",
    day = "2031-05-0" + (1 + Math.floor(Math.random() * 9));
  expect((await old.get(path)).status()).toBe(403);
  await admin.delete(path + "/" + day, { headers: await token(admin) });
  const holiday = { day, name: "Ngày thử", source: "Bài kiểm thử" };
  await ok(send(admin, path, holiday), 201);
  expect((await send(admin, path, holiday)).status()).toBe(409);
  const days = (await (await admin.get(path)).json()).map((h: any) => h.day);
  expect(days).toEqual(expect.arrayContaining([day, "2027-07-27"]));
  await ok(admin.delete(path + "/" + day, { headers: await token(admin) }));
  await Promise.all([admin.dispose(), old.dispose()]);
});

test("Kho · tủ lưu mẫu âm độ và cửa mở khi chưa đăng ký", async ({
  page,
  request,
}) => {
  const officer = page.request;
  await signIn(officer, "canbo", env.OFFICER_PASSWORD);
  const base = "/api/iot/stations/tu-01";
  const open = async () =>
    (await (await officer.get(base)).json()).alerts
      .filter((a: any) => !a.closed_at)
      .map((a: any) => a.kind);
  await send(officer, base + "/ra-vao/ket-thuc", {});
  // Lượt ra trước đó còn hai phút để đóng cửa, chờ bằng cách gửi số đo cũ là không hợp lệ nên bỏ qua nếu có.
  const visits = (await (await officer.get(base)).json()).visits;
  const recent = visits.some(
    (v: any) => v.ended_at && Date.now() - Date.parse(v.ended_at) < 125000,
  );
  const reading = await request.post("/api/iot/readings", {
    headers: { "X-Station-Id": "tu-01", "X-Station-Key": env.IOT_COLD_KEY },
    data: {
      sampleId: randomUUID(),
      measuredAt: new Date().toISOString(),
      humidity: 40,
      temperature: -75.5,
      lidOpen: false,
    },
  });
  expect(reading.status()).toBe(201);
  await page.goto("/bao-quan?tram=tu-01");
  await expect(page.getByText("-75,5 °C").first()).toBeVisible();
  if (!recent) {
    await page.getByRole("button", { name: "Mở cửa kho" }).click();
    await expect(
      page.getByText("Cửa kho mở khi chưa đăng ký").first(),
    ).toBeVisible();
    await page.getByRole("button", { name: "Gửi số đo bình thường" }).click();
    await expect.poll(open).not.toContain("DOOR");
  }
  await page.getByLabel("Mục đích vào kho").fill("Kiểm kê định kỳ");
  await page.getByRole("button", { name: "Đăng ký vào kho" }).click();
  await expect(page.getByText("đang ở trong kho")).toBeVisible();
  await ok(
    send(officer, "/api/iot/simulate", {
      scenario: "LID_OPEN",
      station: "tu-01",
    }),
  );
  expect(await open()).not.toContain("DOOR");
  await ok(
    send(officer, "/api/iot/simulate", {
      scenario: "NORMAL",
      station: "tu-01",
    }),
  );
  await page.getByRole("button", { name: "Tôi đã ra và đóng cửa" }).click();
  await expect(page.getByLabel("Mục đích vào kho")).toBeVisible();
  expect(
    (
      await send(officer, "/api/iot/stations/box-01/ra-vao", { purpose: "x" })
    ).status(),
  ).toBe(400);
});

test("Giám định · hạn 3 ngày làm việc và mẫu thân nhân quá 72 giờ bị cách ly", async ({
  playwright,
  baseURL,
}) => {
  test.setTimeout(150000);
  const [reporter, officer, reviewer, family] = await Promise.all([
    login(playwright, baseURL!, "nguoidan", env.REPORTER_PASSWORD),
    login(playwright, baseURL!, "canbo", env.OFFICER_PASSWORD),
    login(playwright, baseURL!, "nguoiduyet", env.REVIEWER_PASSWORD),
    login(playwright, baseURL!, "thannhan", env.FAMILY_PASSWORD),
  ]);
  const { id, code } = await newCase(reporter);
  await toReview(officer, id);
  await ok(send(family, "/api/theo-doi", { code, reason: "Thân nhân" }), 202);
  await ok(
    send(officer, `/api/theo-doi/${id}/thannhan`, {
      state: "GRANTED",
      note: "Đã đối chiếu",
    }),
  );
  const root = `/api/ho-so/${id}/luot-adn`;
  const made = await ok(
    send(officer, root, {
      destination: "Đơn vị mô phỏng",
      recipient: "thannhan",
    }),
    201,
  );
  const referralId = (await made.json()).id;
  const box = (scenario: string) =>
    ok(send(officer, "/api/iot/simulate", { scenario, station: "box-01" }));
  await box("NORMAL");
  const parcel = {
    referralId,
    station: "box-01",
    sealCode: "NP-72",
    itemCount: 2,
    content: "RELATIVE",
  };
  expect((await send(officer, "/api/kien", parcel)).status()).toBe(400);
  const collectedAt = new Date(Date.now() - 73 * 3600000).toISOString();
  const created = await ok(
    send(officer, "/api/kien", { ...parcel, collectedAt }),
    201,
  );
  const kien = "/api/kien/" + (await created.json()).id;
  await ok(
    send(officer, kien + "/buoc", { action: "DEPART", version: 0, note: "Đi" }),
  );
  await box("NORMAL");
  await ok(
    send(reviewer, kien + "/buoc", {
      action: "RECEIVE",
      version: 1,
      note: "Đủ",
      sealCode: "NP-72",
      itemCount: 2,
    }),
  );
  const late = await (await reviewer.get(kien)).json();
  expect(late.state).toBe("QUARANTINED");
  expect(late.events.at(-1).note).toContain("quá 72 giờ từ lúc thu mẫu");
  await ok(
    send(officer, kien + "/buoc", {
      action: "RELEASE",
      version: 2,
      note: "Biên bản 1",
    }),
  );

  const step = (action: string, version: number) =>
    send(officer, `${root}/${referralId}/su-kien`, {
      action,
      version,
      reference: "CV " + action,
      note: "Ghi",
    });
  const row = async () => (await (await officer.get(root)).json())[0];
  await ok(step("SEND", 0));
  await ok(step("ACCEPT", 1));
  expect((await row()).due_at).toBeUndefined();
  expect((await step("RESULT_SENT", 2)).status()).toBe(409);
  await ok(step("REMAINS", 2));
  const due = await row();
  expect(due.due_days).toBe(3);
  expect(due.due_basis).toContain("Điều 23");
  expect(Date.parse(due.due_at)).toBeGreaterThan(Date.now() + 2 * 86400000);
  await ok(step("RESULT_SENT", 3));
  expect((await row()).due_at).toBeUndefined();
  await ok(step("RELATIVE", 4));
  await ok(step("MATCH", 5));
  expect((await row()).due_days).toBe(5);
  await Promise.all(
    [reporter, officer, reviewer, family].map((c) => c.dispose()),
  );
});

test("Hồ sơ · tìm không dấu, chia trang và phát hiện tệp bị sửa", async ({
  page,
  playwright,
  baseURL,
}) => {
  test.setTimeout(120000);
  const reporter = await login(
    playwright,
    baseURL!,
    "nguoidan",
    env.REPORTER_PASSWORD,
  );
  const mark = "Đồi Mỏ " + Date.now().toString(36);
  let id = "";
  for (let i = 0; i < 21; i++)
    id = (await newCase(reporter, { title: mark })).id;
  const officer = page.request;
  await signIn(officer, "canbo", env.OFFICER_PASSWORD);
  await page.goto("/");
  await page.getByLabel("Tìm hồ sơ").fill(mark.replace("Đồi Mỏ", "doi mo"));
  await expect(page.getByText("Trang 1 trên 2 · 21 hồ sơ")).toBeVisible();
  await expect(page.locator(".docket")).toHaveCount(20);
  await page.getByRole("button", { name: "Trang sau" }).click();
  await expect(page.locator(".docket")).toHaveCount(1);
  const wild = await (
    await officer.get("/api/ho-so/hang-doi?q=%25%25%25")
  ).json();
  expect(wild.total).toBe(0);

  const png = Buffer.from(
    "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==",
    "base64",
  );
  const up = await reporter.post(`/api/ho-so/${id}/tep`, {
    headers: await token(reporter),
    multipart: {
      file: { name: "anh.png", mimeType: "image/png", buffer: png },
    },
  });
  const file = (await up.json()).id;
  expect(await (await officer.get("/api/tep/" + file)).body()).toEqual(png);
  await page.goto("/ho-so/" + id);
  const check = page.getByRole("button", {
    name: "Kiểm tra tệp còn nguyên vẹn",
  });
  await check.click();
  await expect(page.getByText("Các tệp khớp mã SHA-256")).toBeVisible();
  expect((await reporter.get(`/api/ho-so/${id}/toan-ven`)).status()).toBe(403);
  if (process.env.API_CONTAINER) {
    execFileSync("docker", [
      "exec",
      process.env.API_CONTAINER,
      "sh",
      "-c",
      `printf x >> /data/files/${file}`,
    ]);
    await check.click();
    await expect(
      page.getByText("Không còn khớp bản đã nhận: anh.png"),
    ).toBeVisible();
    expect((await officer.get("/api/tep/" + file)).status()).toBe(409);
    const inbox = await (await officer.get("/api/hop-viec")).json();
    expect(inbox.items[0].title).toContain("tệp không còn khớp");
  }
  await reporter.dispose();
});
