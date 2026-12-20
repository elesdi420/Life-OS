import { test, expect } from "@playwright/test";

test.describe("LifeOS Command v4.3 — Commercial SaaS & Core MVP E2E Flows", () => {
  test("Landing Page -> Persona Onboarding -> Language Switch -> Tasks/Kanban/Matrix/Focus/Finance/Projects/Pricing -> Theme & Mobile", async ({
    page,
  }) => {
    // 0. Public SaaS Landing Page & Pricing Preview
    await page.goto("/");
    await expect(page.getByText("LifeOS Command")).toBeVisible();
    await page.getByRole("link", { name: "Start Free on This Browser" }).click();

    // 1. First launch Persona Onboarding -> Choose Solo Founder + Demo Workspace (AC-033)
    await expect(
      page.getByText(/Chào mừng đến với LifeOS Command/),
    ).toBeVisible();
    await page.getByRole("button", { name: /Solo Founder/ }).click();
    await page.getByRole("button", { name: "Dùng thử với dữ liệu DEMO" }).click();
    await expect(
      page.getByRole("dialog", { name: /Chào mừng đến với LifeOS Command/ }),
    ).toBeHidden();

    await expect(
      page.getByRole("heading", { name: /Trung tâm Điều hành/ }),
    ).toBeVisible();
    await expect(page.getByText("DEMO", { exact: true }).first()).toBeVisible();

    // Streamlined sidebar hides Optional Life Modules & Integrations for SOLO_FOUNDER
    await expect(page.getByRole("navigation").getByRole("link", { name: "Sức khỏe" })).toHaveCount(0);
    await expect(page.getByRole("navigation").getByRole("link", { name: "Tích hợp" })).toHaveCount(0);

    // 1b. Live Language Switcher (VI -> EN -> VI)
    await page.getByRole("button", { name: "Switch Language VI / EN" }).click();
    await expect(page.getByRole("heading", { name: "Command Center" })).toBeVisible();
    await page.getByRole("button", { name: "Switch Language VI / EN" }).click();
    await expect(
      page.getByRole("heading", { name: /Trung tâm Điều hành/ }),
    ).toBeVisible();

    // 2. Create a real task, verify reload persistence & Jira Issue Drawer (AC-001, AC-002, AC-004)
    await page.goto("/tasks");
    await expect(page.getByText("Rà soát thu nhập tháng")).toBeVisible();
    await page.getByRole("button", { name: "Tạo công việc mới" }).first().click();
    await page.getByLabel("Tiêu đề công việc *").fill("Kiểm thử E2E lưu bền vững");
    await page.getByRole("button", { name: "Tạo công việc", exact: true }).click();
    await expect(page.getByText("Kiểm thử E2E lưu bền vững")).toBeVisible();

    await page.reload();
    await expect(page.getByText("Kiểm thử E2E lưu bền vững")).toBeVisible();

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

    // 6. Finance Tracker (+ Recurring Subscriptions tab) & Data Export (AC-010..AC-015, AC-023)
    await page.goto("/finance");
    await expect(page.getByText("22.000.000 ₫").first()).toBeVisible();
    await page.getByRole("button", { name: /Đăng ký định kỳ/ }).click();
    await expect(page.getByText(/Canva Pro/)).toBeVisible();

    await page.goto("/data");
    await page.getByRole("button", { name: /Xuất sao lưu đầy đủ/ }).click();
    await expect(page.getByLabel("Nội dung JSON đã xuất")).toContainText(
      '"schema_version": "4.0.0"',
    );

    // 7. Dynamic Projects Hub, Legacy /goldcar12 Redirect & Pricing Page
    await page.goto("/goldcar12");
    await expect(page).toHaveURL(/\/projects/);
    await expect(page.getByRole("heading", { name: /Projects Hub/ })).toBeVisible();

    await page.getByRole("button", { name: "Tạo dự án mới" }).click();
    await page.getByLabel("Mã viết tắt *").fill("MVPX");
    await page.getByLabel("Tên dự án *").fill("Commercial Launch");
    await page.getByRole("button", { name: "Tạo dự án", exact: true }).click();
    await expect(page.getByText("Commercial Launch")).toBeVisible();

    await page.goto("/pricing");
    await expect(page.getByRole("heading", { name: "Free Local-First" })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Pro Cloud & AI Ops" })).toBeVisible();
    await expect(page.getByText(/Polar\.sh \/ Paddle/).first()).toBeVisible();

    // 7b. Legacy /integrations redirects into /settings#integrations & Optional Life Modules toggle works
    await page.goto("/integrations");
    await expect(page).toHaveURL(/\/settings/);
    await expect(page.getByText(/Polar\.sh \/ Paddle/).first()).toBeVisible();
    await page.getByLabel(/Hiển thị các Phân hệ Đời sống mở rộng/).check();
    await page.getByRole("button", { name: /Lưu tất cả cài đặt/ }).click();
    await expect(page.getByRole("navigation").getByRole("link", { name: "Sức khỏe" })).toBeVisible();

    // 8. Theme toggle dark/light (AC-029) & Mobile responsive (AC-028)
    await page.goto("/dashboard");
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

    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/dashboard");
    await expect(
      page.getByRole("button", { name: "Mở menu điều hướng" }),
    ).toBeVisible();
  });
});
