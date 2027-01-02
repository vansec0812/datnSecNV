import { test, expect } from "@playwright/test";
import { submitLogin } from "./help";

test("Bàn cán bộ · lọc hồ sơ, trạm đo và kiện bàn giao", async ({ page }) => {
  test.setTimeout(180000);
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("/");
  await page.getByRole("button", { name: "Đăng nhập" }).click();
  await page.getByLabel("Tên tài khoản").fill("canbo");
  await page.getByLabel("Mật khẩu").fill(process.env.OFFICER_PASSWORD!);
  await submitLogin(page);
  await expect(
    page.getByRole("heading", { name: "Bàn tiếp nhận" }),
  ).toBeVisible({ timeout: 15000 });
  async function check(name: string) {
    for (const width of [1280, 912, 768, 390, 320]) {
      await page.setViewportSize({ width, height: 860 });
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth),
        name + " " + width,
      ).toBeLessThanOrEqual(width);
      if (process.env.VN_SHOTS && [1280, 390].includes(width))
        await page.screenshot({
          path: process.env.TEMP + "/vn-" + name + width + ".jpg",
          quality: 84,
        });
    }
  }
  await page.locator(".docket").first().waitFor();
  await check("queue");
  await page.getByLabel("Dạng bảng theo trạng thái").click();
  await expect(page.locator(".board")).toBeVisible();
  await check("board");
  await page.getByLabel("Dạng danh sách").click();
  await page.locator(".docket").first().click();
  await expect(page.getByText("AI hỗ trợ rà soát")).toBeVisible();
  await check("detail");
  await page.getByRole("link", { name: "Kho và vận chuyển" }).click();
  await page.getByRole("button", { name: /lab-01/ }).click();
  await expect(page.getByText("Dữ liệu giả lập")).toBeVisible();
  await page.getByRole("button", { name: "Phát 3 số đo nóng" }).click();
  await expect(page.getByRole("status")).toContainText("Nhiệt độ ngoài ngưỡng");
  await check("lab");
  await page.getByRole("button", { name: "Gửi số đo bình thường" }).click();
  await expect(page.getByRole("status")).toContainText(
    "Không có cảnh báo đang mở",
  );
  await page.getByRole("button", { name: /tu-01/ }).click();
  await expect(page.getByText("Sổ ra vào kho")).toBeVisible();
  await check("tu");
  await page.getByRole("button", { name: /archive-01/ }).click();
  await expect(page.getByText("Thiết bị thật", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Kiện bàn giao" }).click();
  await expect(
    page.getByRole("heading", { name: "Kiện bàn giao" }),
  ).toBeVisible();
  await check("kien");
  await page.getByRole("link", { name: "Tin và hướng dẫn" }).click();
  await check("notices");
  await page.getByRole("link", { name: "Công việc hỗ trợ" }).click();
  await page.locator("summary").first().click();
  await check("work");
  await page.getByRole("link", { name: "Trợ lý tra cứu" }).click();
  await expect(
    page.getByRole("heading", { name: "Trợ lý tra cứu" }),
  ).toBeVisible();
  const past = page.locator(".job-link");
  if (await past.count()) await past.first().click();
  await check("assistant");
  await page.getByRole("link", { name: "Đổi mật khẩu" }).click();
  await check("account");
  expect(errors).toEqual([]);
});
