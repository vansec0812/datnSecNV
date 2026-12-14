import {
  test,
  expect,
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
  name: string,
  variable: string,
) {
  const c = await p.request.newContext({ baseURL: url });
  const r = await c.post("/api/login", {
    headers: await token(c),
    form: { username: name, password: process.env[variable]! },
  });
  expect(r.status()).toBe(204);
  return c;
}
async function send(c: APIRequestContext, path: string, data: unknown) {
  return c.post(path, { headers: await token(c), data });
}
test("Hồ sơ, tư liệu và quyền theo dõi qua API thực", async ({
  playwright,
  baseURL,
}) => {
  const reporter = await login(
    playwright,
    baseURL!,
    "nguoidan",
    "REPORTER_PASSWORD",
  );
  const officer = await login(
    playwright,
    baseURL!,
    "canbo",
    "OFFICER_PASSWORD",
  );
  const family = await login(
    playwright,
    baseURL!,
    "thannhan",
    "FAMILY_PASSWORD",
  );
  const other = await login(
    playwright,
    baseURL!,
    "giadinh2",
    "SECOND_FAMILY_PASSWORD",
  );
  try {
    const key = randomUUID();
    const input = {
      title: "Hồ sơ minh họa · Lời kể của đồng đội",
      source: "Nguồn mô phỏng riêng",
      story: "Tư liệu giả lập dành cho kiểm thử.",
      location: "Địa bàn mô phỏng A",
    };
    const headers = { ...(await token(reporter)), "Idempotency-Key": key };
    const submit = await reporter.post("/api/ho-so", { headers, data: input });
    expect(submit.status()).toBe(201);
    const { id, code } = await submit.json();
    expect(
      (await reporter.post("/api/ho-so", { headers, data: input })).status(),
    ).toBe(200);
    expect(
      (
        await reporter.post("/api/ho-so", {
          headers,
          data: { ...input, title: "Nội dung khác" },
        })
      ).status(),
    ).toBe(409);
    const path = "/api/ho-so/" + id,
      detail = path + "/tien-do";
    expect((await family.get(detail)).status()).toBe(404);
    expect(
      (
        await send(family, "/api/theo-doi", {
          code,
          reason: "Đại diện gia đình mô phỏng",
        })
      ).status(),
    ).toBe(202);
    const grant = "/api/theo-doi/" + id + "/thannhan";
    expect((await send(officer, grant, { state: "GRANTED" })).status()).toBe(
      204,
    );
    const file = await reporter.post(path + "/tep", {
      headers: await token(reporter),
      multipart: {
        file: {
          name: "tu-lieu-mau.pdf",
          mimeType: "application/pdf",
          buffer: Buffer.from("%PDF-1.4\n% Simulated attachment\n%%EOF"),
        },
      },
    });
    expect(file.status()).toBe(201);
    const filePath = "/api/tep/" + (await file.json()).id;
    expect((await family.get(filePath)).status()).toBe(404);
    expect(
      (
        await officer.put(filePath + "/chia-se?shared=true", {
          headers: await token(officer),
        })
      ).status(),
    ).toBe(204);
    expect((await family.get(filePath)).status()).toBe(200);
    expect((await other.get(detail)).status()).toBe(404);
    expect((await other.get(filePath)).status()).toBe(404);
    expect(
      (
        await send(family, path + "/trang-thai", {
          status: "RECEIVED",
          message: "Sai vai trò",
          version: 0,
        })
      ).status(),
    ).toBe(403);
    expect(
      (
        await officer.post(path + "/trang-thai", {
          data: { status: "RECEIVED", message: "Thiếu CSRF", version: 0 },
        })
      ).status(),
    ).toBe(403);
    for (const [index, status] of [
      "RECEIVED",
      "REVIEW",
      "WAITING",
      "REVIEW",
      "ANSWERED",
      "CLOSED",
      "REVIEW",
    ].entries()) {
      const user = index === 3 ? reporter : officer;
      const message =
        index === 3
          ? "Bổ sung riêng của nhân chứng"
          : "Cập nhật thử nghiệm " + index;
      expect(
        (
          await send(user, path + "/trang-thai", {
            status,
            message,
            version: index,
          })
        ).status(),
      ).toBe(204);
    }
    expect(
      (
        await send(officer, path + "/trang-thai", {
          status: "ANSWERED",
          message: "Phiên bản cũ",
          version: 2,
        })
      ).status(),
    ).toBe(409);
    const view = await (await family.get(detail)).json();
    expect(view.version).toBe(7);
    expect(view.story).toBeUndefined();
    expect(JSON.stringify(view)).not.toContain("Bổ sung riêng của nhân chứng");
    expect((await send(officer, grant, { state: "REVOKED" })).status()).toBe(
      204,
    );
    expect((await family.get(detail)).status()).toBe(404);
    expect((await family.get(filePath)).status()).toBe(404);
  } finally {
    await Promise.all(
      [reporter, officer, family, other].map((c) => c.dispose()),
    );
  }
});

test("Điện thoại · đăng nhập, gửi tin, mở lại hồ sơ và đăng xuất", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toContainText(
    "Góp một manh mối",
  );
  await page.getByRole("button", { name: "Đăng nhập" }).click();
  await page.getByLabel("Tên tài khoản").fill("nguoidan");
  await page.getByLabel("Mật khẩu").fill(process.env.REPORTER_PASSWORD!);
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Đăng nhập" })
    .click();
  await page.getByRole("link", { name: "Gửi thông tin" }).click();
  await page.getByLabel("Tiêu đề").fill("Nhật ký minh họa");
  await page.getByLabel("Địa danh").fill("Địa danh mẫu");
  await page.getByLabel("Nguồn thông tin").fill("Nhật ký mô phỏng");
  await page
    .getByLabel("Nội dung lời kể")
    .fill("Nội dung minh họa cho buổi trình diễn.");
  await page.getByRole("button", { name: "Gửi hồ sơ" }).click();
  await expect(
    page.getByRole("heading", { name: "Nhật ký minh họa" }),
  ).toBeVisible();
  await page.reload();
  await expect(
    page.getByRole("heading", { name: "Dòng thời gian" }),
  ).toBeVisible();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBeTruthy();
  await page.getByRole("button", { name: "Đăng xuất" }).click();
  await expect(page.getByRole("button", { name: "Đăng nhập" })).toBeVisible();
});

test("Trang chủ · kênh chính thức, menu và hướng dẫn trên nhiều màn hình", async ({
  page,
}) => {
  await page.goto("/");
  await expect(page.locator(".hero")).toBeVisible();
  const photo = page.locator(".photograph img");
  for (const src of ["/phu-lo.jpg", "/truong-son.jpg", "/rung-sac.jpg"]) {
    await expect(photo).toHaveAttribute("src", src);
    await expect
      .poll(() => photo.evaluate((el: HTMLImageElement) => el.naturalWidth))
      .toBeGreaterThan(600);
    await page.getByRole("button", { name: "Ảnh sau" }).click();
  }
  await expect(photo).toHaveAttribute("src", "/phu-lo.jpg");
  for (const width of [320, 375, 430, 701, 768, 820, 1024, 1280, 1440, 1920]) {
    await page.setViewportSize({ width, height: 880 });
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
      String(width),
    ).toBeLessThanOrEqual(width);
  }
  await page.setViewportSize({ width: 375, height: 810 });
  await page.getByLabel("Mở menu").click();
  await page.getByRole("link", { name: "Thông báo", exact: true }).click();
  await expect(page.locator("#thong-bao")).toContainText(
    "Có hiệu lực từ 01/01/2027",
  );
  await expect(page.locator(".hero a").first()).toHaveAttribute(
    "href",
    "tel:18008022",
  );
  await expect(page.locator(".news-row")).toHaveCount(5);
  await page.locator("#huong-dan summary").first().click();
  await expect(page.locator("details[open] p")).toContainText("BCD QUOCGIA");
});

test("Phối hợp · căn cứ ADN, duyệt chéo, tình nguyện, quyền ảnh và AI", async ({
  playwright,
  baseURL,
}) => {
  test.setTimeout(160000);
  const reporter = await login(
    playwright,
    baseURL!,
    "nguoidan",
    "REPORTER_PASSWORD",
  );
  const officer = await login(
    playwright,
    baseURL!,
    "canbo",
    "OFFICER_PASSWORD",
  );
  const reviewer = await login(
    playwright,
    baseURL!,
    "nguoiduyet",
    "REVIEWER_PASSWORD",
  );
  const family = await login(
    playwright,
    baseURL!,
    "thannhan",
    "FAMILY_PASSWORD",
  );
  const other = await login(
    playwright,
    baseURL!,
    "giadinh2",
    "SECOND_FAMILY_PASSWORD",
  );
  const volunteer = await login(
    playwright,
    baseURL!,
    "tinhnguyen",
    "VOLUNTEER_PASSWORD",
  );
  const artist = await login(
    playwright,
    baseURL!,
    "phucdung",
    "RESTORER_PASSWORD",
  );
  try {
    const create = await reporter.post("/api/ho-so", {
      headers: { ...(await token(reporter)), "Idempotency-Key": randomUUID() },
      data: {
        title: "Thư từ chiến trường · mô phỏng",
        source: "Sổ tay",
        story: "Nội dung dành riêng cán bộ",
        location: "Địa danh mô phỏng",
      },
    });
    expect(create.status()).toBe(201);
    const { id, code } = await create.json();
    const path = "/api/ho-so/" + id,
      base = path + "/luot-adn";
    for (const [user, name] of [
      [family, "thannhan"],
      [other, "giadinh2"],
    ] as const) {
      expect(
        (
          await send(user, "/api/theo-doi", { code, reason: "Thử phân quyền" })
        ).status(),
      ).toBe(202);
      expect(
        (
          await send(officer, "/api/theo-doi/" + id + "/" + name, {
            state: "GRANTED",
          })
        ).status(),
      ).toBe(204);
    }
    const draft = { destination: "Đơn vị minh họa", recipient: "thannhan" };
    expect((await send(officer, base, draft)).status()).toBe(409);
    for (const [version, status] of ["RECEIVED", "REVIEW"].entries())
      expect(
        (
          await send(officer, path + "/trang-thai", {
            version,
            status,
            message: "Đã kiểm tra",
          })
        ).status(),
      ).toBe(204);
    const referral = await send(officer, base, draft);
    expect(referral.status()).toBe(201);
    const events = base + "/" + (await referral.json()).id + "/su-kien";
    let version = 0;
    async function act(
      action: string,
      expected = 204,
      c = officer,
      reference = action,
    ) {
      const r = await send(c, events, {
        action,
        version,
        reference,
        issuer: "Sở Nội vụ mô phỏng",
        issuedOn: "2025-12-01",
        note:
          action === "DECISION"
            ? "Văn bản đã duyệt"
            : "Ghi chú nội bộ " + action,
      });
      expect(r.status(), action).toBe(expected);
      if (expected === 204) version++;
    }
    await act("SEND");
    await act("MATCH", 409);
    await act("ACCEPT");
    await act("NEED_INFO");
    await act("RESUME");
    await act("REMAINS");
    await act("MATCH", 409);
    await act("RELATIVE");
    await act("CONCLUSION", 409);
    await act("INCONCLUSIVE");
    await act("RESUME");
    await act("MATCH");
    await act("CONCLUSION");
    await act("VERIFY", 409);
    await act("GRAVE_FORWARD");
    await act("DECISION", 409);
    await act("VERIFY");
    await act("DECISION");
    await act("APPROVE", 403);
    await act("NOTIFY", 409);
    await act("APPROVE", 204, reviewer);
    await act("NOTIFY", 409);
    await act("NOTICE");
    expect(await (await family.get(events)).text()).not.toContain(
      "Văn bản đã duyệt",
    );
    await act("NOTIFY");
    expect((await other.get(events)).status()).toBe(403);
    expect(await (await other.get(base)).json()).toEqual([]);
    const timeline = await (await family.get(events)).text();
    expect(timeline).toContain("Văn bản đã duyệt");
    expect(timeline).not.toContain("Ghi chú nội bộ");
    await act("ACK", 403, other);
    await act("ACK", 204, family);
    await act("CORRECT", 409, officer, "DECISION");
    await act("CORRECT");
    await act("REVISE", 204, reviewer);
    await act("CORRECT", 204, officer, "Bản 3");
    await act("APPROVE", 204, reviewer);
    await act("NOTICE");
    expect(
      (
        await send(officer, "/api/theo-doi/" + id + "/thannhan", {
          state: "REVOKED",
        })
      ).status(),
    ).toBe(204);
    await act("NOTIFY", 403);
    expect((await family.get(events)).status()).toBe(404);
    expect((await reporter.get(base)).status()).toBe(403);
    expect((await volunteer.get(path + "/tien-do")).status()).toBe(404);
    expect((await family.get(path + "/ai")).status()).toBe(403);
    expect(
      (
        await send(officer, path + "/ai", {
          kind: "RANK",
          excerpt: "mẫu",
          permitted: false,
        })
      ).status(),
    ).toBe(403);
    expect(
      (
        await send(officer, path + "/ai", {
          kind: "OCR",
          file: randomUUID(),
          permitted: true,
        })
      ).status(),
    ).toBe(400);
    const root = "/api/cong-viec";
    const job = async (
      kind: string,
      assignee: string,
      creator: APIRequestContext,
    ) => {
      const r = await send(creator, root, {
        kind,
        assignee,
        caseId: kind === "PHOTO" ? null : id,
        title: "Kiểm thử " + kind,
        instructions: "Tư liệu mô phỏng",
      });
      expect(r.status()).toBe(201);
      return root + "/" + (await r.json()).id;
    };
    const image = {
      name: "mau.png",
      mimeType: "image/png",
      buffer: Buffer.from(
        "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+yP/wAAAAASUVORK5CYII=",
        "base64",
      ),
    };
    async function change(
      u: APIRequestContext,
      url: string,
      action: string,
      version: number,
      extra: Record<string, any> = {},
      expected = 204,
    ) {
      const r = await u.post(url + "/actions", {
        headers: await token(u),
        multipart: {
          action,
          version: String(version),
          note: "Mô phỏng",
          ...extra,
        },
      });
      expect(r.status(), action).toBe(expected);
    }
    const task = await job("VOLUNTEER", "tinhnguyen", officer);
    expect((await artist.get(task)).status()).toBe(404);
    expect((await (await volunteer.get(task)).json()).case_id).toBeUndefined();
    await change(volunteer, task, "ACCEPT", 0);
    await change(volunteer, task, "SUBMIT", 1);
    await change(officer, task, "APPROVE", 2);
    const photo = await job("PHOTO", "phucdung", family);
    expect((await artist.get(photo)).status()).toBe(404);
    await change(family, photo, "SEND", 0, { file: image }, 403);
    await change(family, photo, "SEND", 0, { file: image, consent: "true" });
    expect((await (await artist.get(photo)).json()).files).toEqual([]);
    await change(artist, photo, "ACCEPT", 1);
    await change(artist, photo, "SUBMIT", 2, { file: image });
    const files = (await (await family.get(photo)).json()).files;
    const preview = photo + "/tep/" + files[1].id;
    expect((await other.get(preview)).status()).toBe(404);
    expect((await officer.get(preview)).status()).toBe(404);
    await change(family, photo, "REVISE", 3);
    await change(artist, photo, "SUBMIT", 4, { file: image });
    await change(family, photo, "APPROVE", 5, { selected: files[0].id }, 400);
    await change(family, photo, "APPROVE", 5, { selected: files[1].id });
    await change(family, photo, "RECEIVE", 6);
    expect((await (await family.get(photo)).json()).approved_file).toBe(
      files[1].id,
    );
    expect((await family.get(preview)).status()).toBe(200);
    expect((await artist.get(preview)).status()).toBe(404);
  } finally {
    await Promise.all(
      [reporter, officer, reviewer, family, other, volunteer, artist].map((c) =>
        c.dispose(),
      ),
    );
  }
});

if (process.env.TEST_AI === "1")
  test("AI cục bộ · gợi ý E5, đọc chữ trên ảnh và xác nhận bản nháp", async ({
    playwright,
    baseURL,
    page,
  }) => {
    test.setTimeout(480000);
    const reporter = await login(
      playwright,
      baseURL!,
      "nguoidan",
      "REPORTER_PASSWORD",
    );
    const officer = await login(
      playwright,
      baseURL!,
      "canbo",
      "OFFICER_PASSWORD",
    );
    try {
      const ids: string[] = [];
      // Preserve earlier runs in the demo database without reusing identical excerpts.
      const notebook = randomUUID().slice(0, 12);
      for (const title of [
        `Nhật ký ${notebook} · Cây cầu cũ cạnh bến sông`,
        `Sổ tay ${notebook} · Bến sông gần cây cầu cũ`,
      ]) {
        const r = await reporter.post("/api/ho-so", {
          headers: {
            ...(await token(reporter)),
            "Idempotency-Key": randomUUID(),
          },
          data: {
            title,
            location: "Xã A",
            source: "Dữ liệu mô phỏng",
            story: title,
          },
        });
        expect(r.status()).toBe(201);
        const id = (await r.json()).id;
        ids.push(id);
        expect(
          (
            await send(officer, "/api/ho-so/" + id + "/ai", {
              kind: "RANK",
              excerpt: title,
              permitted: true,
            })
          ).status(),
        ).toBe(202);
      }
      const base = "/api/ho-so/" + ids[1];
      await page.setContent(
        '<div style="display:inline-block;padding:32px;font:48px Arial">VE NHA 2026</div>',
      );
      const image = await page.locator("div").screenshot();
      const file = await reporter.post(base + "/tep", {
        headers: await token(reporter),
        multipart: {
          file: { name: "mau.png", mimeType: "image/png", buffer: image },
        },
      });
      expect(file.status()).toBe(201);
      expect(
        (
          await send(officer, base + "/ai", {
            kind: "OCR",
            file: (await file.json()).id,
            permitted: true,
          })
        ).status(),
      ).toBe(202);
      const jobs = async () => await (await officer.get(base + "/ai")).json();
      await expect
        .poll(
          async () =>
            (await jobs()).filter((j: any) =>
              ["QUEUED", "RUNNING"].includes(j.state),
            ).length,
          { intervals: [3000, 5000], timeout: 420000 },
        )
        .toBe(0);
      const results = await jobs();
      expect(results).toHaveLength(2);
      for (const job of results) {
        expect(job.state, job.kind).toBe("DRAFT");
        const result = JSON.parse(job.result_json);
        if (job.kind === "OCR") expect(result.text).toContain("2026");
        else {
          expect(result.items.map((i: any) => i.id)).toContain(ids[0]);
          expect(result.items.map((i: any) => i.id)).not.toContain(ids[1]);
        }
        expect(
          (
            await send(officer, base + "/ai/" + job.id + "/duyet", {
              note: "Đã kiểm tra trên dữ liệu mô phỏng",
            })
          ).status(),
        ).toBe(204);
      }
      expect(
        (await (await reporter.get(base + "/tien-do")).json()).status,
      ).toBe("SUBMITTED");
    } finally {
      await reporter.dispose();
      await officer.dispose();
    }
  });
