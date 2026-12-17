import { test, expect } from "@playwright/test";

test.describe("Personal OS v4.0 — Core MVP E2E Flows", () => {
  test("Onboarding Demo Workspace, Task Persistence, DONE Blocking, Matrix Move, Daily Focus Cap, Finance, Sync Export, Theme & Mobile", async ({
    page,
  }) => {
    // 1. First launch onboarding -> Choose Demo Workspace (AC-033)
    await page.goto("/dashboard");
    await expect(
      page.getByText("Chào mừng đến với Personal OS v4.0"),
    ).toBeVisible();
    await page.getByRole("button", { name: "Dùng thử với dữ liệu DEMO" }).click();
    await expect(
      page.getByRole("dialog", { name: "Chào mừng đến với Personal OS v4.0" }),
    ).toBeHidden();

    await expect(
      page.getByRole("heading", { name: /Trung tâm Điều hành/ }),
    ).toBeVisible();
    await expect(page.getByText("DEMO", { exact: true }).first()).toBeVisible();

    // 2. Create a real task, verify reload persistence & filter (AC-001, AC-002, AC-004)
    await page.goto("/tasks");
    await expect(page.getByText("Rà soát thu nhập tháng")).toBeVisible();
    await page.getByRole("button", { name: "Tạo công việc mới" }).first().click();
    await page.getByLabel("Tiêu đề công việc *").fill("Kiểm thử E2E lưu bền vững");
    await page.getByRole("button", { name: "Tạo công việc", exact: true }).click();
    await expect(page.getByText("Kiểm thử E2E lưu bền vững")).toBeVisible();

    await page.reload();
    await expect(page.getByText("Kiểm thử E2E lưu bền vững")).toBeVisible();

    // 2b. Jira Issue Slide-Over Drawer + Quick Filter + Inline Create
    await page.getByRole("button", { name: "Kiểm thử E2E lưu bền vững" }).click();
    await expect(page.getByText("Chi tiết thuộc tính (Details)")).toBeVisible();
    await page.getByRole("button", { name: "Đóng bảng chi tiết" }).click();

    // 3. Kanban Board Swimlanes + DONE blocking when missing evidence (AC-005)
    await page.goto("/kanban");
    await expect(page.getByRole("heading", { name: "Bảng Kanban" })).toBeVisible();
    await page.getByRole("button", { name: "Theo Phân hệ" }).click();
    await page.getByRole("button", { name: "Phẳng" }).click();
    const kanbanSelect = page
      .locator("select[aria-label^='Chuyển cột trạng thái cho']")
      .first();
    await kanbanSelect.selectOption("DONE");
    await expect(page.getByText(/Bị chặn chuyển sang DONE/)).toBeVisible();

    // 4. Move task quadrant in Eisenhower Matrix via keyboard select & verify persistence (AC-007, AC-009)
    await page.goto("/matrix");
    await expect(page.getByRole("heading", { name: "Ma trận Eisenhower" })).toBeVisible();
    const matrixSelect = page
      .locator("select[aria-label^='Chuyển góc phần tư cho']")
      .first();
    await matrixSelect.selectOption("Q4");
    await page.reload();
    await expect(page.locator("section[data-quadrant='Q4']")).toBeVisible();

    // 5. Daily Focus enforces max 3 tasks (AC-016)
    await page.goto("/focus");
    await expect(page.getByText(/\/ 3 trọng tâm/)).toBeVisible();
    const addSuggestionBtn = page
      .getByRole("button", { name: "Chọn gợi ý này" })
      .first();
    if (await addSuggestionBtn.isEnabled()) {
      await addSuggestionBtn.click();
    }
    await expect(page.getByText("3 / 3 trọng tâm")).toBeVisible();
    await expect(page.getByText(/Đã đạt giới hạn tối đa/)).toBeVisible();

    // 6. Finance Tracker & Data Export (AC-010..AC-015, AC-023)
    await page.goto("/finance");
    await expect(page.getByText(/Finance OS/)).toBeVisible();
    await expect(page.getByText("22.000.000 ₫").first()).toBeVisible();

    await page.goto("/data");
    await page.getByRole("button", { name: /Xuất sao lưu đầy đủ/ }).click();
    await expect(page.getByLabel("Nội dung JSON đã xuất")).toContainText(
      '"schema_version": "4.0.0"',
    );

    // 7. Phase 3 Local Modules: Calendar, Knowledge Base, Career & Health OS
    await page.goto("/calendar");
    await expect(page.getByRole("heading", { name: /Lịch điều hành/ })).toBeVisible();

    await page.goto("/knowledge");
    await expect(page.getByText(/Khung kiến thức Zero Trust/)).toBeVisible();

    await page.goto("/health");
    await expect(page.getByRole("heading", { name: /Sức khỏe — Health OS/ })).toBeVisible();
    await expect(page.getByText(/Upper Body/)).toBeVisible();

    await page.goto("/goldcar12");
    await expect(page.getByRole("heading", { name: /Goldcar12/ })).toBeVisible();

    // 8. Theme toggle dark/light (AC-029)
    const themeBtn = page.getByTitle("Chuyển giao diện Sáng / Tối");
    await themeBtn.click();
    const hasDark = await page.evaluate(() =>
      document.documentElement.classList.contains("dark"),
    );
    await themeBtn.click();
    const hasDarkAfter = await page.evaluate(() =>
      document.documentElement.classList.contains("dark"),
    );
    expect(hasDark).not.toBe(hasDarkAfter);

    // 8. Responsive mobile viewport check (AC-028)
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/dashboard");
    await expect(
      page.getByRole("button", { name: "Mở menu điều hướng" }),
    ).toBeVisible();
  });
});
