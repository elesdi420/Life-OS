import { test, expect } from "@playwright/test";

test.describe("LifeOS Command v4.3 — Commercial SaaS & Core MVP E2E Flows", () => {
  test("Landing Page -> Persona Onboarding -> Language Switch -> Tasks/Kanban/Matrix/Focus/Finance/Projects/Pricing -> Theme & Mobile", async ({
    page,
  }) => {
    // 0. Public Founder Landing Page & Legal Pages (/privacy, /terms — BL-006)
    await page.goto("/");
    await expect(page.getByText("LifeOS Command").first()).toBeVisible();
    await expect(
      page.getByRole("heading", { name: /Ship Projects, Track Multi-Currency Cash Flow/ }),
    ).toBeVisible();

    await page.getByRole("link", { name: "Privacy Policy" }).click();
    await expect(page).toHaveURL(/\/privacy/);
    await expect(page.getByRole("heading", { name: "Privacy Policy" })).toBeVisible();

    await page.getByRole("link", { name: "Terms of Service" }).click();
    await expect(page).toHaveURL(/\/terms/);
    await expect(page.getByRole("heading", { name: "Terms of Service" })).toBeVisible();

    await page.goto("/");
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

  test("Group B (BL-001, BL-003, BL-004): Full EN i18n, Multi-Currency Finance isolation, and Calendar Sunday week-start", async ({
    page,
  }) => {
    await page.goto("/dashboard");
    await page.getByRole("button", { name: "Dùng thử với dữ liệu DEMO" }).click();
    await expect(
      page.getByRole("dialog", { name: /Chào mừng đến với LifeOS Command/ }),
    ).toBeHidden();
    await expect(
      page.getByRole("heading", { name: /Trung tâm Điều hành/ }),
    ).toBeVisible();

    // Switch to English (BL-001) and wait for IndexedDB update to settle before navigating
    await page.getByRole("button", { name: "Switch Language VI / EN" }).click();
    await expect(page.getByRole("heading", { name: "Command Center", exact: true })).toBeVisible();
    await expect(page.getByRole("button", { name: "Switch Language VI / EN" })).toContainText("EN");

    const enChecks: Array<[string, RegExp]> = [
      ["/tasks", /^Master Task Registry$/],
      ["/kanban", /^Kanban Board$/],
      ["/matrix", /^Eisenhower Matrix$/],
      ["/focus", /^Daily Focus$/],
      ["/inbox", /^Universal Inbox$/],
      ["/finance", /^Finance Tracker$/],
      ["/reviews", /^Weekly Review$/],
      ["/approvals", /^Approval Center$/],
      ["/data", /Data Sync & Backup/],
      ["/settings", /^Settings$/],
    ];
    for (const [route, heading] of enChecks) {
      await page.goto(route);
      await expect(page.getByRole("heading", { name: heading })).toBeVisible();
    }

    // BL-004: Set Week Starts On -> Sunday in Settings and verify Calendar headers start with "Sun"
    await page.goto("/settings");
    await page.getByLabel("Week Starts On").selectOption("0");
    await page.getByRole("button", { name: "Save All Settings" }).click();
    await expect(page.getByText("Saved personal & system settings.")).toBeVisible();
    await page.goto("/calendar");
    await expect(page.getByRole("heading", { name: "Operations Calendar" })).toBeVisible();
    const firstHeaderEn = page.locator("div.grid.grid-cols-7 > div").first();
    await expect(firstHeaderEn).toHaveText("Sun");

    // BL-003: Add a USD account alongside existing VND accounts -> verify mixed-currency banner & isolated USD balance
    await page.goto("/finance");
    await page.getByRole("button", { name: "Add Account" }).click();
    await page.getByLabel("Account Name *").fill("Mercury USD");
    await page.getByLabel("Currency").selectOption("USD");
    await page.getByLabel(/Opening Balance/).fill("500.00");
    await page.getByRole("button", { name: "Save Account" }).click();
    await expect(page.getByText("Local account created.")).toBeVisible();

    await expect(page.getByText(/Multi-Currency Workspace/)).toBeVisible();
    await page.getByRole("button", { name: /USD \(1\): \$500\.00/ }).click();
    await expect(page.getByText("$500.00").first()).toBeVisible();
  });

  test("Group P1 (BL-007 + BL-009): Smart CSV Statement Importer & Smart AI Bridge (Prompt + Output Importer)", async ({
    page,
  }) => {
    await page.goto("/dashboard");
    await page.getByRole("button", { name: "Dùng thử với dữ liệu DEMO" }).click();
    await expect(
      page.getByRole("dialog", { name: /Chào mừng đến với LifeOS Command/ }),
    ).toBeHidden();

    // 1. BL-007: Smart CSV Statement Importer in /finance + duplicate re-import prevention
    await page.goto("/finance");
    await page.getByRole("button", { name: "Nhập CSV sao kê" }).click();
    await expect(
      page.getByRole("heading", { name: /Nhập sao kê CSV thông minh/ }),
    ).toBeVisible();

    await page.getByRole("button", { name: "Nạp CSV mẫu" }).click();
    await expect(page.getByText("3 / 3 Sẵn sàng nhập")).toBeVisible();
    await page.getByRole("button", { name: "Nhập 3 giao dịch vào sổ" }).click();
    await expect(page.getByText(/Đã nhập thành công \+3 giao dịch/)).toBeVisible();
    await expect(page.getByText("Thanh toan khach hang SaaS thang 12")).toBeVisible();

    // Re-open CSV importer with identical sample -> all 3 rows detected as duplicates!
    await page.getByRole("button", { name: "Nhập CSV sao kê" }).click();
    await page.getByRole("button", { name: "Nạp CSV mẫu" }).click();
    await expect(page.getByText("0 / 0 Sẵn sàng nhập")).toBeVisible();
    await expect(page.getByText("3 Trùng lặp (Bỏ qua)")).toBeVisible();
    await page.getByRole("dialog").getByRole("button", { name: "Hủy", exact: true }).click();

    // 2. BL-009: One-Click Context Briefing Prompt & Smart AI Output Importer in /agents
    await page.goto("/agents");
    await expect(page.getByRole("heading", { name: /Vận hành AI/ })).toBeVisible();
    await expect(page.locator("#ai-prompt-preview")).toContainText("LifeOS Command — Context Briefing");
    await expect(page.locator("#ai-prompt-preview")).toContainText("```json");

    await page.getByRole("button", { name: /2\. Dán & Duyệt Output từ AI/ }).click();
    await page.getByRole("button", { name: "Thử với phản hồi AI mẫu" }).click();
    await expect(page.getByText("3 / 3 đã chọn")).toBeVisible();
    await page.getByRole("button", { name: /Duyệt & Áp dụng 3 mục đã chọn/ }).click();
    await expect(page.getByText(/\+1 Task, \+1 Inbox, \+1 Approval/)).toBeVisible();

    // Verify staged Approval & Inbox items persisted
    await page.goto("/approvals");
    await expect(page.getByText("Kích hoạt webhook thanh toán Polar.sh trên môi trường thật")).toBeVisible();

    // 3. BL-009 in /inbox: Paste Markdown checklist from external AI & approve into Task
    await page.goto("/inbox");
    await expect(page.getByText("Phác thảo bài giới thiệu sản phẩm trên cộng đồng Founder")).toBeVisible();
    await page.getByRole("button", { name: "Dán Output từ AI" }).click();
    await page.locator("#ai-raw-output").fill("- [ ] [P0] [Q1] [PROJECTS] Kiểm tra cấu hình DNS Production (2026-12-28)");
    await page.getByRole("button", { name: "Phân tích đề xuất" }).click();
    await expect(page.getByText("MARKDOWN", { exact: true })).toBeVisible();
    await page.getByRole("button", { name: /Duyệt & Áp dụng 1 mục đã chọn/ }).click();
    await expect(page.getByText(/\+1 Task, \+0 Inbox, \+0 Approval/)).toBeVisible();

    await page.goto("/tasks");
    await expect(page.getByText("Kiểm tra cấu hình DNS Production")).toBeVisible();
  });

  test("Operate Productivity UX (v4.5): Keyboard Spotlight, G-Chords, Sidebar Rail, Quick Capture, Undo Toast, Collapsible Banners & Mobile Dock", async ({
    page,
  }) => {
    await page.goto("/dashboard");
    await page.getByRole("button", { name: "Dùng thử với dữ liệu DEMO" }).click();
    await expect(
      page.getByRole("dialog", { name: /Chào mừng đến với LifeOS Command/ }),
    ).toBeHidden();

    // 1. Dashboard Inline Quick Capture directly into Task Registry
    await page.getByRole("button", { name: "Công việc", exact: true }).click();
    const quickInput = page.getByLabel("Thanh ghi nhanh Command Center");
    await quickInput.fill("Kiểm tra năng suất bàn phím v4.5");
    await quickInput.press("Enter");
    await expect(page.getByText(/Đã tạo nhanh/)).toBeVisible();

    // 2. Clickable KPI Card deep-links to /tasks?quick=OVERDUE
    await page.getByRole("link", { name: /Quá hạn/ }).click();
    await expect(page).toHaveURL(/\/tasks\?quick=OVERDUE/);
    await expect(page.getByRole("heading", { name: /Sổ Công việc/ })).toBeVisible();
    await page.getByRole("button", { name: "Bỏ lọc nhanh" }).click();
    const taskTitleBtn = page.getByRole("button", {
      name: "Kiểm tra năng suất bàn phím v4.5",
      exact: true,
    });
    await expect(taskTitleBtn).toBeVisible();

    // 3. Tasks Table Density Toggle + Single Archive with 1-click Undo Toast
    await page.getByRole("button", { name: "Chuyển mật độ hiển thị bảng" }).click();
    await expect(page.getByRole("button", { name: "Chuyển mật độ hiển thị bảng" })).toContainText("Gọn");

    const targetRow = page.locator("tr", { hasText: "Kiểm tra năng suất bàn phím v4.5" });
    await targetRow.getByRole("button", { name: /Lưu trữ/ }).click();
    await expect(taskTitleBtn).toHaveCount(0);
    await page.getByRole("button", { name: "Hoàn tác", exact: true }).click();
    await expect(taskTitleBtn).toBeVisible();

    // 4. Global Keyboard Shortcuts: ? cheatsheet, [ sidebar collapse, G + K chord navigation
    await page.locator("body").click({ position: { x: 10, y: 10 } });
    await page.keyboard.press("?");
    await expect(page.getByRole("dialog", { name: /Phím tắt Năng suất/ })).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(page.getByRole("dialog", { name: /Phím tắt Năng suất/ })).toBeHidden();

    await page.keyboard.press("[");
    await expect(page.getByRole("button", { name: "Mở rộng thanh điều hướng" })).toBeVisible();
    await page.keyboard.press("[");
    await expect(page.getByRole("button", { name: "Thu gọn thanh điều hướng" })).toBeVisible();

    await page.keyboard.press("g");
    await page.keyboard.press("k");
    await expect(page).toHaveURL(/\/kanban/);

    // 5. Keyboard-first Spotlight: open with /, type query, ArrowDown + Enter to capture or inspect task
    await page.keyboard.press("/");
    const spotlightDialog = page.getByRole("dialog", { name: /Spotlight/ });
    const spotlightInput = spotlightDialog.getByRole("combobox");
    await expect(spotlightInput).toBeVisible();
    await spotlightInput.fill("Kiểm tra năng suất bàn phím v4.5");
    await expect(spotlightDialog.getByText("Công việc khớp (mở chi tiết ngay)")).toBeVisible();
    await page.keyboard.press("ArrowDown");
    await page.keyboard.press("ArrowDown");
    await page.keyboard.press("Enter");
    await expect(page.getByText("Chi tiết thuộc tính (Details)")).toBeVisible();
    await page.getByRole("button", { name: "Đóng bảng chi tiết" }).click();

    // 6. Collapsible Governance Banner on /finance persists across reload
    await page.goto("/finance");
    await page.getByRole("button", { name: "Thu gọn thông báo" }).click();
    await page.reload();
    await expect(page.getByRole("button", { name: /Ranh giới quản trị sổ tài chính/ })).toHaveAttribute(
      "aria-expanded",
      "false",
    );

    // 7. Mobile Bottom Dock at 390x844
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/dashboard");
    const mobileDock = page.getByRole("navigation", { name: "Thanh điều hướng nhanh di động" });
    await expect(mobileDock).toBeVisible();
    await mobileDock.getByRole("link", { name: "Tài chính" }).click();
    await expect(page).toHaveURL(/\/finance/);
  });

  test("PWA Offline-First (BL-012): Manifest, Icons, Service Worker registration, Install Guide Modal & Offline Navigation", async ({
    page,
    context,
  }) => {
    // 1. Verify manifest.json, icons & sw.js headers
    const manifestRes = await page.request.get("/manifest.json");
    expect(manifestRes.status()).toBe(200);
    const manifest = await manifestRes.json();
    expect(manifest.short_name).toBe("LifeOS");
    expect(manifest.display).toBe("standalone");
    expect(manifest.icons.length).toBeGreaterThanOrEqual(3);

    const icon192 = await page.request.get("/icons/icon-192.png");
    expect(icon192.status()).toBe(200);
    const appleIcon = await page.request.get("/icons/apple-touch-icon.png");
    expect(appleIcon.status()).toBe(200);

    const swRes = await page.request.get("/sw.js");
    expect(swRes.status()).toBe(200);
    expect(swRes.headers()["cache-control"]).toContain("no-cache");

    // 2. Open dashboard, initialize DEMO, wait for Service Worker to become active
    await page.goto("/dashboard");
    await page.getByRole("button", { name: "Dùng thử với dữ liệu DEMO" }).click();
    await expect(
      page.getByRole("dialog", { name: /Chào mừng đến với LifeOS Command/ }),
    ).toBeHidden();

    const swControlled = await page.evaluate(async () => {
      if (!("serviceWorker" in navigator)) return false;
      const reg = await navigator.serviceWorker.ready;
      return Boolean(reg.active);
    });
    expect(swControlled).toBe(true);

    // 3. Open Install Mac / iPhone modal from sidebar footer
    await page.getByRole("button", { name: /Cài App Mac \/ iPhone/ }).click();
    await expect(page.getByRole("dialog", { name: /Cài đặt App cho macOS & iPhone/ })).toBeVisible();
    await expect(page.getByText("macOS (MacBook / iMac)")).toBeVisible();
    await expect(page.getByText("iOS (iPhone / iPad)")).toBeVisible();
    await page.keyboard.press("Escape");

    // 4. Go completely offline -> reload /dashboard -> still renders from Service Worker cache + shows Offline badge!
    await page.reload({ waitUntil: "networkidle" });
    await context.setOffline(true);
    await page.reload({ waitUntil: "domcontentloaded" });
    await expect(page.getByRole("heading", { name: /Trung tâm Điều hành/ })).toBeVisible();
    await expect(page.getByText("Offline", { exact: true })).toBeVisible();
    await context.setOffline(false);
  });
});
