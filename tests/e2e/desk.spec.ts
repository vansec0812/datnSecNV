import { test, expect } from "@playwright/test";

test("Bàn cán bộ · lọc hồ sơ, kiểm tra độ ẩm và mất tín hiệu", async ({
  page,
}) => {
  test.setTimeout(120000);
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("/");
  await page.getByRole("button", { name: "Đăng nhập" }).click();
  await page.getByLabel("Tên tài khoản").fill("canbo");
  await page.getByLabel("Mật khẩu").fill(process.env.OFFICER_PASSWORD!);
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Đăng nhập" })
    .click();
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
  await page.getByRole("link", { name: "Bảo quản tư liệu" }).click();
  await expect(page.getByRole("status")).toContainText("Chưa có cảnh báo");
  await page.getByRole("button", { name: "Độ ẩm tăng" }).click();
  await expect(page.getByRole("status")).toContainText("vượt ngưỡng");
  await check("iot");
  await page.getByText("Ghi nhận cảnh báo").click();
  await expect(page.getByRole("status")).toContainText("Đã ghi nhận");
  await page.getByRole("slider").focus();
  await page.keyboard.press("End");
  await expect(page.getByRole("status")).toContainText("Chưa có cảnh báo");
  await page.getByRole("button", { name: "Mất tín hiệu" }).click();
  await expect(page.getByRole("status")).toContainText("Thiếu 3 lần đo");
  await page.getByRole("button", { name: "Trạm thử", exact: true }).click();
  await expect(
    page.getByText("Dữ liệu giả lập từ máy tính", { exact: false }),
  ).toBeVisible();
  await check("lab");
  await page.getByRole("button", { name: "Thiết bị", exact: true }).click();
  await expect(
    page.getByText("Trạm cảm biến tại phòng lưu trữ", { exact: false }),
  ).toBeVisible();
  await page.getByRole("link", { name: "Tin và hướng dẫn" }).click();
  await check("notices");
  await page.getByRole("link", { name: "Công việc hỗ trợ" }).click();
  await page.locator("summary").first().click();
  await check("work");
  expect(errors).toEqual([]);
});
