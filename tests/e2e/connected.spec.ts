import {
  expect,
  test,
  type APIRequestContext,
  type Playwright,
} from "@playwright/test";
import { randomUUID } from "node:crypto";

async function token(c: APIRequestContext) {
  const csrf = await (await c.get("/api/csrf")).json();
  return { [csrf.header]: csrf.token };
}
async function login(
  p: Playwright,
  url: string,
  username: string,
  password: string,
) {
  const c = await p.request.newContext({ baseURL: url });
  // Nginx giới hạn 10 lần đăng nhập mỗi phút khi nhiều bài chạy liền nhau.
  for (let attempt = 0; ; attempt++) {
    const r = await c.post("/api/login", {
      headers: await token(c),
      form: { username, password },
    });
    if (r.status() !== 429 || attempt === 6) {
      expect(r.status(), username).toBe(204);
      return c;
    }
    console.log("Đăng nhập bị giới hạn 429, thử lại:", username);
    await new Promise((done) => setTimeout(done, 7000));
  }
}
async function send(c: APIRequestContext, path: string, data: unknown) {
  return c.post(path, { headers: await token(c), data });
}
async function refused(
  r: Awaited<ReturnType<typeof send>>,
  status: number,
  text: string,
) {
  expect(r.status()).toBe(status);
  expect((await r.json()).message).toContain(text);
}

test("Cầu nối · phụ trách, kiện niêm phong, hộp đo, giám định và đóng hồ sơ", async ({
  page,
  playwright,
  baseURL,
}) => {
  test.setTimeout(180000);
  const env = process.env as Record<string, string>;
  const [reporter, officer, reviewer, family] = await Promise.all([
    login(playwright, baseURL!, "nguoidan", env.REPORTER_PASSWORD),
    login(playwright, baseURL!, "canbo", env.OFFICER_PASSWORD),
    login(playwright, baseURL!, "nguoiduyet", env.REVIEWER_PASSWORD),
    login(playwright, baseURL!, "thannhan", env.FAMILY_PASSWORD),
  ]);
  try {
    const made = await reporter.post("/api/ho-so", {
      headers: { ...(await token(reporter)), "Idempotency-Key": randomUUID() },
      data: {
        title: "Cầu nối · mô phỏng",
        location: "Địa bàn mô phỏng",
        source: "Sổ tay mô phỏng",
        story: "Nội dung mô phỏng",
      },
    });
    const { id, code } = await made.json();
    const root = "/api/ho-so/" + id;
    const inbox = async (c: APIRequestContext) =>
      (await (await c.get("/api/hop-viec")).json()).items.map(
        (i: { title: string }) => i.title,
      );
    expect(await inbox(reviewer)).toContain(`Hồ sơ mới ${code} chờ tiếp nhận`);

    // Người phụ trách và ghi chú nội bộ
    let version = 0;
    const move = (c: APIRequestContext, status: string) =>
      send(c, root + "/trang-thai", { status, message: "Cập nhật", version });
    expect((await move(officer, "RECEIVED")).status()).toBe(204);
    version++;
    await refused(await move(reviewer, "REVIEW"), 409, "cán bộ khác phụ trách");
    expect((await move(officer, "REVIEW")).status()).toBe(204);
    version++;
    expect(
      (
        await send(officer, root + "/ghi-chu", { body: "Ghi chú kín" })
      ).status(),
    ).toBe(201);
    expect(
      (await send(reporter, root + "/ghi-chu", { body: "x" })).status(),
    ).toBe(403);
    expect(await (await reporter.get(root + "/tien-do")).text()).not.toContain(
      "Ghi chú kín",
    );
    expect((await reporter.get(root + "/dau-moi")).status()).toBe(403);
    expect((await reporter.get(root + "/nhat-ky")).status()).toBe(403);

    // Đại diện gia đình
    await send(family, "/api/theo-doi", { code, reason: "Đại diện mô phỏng" });
    expect(
      (
        await send(officer, "/api/theo-doi/" + id + "/thannhan", {
          state: "GRANTED",
          note: "Giấy ủy quyền mô phỏng",
        })
      ).status(),
    ).toBe(204);
    expect(
      (await (await family.get("/api/theo-doi")).json()).find(
        (g: { code: string }) => g.code === code,
      ).note,
    ).toBe("Giấy ủy quyền mô phỏng");

    // Lượt chuyển và kiện niêm phong
    const referralId = (
      await (
        await send(officer, root + "/luot-adn", {
          destination: "Đơn vị mô phỏng",
          recipient: "thannhan",
        })
      ).json()
    ).id;
    const events = root + "/luot-adn/" + referralId + "/su-kien";
    const act = (action: string, v: number) =>
      send(officer, events, {
        action,
        version: v,
        reference: action,
        note: action,
      });
    expect((await act("SEND", 0)).status()).toBe(204);
    const simulate = (scenario: string) =>
      send(officer, "/api/iot/simulate", { scenario, station: "box-01" });
    expect(
      (
        await send(officer, "/api/iot/simulate", {
          scenario: "NORMAL",
          station: "archive-01",
        })
      ).status(),
    ).toBe(403);
    expect((await simulate("NORMAL")).status()).toBe(204);
    const parcel = {
      referralId,
      station: "box-01",
      sealCode: "NP-MP-77",
      itemCount: 2,
    };
    expect(
      (
        await send(officer, "/api/kien", { ...parcel, station: "lab-01" })
      ).status(),
    ).toBe(400);
    expect((await send(family, "/api/kien", parcel)).status()).toBe(403);
    const created = await send(officer, "/api/kien", parcel);
    expect(created.status()).toBe(201);
    const ship = "/api/kien/" + (await created.json()).id;
    await refused(
      await send(officer, "/api/kien", parcel),
      409,
      "chưa kết thúc",
    );
    const step = (c: APIRequestContext, action: string, v: number, more = {}) =>
      send(c, ship + "/buoc", {
        action,
        version: v,
        note: "Biên bản mô phỏng",
        ...more,
      });
    expect((await simulate("LID_OPEN")).status()).toBe(204);
    await refused(await step(officer, "DEPART", 0), 409, "cảnh báo");
    expect((await simulate("NORMAL")).status()).toBe(204);
    expect((await step(reviewer, "DEPART", 0)).status()).toBe(403);
    expect((await step(officer, "DEPART", 0)).status()).toBe(204);
    await refused(await act("ACCEPT", 1), 409, "Kiện bàn giao");
    const hidden =
      (await (await reviewer.get(ship)).text()) +
      (await (await reviewer.get("/api/kien?referral=" + referralId)).text());
    expect(hidden).not.toContain("NP-MP-77");
    expect(hidden).not.toContain("item_count");
    expect(hidden).not.toContain("2 đơn vị");
    expect((await simulate("HOT")).status()).toBe(204);
    const receipt = { sealCode: "NP-MP-77", itemCount: 2 };
    await refused(
      await step(officer, "RECEIVE", 1, receipt),
      409,
      "khác người gửi",
    );
    expect((await step(reviewer, "RECEIVE", 1)).status()).toBe(400);
    expect((await step(reviewer, "RECEIVE", 1, receipt)).status()).toBe(204);
    const arrived = await (await reviewer.get(ship)).json();
    expect(arrived.state).toBe("QUARANTINED");
    expect(arrived.journey.t_max).toBe(35);
    expect(arrived.journey.alerts.map((a: { kind: string }) => a.kind)).toEqual(
      ["TEMPERATURE"],
    );
    expect(arrived.events.at(-1).note).toContain("cảnh báo điều kiện");
    await refused(await act("ACCEPT", 1), 409, "cách ly");
    await refused(await step(reviewer, "RELEASE", 2), 409, "không tự kết thúc");

    // Hoàn tất cách ly trên giao diện, bằng một cán bộ khác
    await page.context().addCookies((await officer.storageState()).cookies);
    await page.goto("/hop-viec");
    await page
      .getByRole("button", { name: `Kiện ${arrived.code} cần lập biên bản` })
      .click();
    await expect(page.getByText("Cách ly để kiểm tra").first()).toBeVisible();
    await page.getByLabel("Số biên bản và cách xử lý").fill("BB-01 mô phỏng");
    await page.getByRole("button", { name: "Kết thúc cách ly" }).click();
    await expect(page.locator(".ship-RECEIVED")).toBeVisible();
    expect((await act("ACCEPT", 1)).status()).toBe(204);
    expect((await simulate("NORMAL")).status()).toBe(204);

    // Số đo gửi bù sau khi nhận vẫn lộ ra việc mở nắp trên đường
    const second = async () =>
      (
        await (
          await send(officer, root + "/luot-adn", {
            destination: "Đơn vị mô phỏng 2",
            recipient: "thannhan",
          })
        ).json()
      ).id;
    const lateReferral = await second();
    const lateParcel =
      "/api/kien/" +
      (
        await (
          await send(officer, "/api/kien", {
            ...parcel,
            referralId: lateReferral,
          })
        ).json()
      ).id;
    const lateStep = async (c: APIRequestContext, action: string, v: number) =>
      (
        await send(c, lateParcel + "/buoc", {
          action,
          version: v,
          note: "Mô phỏng",
          ...receipt,
        })
      ).status();
    expect(await lateStep(officer, "DEPART", 0)).toBe(204);
    expect((await simulate("NORMAL")).status()).toBe(204);
    const station = await (
      await officer.get("/api/iot/stations/box-01")
    ).json();
    const during = new Date(
      Date.parse(station.readings.at(-1).measuredAt) + 200,
    ).toISOString();
    await page.waitForTimeout(1000);
    expect(await lateStep(reviewer, "RECEIVE", 1)).toBe(204);
    expect((await (await officer.get(lateParcel)).json()).state).toBe(
      "RECEIVED",
    );
    const device = await playwright.request.newContext({ baseURL });
    const delayed = await device.post("/api/iot/readings", {
      headers: { "X-Station-Id": "box-01", "X-Station-Key": env.IOT_BOX_KEY },
      data: {
        sampleId: randomUUID(),
        measuredAt: during,
        humidity: 52,
        temperature: 23,
        lidOpen: true,
      },
    });
    expect(delayed.status()).toBe(201);
    await device.dispose();
    const reviewed = await (await officer.get(lateParcel)).json();
    expect(
      reviewed.journey.alerts.map((x: { kind: string }) => x.kind),
    ).toContain("LID_OPEN");
    expect(await inbox(officer)).toContain(
      `Kiện ${reviewed.code} có cảnh báo gửi bù sau khi nhận: nắp hộp đang mở`,
    );
    expect((await simulate("NORMAL")).status()).toBe(204);

    // Trả lượt giám định không làm mất dấu kiện đã lập
    const returned = await second();
    const waiting =
      "/api/kien/" +
      (
        await (
          await send(officer, "/api/kien", { ...parcel, referralId: returned })
        ).json()
      ).id;
    for (const [referral, action, v] of [
      [returned, "SEND", 0],
      [returned, "RETURN", 1],
      [lateReferral, "SEND", 0],
      [lateReferral, "RETURN", 1],
    ] as const)
      expect(
        (
          await send(officer, `${root}/luot-adn/${referral}/su-kien`, {
            action,
            version: v,
            reference: action,
            note: action,
          })
        ).status(),
        action,
      ).toBe(204);

    // Không đóng hồ sơ khi còn việc, trả lời đề nghị của gia đình
    expect((await move(officer, "ANSWERED")).status()).toBe(204);
    version++;
    await refused(await move(officer, "CLOSED"), 409, "giám định");
    expect((await act("INCONCLUSIVE", 2)).status()).toBe(204);
    await refused(await move(officer, "CLOSED"), 409, "kiện bàn giao");
    expect(
      (
        await send(officer, waiting + "/buoc", {
          action: "CANCEL",
          version: 0,
          note: "Lượt đã trả lại",
        })
      ).status(),
    ).toBe(204);
    expect(
      (await send(family, root + "/de-nghi", { body: "Xin xem lại" })).status(),
    ).toBe(201);
    await refused(
      await send(family, root + "/de-nghi", { body: "Lần hai" }),
      409,
      "đang chờ",
    );
    await refused(await move(officer, "CLOSED"), 409, "đề nghị xem lại");
    await page.goto("/ho-so/" + id);
    await page.getByLabel("Trả lời người đề nghị").fill("Đã đối chiếu lại");
    await page.getByRole("button", { name: "Gửi trả lời" }).click();
    await expect(page.getByText("Đã đối chiếu lại")).toBeVisible();
    expect((await move(officer, "CLOSED")).status()).toBe(204);
    version++;
    await refused(await act("RESUME", 3), 409, "Hồ sơ đã đóng");
    await refused(
      await send(officer, "/api/cong-viec", {
        kind: "VOLUNTEER",
        assignee: "tinhnguyen",
        caseId: id,
        title: "Việc muộn",
        instructions: "Mô phỏng",
      }),
      409,
      "Hồ sơ đã đóng",
    );
    expect(await inbox(family)).toContain(
      `Đề nghị về hồ sơ ${code} đã được trả lời`,
    );
    const late = await reporter.post(root + "/tep", {
      headers: await token(reporter),
      multipart: {
        file: {
          name: "muon.pdf",
          mimeType: "application/pdf",
          buffer: Buffer.from("%PDF-1.4\n%%EOF"),
        },
      },
    });
    expect(late.status()).toBe(409);
    for (const width of [1280, 390]) {
      await page.setViewportSize({ width, height: 860 });
      for (const path of [
        "/ho-so/" + id,
        "/hop-viec",
        "/bao-quan?tram=box-01",
        "/bao-quan?kien=" + ship.split("/").pop(),
      ]) {
        await page.goto(path);
        await page.locator("h1").waitFor();
        await page.waitForLoadState("networkidle");
        expect(
          await page.evaluate(() => document.documentElement.scrollWidth),
          path + " " + width,
        ).toBeLessThanOrEqual(width);
        if (process.env.VN_SHOTS)
          await page.screenshot({
            path: `${process.env.TEMP}/vn-new-${path
              .split("?")
              .pop()!
              .replace(/[^a-z]/g, "")
              .slice(0, 8)}${width}.jpg`,
            fullPage: true,
          });
      }
    }
  } finally {
    await Promise.all(
      [reporter, officer, reviewer, family].map((c) => c.dispose()),
    );
  }
});

test("Quản trị · tạo và khóa tài khoản, không đọc được hồ sơ", async ({
  playwright,
  baseURL,
}) => {
  const admin = await login(
    playwright,
    baseURL!,
    "quantri",
    process.env.ADMIN_PASSWORD!,
  );
  const username = "tn" + randomUUID().replaceAll("-", "").slice(0, 10),
    password = randomUUID();
  const path = "/api/quan-tri/tai-khoan";
  expect(await (await admin.get("/api/ho-so")).json()).toEqual([]);
  for (const url of [
    "/api/kien",
    "/api/iot/stations",
    "/api/kiem-ke",
    "/api/ho-so/can-bo",
  ])
    expect((await admin.get(url)).status(), url).toBe(403);
  const input = {
    username,
    name: "Tình nguyện viên thử",
    role: "VOLUNTEER",
    password,
  };
  expect((await send(admin, path, { ...input, role: "ADMIN" })).status()).toBe(
    400,
  );
  expect((await send(admin, path, input)).status()).toBe(201);
  expect((await send(admin, path, input)).status()).toBe(409);
  const user = await login(playwright, baseURL!, username, password);
  expect((await user.get(path)).status()).toBe(403);
  expect((await user.get("/api/me")).status()).toBe(200);
  expect(
    (await send(admin, path + "/" + username, { active: false })).status(),
  ).toBe(204);
  expect((await user.get("/api/me")).status()).toBe(401);
  expect(
    (await send(admin, path + "/quantri", { active: false })).status(),
  ).toBe(409);
  const log = await (await admin.get("/api/quan-tri/nhat-ky")).json();
  expect(log[0]).toMatchObject({
    actor: "quantri",
    action: "ACCOUNT_LOCK",
    object_id: username,
  });
  await user.dispose();
  await admin.dispose();
});
