import type {
  Account,
  Agent,
  Approval,
  Budget,
  Category,
  DailyFocusEntry,
  Debt,
  Goal,
  InboxItem,
  KnowledgeNote,
  ModuleEntry,
  PersonaKey,
  ProjectSpace,
  Source,
  Task,
  Transaction,
  UserProfile,
  WeeklyReview,
} from "@/domain/entities/types";
import {
  addDaysToDateKey,
  DEFAULT_TIMEZONE,
  getDateKeyInTimezone,
  getMonthRange,
  getWeekRange,
} from "@/lib/dates";

export const DEFAULT_OWNER_ID = "owner-local";

export interface WorkspaceSeedOptions {
  displayName?: string;
  locale?: string;
  currency?: string;
  timezone?: string;
  persona?: PersonaKey;
}

export function createDefaultProfile(
  nowIso = new Date().toISOString(),
  options?: WorkspaceSeedOptions,
): UserProfile {
  const isEn = (options?.locale ?? "vi-VN").toLowerCase().startsWith("en");
  const defaultCurrency = options?.currency ?? (isEn ? "USD" : "VND");
  const defaultTimezone =
    options?.timezone ?? (isEn ? "UTC" : DEFAULT_TIMEZONE);
  const displayName =
    options?.displayName?.trim() || (isEn ? "Workspace Owner" : "Chủ không gian");

  return {
    id: DEFAULT_OWNER_ID,
    display_name: displayName,
    email: null,
    timezone: defaultTimezone,
    locale: options?.locale ?? "vi-VN",
    currency: defaultCurrency,
    working_schedule: {
      days: isEn ? [1, 2, 3, 4, 5] : [1, 2, 3, 4, 5, 6],
      start_time: isEn ? "09:00" : "08:30",
      end_time: isEn ? "18:00" : "17:30",
    },
    preferences: {
      theme: "system",
      date_format: isEn ? "YYYY-MM-DD" : "DD/MM/YYYY",
      time_format: "24h",
      week_starts_on: 1,
      default_task_module: "COMMAND",
      default_task_priority: "P2",
      default_budget_warning_percent: 80,
      onboarding_completed: false,
      workspace_mode: "UNINITIALIZED",
      local_storage_notice_acknowledged: false,
      enable_life_modules: options?.persona === "LIFE_RESET",
      ...(options?.persona ? { persona: options.persona } : {}),
    },
    created_at: nowIso,
    updated_at: nowIso,
  };
}

export function createDefaultAgents(
  nowIso = new Date().toISOString(),
  locale = "vi-VN",
): Agent[] {
  const isEn = locale.toLowerCase().startsWith("en");
  return [
    {
      id: "agent-chatgpt",
      name: "ChatGPT",
      role: isEn
        ? "Strategy, analysis, system design & quality assurance"
        : "Chiến lược, phân tích, thiết kế hệ thống & đảm bảo chất lượng (QA)",
      capabilities: isEn
        ? [
            "Read authorized context via /sync export packages",
            "Analyze strategy and review architecture trade-offs",
            "Draft weekly summaries and suggest priorities",
            "Author specifications and QA checklists",
          ]
        : [
            "Đọc thông tin được ủy quyền qua gói /sync",
            "Phân tích chiến lược và phản biện kiến trúc",
            "Tóm tắt báo cáo tuần và đề xuất ưu tiên",
            "Soạn bản nháp tài liệu & đánh giá chất lượng",
          ],
      restrictions: isEn
        ? [
            "Never send external emails/messages autonomously (Level 2 — Approval required)",
            "Never modify financial ledgers or execute transfers (Level 3 — Prohibited)",
            "Do not ingest confidential employer/client data (BR-014)",
          ]
        : [
            "Không tự ý gửi email / tin nhắn ra ngoài (Cấp 2 — Cần phê duyệt)",
            "Không tự động thay đổi sổ tài chính hoặc chuyển tiền (Cấp 3 — Cấm)",
            "Không tiếp nhận dữ liệu bảo mật của công ty (BR-014)",
          ],
      integration_status: "MANUAL_HANDOFF",
      last_verified_at: null,
      notes: isEn
        ? "Manual handoff via JSON /sync OUT and /sync IN. No direct API key stored in browser."
        : "Bàn giao thủ công qua JSON /sync OUT và /sync IN. Chưa cấu hình API trực tiếp.",
      updated_at: nowIso,
    },
    {
      id: "agent-dot",
      name: "DOT",
      role: isEn
        ? "Operational coordination, task tracking & inbox triage"
        : "Điều phối vận hành, theo dõi công việc, báo cáo & thu thập thông tin",
      capabilities: isEn
        ? [
            "Track execution status and upcoming deadlines",
            "Consolidate raw notes into Universal Inbox",
            "Prepare periodic reviews and check-in prompts",
            "Suggest Eisenhower placement (recommendations only)",
          ]
        : [
            "Theo dõi tiến độ công việc và hạn chót",
            "Tổng hợp đầu mục vào Universal Inbox",
            "Chuẩn bị báo cáo định kỳ và nhắc nhở rà soát",
            "Đề xuất phân loại Eisenhower (chỉ mang tính gợi ý)",
          ],
      restrictions: isEn
        ? [
            "Cannot mark tasks DONE without criteria & evidence (BR-003)",
            "Cannot auto-edit external calendars or budgets (BR-020)",
            "Cannot initiate any financial transaction (Level 3)",
          ]
        : [
            "Không tự ý đóng công việc khi thiếu bằng chứng (BR-003)",
            "Không tự động sửa lịch Google Calendar hay ngân sách (BR-020)",
            "Không tự thực hiện giao dịch tài chính (Cấp 3 — Cấm)",
          ],
      integration_status: "MANUAL_HANDOFF",
      last_verified_at: null,
      notes: isEn
        ? "Operating in structured manual handoff mode per Personal OS Protocol v3.0."
        : "Hoạt động ở chế độ bàn giao thủ công theo Personal OS Protocol v3.0.",
      updated_at: nowIso,
    },
    {
      id: "agent-codex",
      name: "Codex",
      role: isEn
        ? "Software engineering, automated testing & maintenance"
        : "Kỹ thuật phần mềm, kiểm thử & bảo trì kỹ thuật",
      capabilities: isEn
        ? [
            "Implement features strictly against approved specifications",
            "Write and run automated unit, integration, and E2E tests",
            "Audit security, performance, and type safety",
          ]
        : [
            "Phát triển mã nguồn theo đặc tả đã phê duyệt",
            "Viết và chạy kiểm thử tự động (Unit / Integration / E2E)",
            "Kiểm tra chất lượng mã và bảo trì kỹ thuật",
          ],
      restrictions: isEn
        ? [
            "Never merge PRs or deploy to production without explicit approval (Level 2)",
            "Never migrate external ledgers or cloud workspaces without owner authorization",
            "Never hardcode credentials or secrets in source code",
          ]
        : [
            "Không tự ý merge code hoặc triển khai Production khi chưa có phê duyệt (Cấp 2)",
            "Không di chuyển dữ liệu ngoài khi chưa được phép",
            "Không lưu cứng khóa API hoặc thông tin bí mật trong mã nguồn",
          ],
      integration_status: "NOT_CONNECTED",
      last_verified_at: null,
      notes: isEn
        ? "Not directly connected to GitHub/CI in Local-First mode."
        : "Chưa kết nối tự động với GitHub/CI trong giai đoạn MVP cục bộ.",
      updated_at: nowIso,
    },
  ];
}

export function createDefaultCategories(locale = "vi-VN"): Category[] {
  const isEn = locale.toLowerCase().startsWith("en");
  return [
    { id: "cat-inc-salary", name: isEn ? "Primary Income & Salary" : "Lương & Thu nhập chính", kind: "INCOME", color: "#10b981", is_demo: false },
    { id: "cat-inc-side", name: isEn ? "Side Projects & Revenue" : "Thu nhập bổ sung / Dự án", kind: "INCOME", color: "#14b8a6", is_demo: false },
    { id: "cat-exp-housing", name: isEn ? "Housing & Utilities" : "Nhà ở & Tiện ích", kind: "EXPENSE", color: "#6366f1", is_demo: false },
    { id: "cat-exp-food", name: isEn ? "Food & Living" : "Ăn uống & Sinh hoạt", kind: "EXPENSE", color: "#f59e0b", is_demo: false },
    { id: "cat-exp-transport", name: isEn ? "Transport & Mobility" : "Di chuyển", kind: "EXPENSE", color: "#3b82f6", is_demo: false },
    { id: "cat-exp-learning", name: isEn ? "Learning & Certifications" : "Học tập & Chứng chỉ", kind: "EXPENSE", color: "#8b5cf6", is_demo: false },
    { id: "cat-exp-health", name: isEn ? "Health & Fitness" : "Sức khỏe & Gym", kind: "EXPENSE", color: "#06b6d4", is_demo: false },
    { id: "cat-exp-subs", name: isEn ? "Software & Subscriptions" : "Phần mềm & Đăng ký", kind: "EXPENSE", color: "#ef4444", is_demo: false },
    { id: "cat-exp-debt", name: isEn ? "Installments & Debt" : "Trả góp & Nghĩa vụ nợ", kind: "EXPENSE", color: "#f97316", is_demo: false },
  ];
}

export interface DemoDataset {
  project_spaces: ProjectSpace[];
  tasks: Task[];
  daily_focus: DailyFocusEntry[];
  inbox_items: InboxItem[];
  accounts: Account[];
  transactions: Transaction[];
  budgets: Budget[];
  debts: Debt[];
  goals: Goal[];
  approvals: Approval[];
  weekly_reviews: WeeklyReview[];
  sources: Source[];
  knowledge_notes: KnowledgeNote[];
  module_entries: ModuleEntry[];
}

interface PersonaCopy {
  projectMain: { code: string; nameVi: string; nameEn: string; descVi: string; descEn: string; color: string };
  projectSide: { code: string; nameVi: string; nameEn: string; descVi: string; descEn: string; color: string };
  task4TitleVi: string;
  task4TitleEn: string;
  task6TitleVi: string;
  task6TitleEn: string;
  careerEntryVi: string;
  careerEntryEn: string;
  noteTitleVi: string;
  noteTitleEn: string;
}

const PERSONA_TEMPLATES: Record<PersonaKey, PersonaCopy> = {
  SOLO_FOUNDER: {
    projectMain: {
      code: "SAAS",
      nameVi: "Sản phẩm SaaS v1.0",
      nameEn: "Flagship SaaS v1.0",
      descVi: "[DEMO] Lộ trình phát hành MVP thương mại, landing page và cổng thanh toán.",
      descEn: "[DEMO] Commercial MVP launch roadmap, landing funnel, and billing integration.",
      color: "#007AFF",
    },
    projectSide: {
      code: "GRW",
      nameVi: "Kênh Tăng trưởng & Nội dung",
      nameEn: "Growth & Acquisition",
      descVi: "[DEMO] Phễu khách hàng đầu tiên, bài viết chia sẻ giá trị và phản hồi beta.",
      descEn: "[DEMO] Early-adopter waitlist funnel, content distribution, and onboarding metrics.",
      color: "#34C759",
    },
    task4TitleVi: "Xác minh checklist phát hành Sản phẩm SaaS v1.0",
    task4TitleEn: "Verify Flagship SaaS v1.0 launch checklist",
    task6TitleVi: "Nghiên cứu định giá & phễu chuyển đổi SaaS",
    task6TitleEn: "Study SaaS pricing & onboarding conversion",
    careerEntryVi: "[DEMO] Định vị dịch vụ & phỏng vấn 5 khách hàng tiềm năng (trừu tượng)",
    careerEntryEn: "[DEMO] Customer discovery & pricing validation (abstracted notes)",
    noteTitleVi: "[DEMO] Checklist ra mắt sản phẩm trả phí (Go-to-Market)",
    noteTitleEn: "[DEMO] SaaS Go-To-Market & Billing Readiness Checklist",
  },
  TECH_PRO: {
    projectMain: {
      code: "APP1",
      nameVi: "Dự án Sản phẩm Phụ (Side App)",
      nameEn: "Flagship Side Project",
      descVi: "[DEMO] Theo dõi cột mốc kỹ thuật, kiểm thử QA và phát hành có kiểm duyệt.",
      descEn: "[DEMO] Engineering milestones, QA verification, and gated releases.",
      color: "#FF6B22",
    },
    projectSide: {
      code: "LAB",
      nameVi: "Phòng Lab An ninh mạng & AI",
      nameEn: "Security & AI Architecture Lab",
      descVi: "[DEMO] Thực hành kiến thức bảo mật, hệ thống phân tán và đánh giá công cụ AI.",
      descEn: "[DEMO] Hands-on cybersecurity labs, system architecture, and AI tooling.",
      color: "#5856D6",
    },
    task4TitleVi: "Xác minh bản phát hành Side App v1.2",
    task4TitleEn: "Verify Side App v1.2 release candidate",
    task6TitleVi: "Học nền tảng An ninh mạng & Zero Trust",
    task6TitleEn: "Study Cybersecurity & Zero Trust fundamentals",
    careerEntryVi: "[DEMO] Chuẩn hóa năng lực tư vấn & kiến trúc hệ thống (trừu tượng)",
    careerEntryEn: "[DEMO] Technical consulting & system architecture skill progression",
    noteTitleVi: "[DEMO] Khung kiến thức Zero Trust cơ bản",
    noteTitleEn: "[DEMO] Zero Trust Architecture Quick Reference",
  },
  LIFE_RESET: {
    projectMain: {
      code: "RESET",
      nameVi: "Tái cấu trúc Kỷ luật & Tài chính",
      nameEn: "90-Day Life & Finance Reset",
      descVi: "[DEMO] Xây dựng quỹ dự phòng khẩn cấp, dọn dẹp chi tiêu định kỳ và ổn định sức khỏe.",
      descEn: "[DEMO] Build emergency buffer, audit recurring costs, and lock in fitness habits.",
      color: "#30B0C7",
    },
    projectSide: {
      code: "HOME",
      nameVi: "Kế hoạch Không gian Sống",
      nameEn: "Home & Living Upgrade",
      descVi: "[DEMO] Tổ chức lại góc làm việc tại nhà và mục tiêu tích lũy dài hạn.",
      descEn: "[DEMO] Workspace setup milestones and long-term housing savings plan.",
      color: "#FF9500",
    },
    task4TitleVi: "Phê duyệt kế hoạch tối ưu ngân sách quý tới",
    task4TitleEn: "Approve next-quarter budget optimization plan",
    task6TitleVi: "Đọc sách Quản trị thời gian & Tài chính cá nhân",
    task6TitleEn: "Read Deep Work & Personal Finance fundamentals",
    careerEntryVi: "[DEMO] Rà soát cân bằng công việc — nghỉ ngơi theo tuần",
    careerEntryEn: "[DEMO] Weekly work-life energy & deep-focus ratio check-in",
    noteTitleVi: "[DEMO] Quy tắc 50/30/20 & Quỹ khẩn cấp 6 tháng",
    noteTitleEn: "[DEMO] 50/30/20 Allocation & 6-Month Emergency Buffer Rules",
  },
};

/**
 * Section 15: Optional DEMO dataset — every single record explicitly marked is_demo = true.
 * Supports Global Locales (vi-VN / en-US), Multi-Currency minor units (VND dong / USD cents), and Persona templates.
 */
export function buildDemoDataset(
  now = new Date(),
  timezone = DEFAULT_TIMEZONE,
  options?: { persona?: PersonaKey; locale?: string; currency?: string },
): DemoDataset {
  const nowIso = now.toISOString();
  const todayKey = getDateKeyInTimezone(now, timezone);
  const compact = todayKey.replace(/-/g, "");
  const { monthStart, monthEnd } = getMonthRange(now, timezone);
  const { weekStart, weekEnd } = getWeekRange(now, timezone, 1);

  const isEn = (options?.locale ?? "vi-VN").toLowerCase().startsWith("en");
  const currency = (options?.currency ?? (isEn ? "USD" : "VND")).toUpperCase();
  const isDecimalCurrency = currency === "USD" || currency === "EUR" || currency === "SGD";
  const persona: PersonaKey = options?.persona ?? "TECH_PRO";
  const tpl = PERSONA_TEMPLATES[persona];

  // Deterministic integer amounts (minor units: VND dong vs USD cents)
  const money = (vndVal: number, usdCents: number) =>
    isDecimalCurrency ? usdCents : vndVal;

  const projectMainId = "demo-proj-main";
  const projectSideId = "demo-proj-side";
  const approvalProjectId = "demo-apr-project-release";
  const approvalFinancePlanId = "demo-apr-finance-plan";

  const project_spaces: ProjectSpace[] = [
    {
      id: projectMainId,
      code: tpl.projectMain.code,
      name: isEn ? tpl.projectMain.nameEn : tpl.projectMain.nameVi,
      description: isEn ? tpl.projectMain.descEn : tpl.projectMain.descVi,
      color: tpl.projectMain.color,
      status: "ACTIVE",
      target_date: addDaysToDateKey(todayKey, 30),
      created_at: nowIso,
      updated_at: nowIso,
      is_demo: true,
    },
    {
      id: projectSideId,
      code: tpl.projectSide.code,
      name: isEn ? tpl.projectSide.nameEn : tpl.projectSide.nameVi,
      description: isEn ? tpl.projectSide.descEn : tpl.projectSide.descVi,
      color: tpl.projectSide.color,
      status: "ACTIVE",
      target_date: addDaysToDateKey(todayKey, 60),
      created_at: nowIso,
      updated_at: nowIso,
      is_demo: true,
    },
  ];

  const tasks: Task[] = [
    {
      id: "demo-task-001",
      display_id: `FIN-${compact}-001`,
      title: isEn ? "Review monthly income" : "Rà soát thu nhập tháng",
      description: isEn
        ? "[DEMO] Reconcile confirmed monthly income versus expected cash flow inside Finance Tracker."
        : "[DỮ LIỆU DEMO] Đối chiếu thu nhập thực nhận so với kế hoạch dự kiến và cập nhật bản ghi tài chính.",
      module: "FINANCE",
      scope: "PERSONAL",
      status: "IN_PROGRESS",
      priority: "P1",
      importance: "HIGH",
      urgency: "HIGH",
      owner_id: DEFAULT_OWNER_ID,
      project_id: null,
      assigned_agent_id: "agent-dot",
      due_at: todayKey,
      estimated_minutes: 30,
      next_action: isEn
        ? "Verify confirmed income entries and update reconciliation status."
        : "Kiểm tra khoản thu đã xác nhận và đánh dấu trạng thái đối soát.",
      completion_criteria: isEn
        ? "All monthly inflows classified clearly as CONFIRMED vs EXPECTED."
        : "Tất cả khoản thu trong tháng được phân loại rõ CONFIRMED vs EXPECTED.",
      evidence: null,
      source_id: "demo-src-finance-os",
      source_reference: isEn ? "DEMO / Finance Summary" : "DEMO / Sổ Tổng hợp Tài chính",
      verification_status: "USER_REPORTED",
      requires_approval: false,
      approval_id: null,
      created_at: nowIso,
      updated_at: nowIso,
      completed_at: null,
      archived_at: null,
      revision: 1,
      is_demo: true,
    },
    {
      id: "demo-task-002",
      display_id: `FIN-${compact}-002`,
      title: isEn ? "Review installment payment" : "Rà soát khoản thanh toán trả góp",
      description: isEn
        ? "[DEMO] Verify upcoming installment due date and guarantee sufficient available balance beforehand."
        : "[DỮ LIỆU DEMO] Kiểm tra lịch đến hạn kỳ trả góp tiếp theo và bảo đảm đủ số dư khả dụng trước hạn.",
      module: "FINANCE",
      scope: "PERSONAL",
      status: "NEW",
      priority: "P0",
      importance: "HIGH",
      urgency: "HIGH",
      owner_id: DEFAULT_OWNER_ID,
      project_id: null,
      assigned_agent_id: null,
      due_at: addDaysToDateKey(todayKey, -1),
      estimated_minutes: 20,
      next_action: isEn
        ? "Confirm installment amount and due date in the Debts tab."
        : "Xác nhận số tiền kỳ trả góp và ngày đến hạn trong mục Nghĩa vụ nợ.",
      completion_criteria: isEn
        ? "Installment schedule logged and available funds confirmed."
        : "Ghi nhận đủ lịch trả góp và xác nhận số dư sẵn sàng.",
      evidence: null,
      source_id: "demo-src-finance-os",
      source_reference: isEn ? "DEMO / Debt Tracker" : "DEMO / Sổ theo dõi nghĩa vụ nợ",
      verification_status: "UNVERIFIED",
      requires_approval: false,
      approval_id: null,
      created_at: nowIso,
      updated_at: nowIso,
      completed_at: null,
      archived_at: null,
      revision: 1,
      is_demo: true,
    },
    {
      id: "demo-task-003",
      display_id: `LIF-${compact}-001`,
      title: isEn ? "Cancel unused Canva subscription" : "Hủy gói đăng ký Canva",
      description: isEn
        ? "[DEMO] Check recurring renewal dates for unused software tools to trim fixed burn."
        : "[DỮ LIỆU DEMO] Kiểm tra chu kỳ gia hạn gói Canva không còn nhu cầu sử dụng để tránh phát sinh phí định kỳ.",
      module: "LIFE",
      scope: "PERSONAL",
      status: "NEW",
      priority: "P2",
      importance: "LOW",
      urgency: "HIGH",
      owner_id: DEFAULT_OWNER_ID,
      project_id: null,
      assigned_agent_id: "agent-dot",
      due_at: addDaysToDateKey(todayKey, 2),
      estimated_minutes: 15,
      next_action: isEn
        ? "Open subscription billing page and turn off auto-renew."
        : "Mở trang quản lý gói Canva và tắt tự động gia hạn.",
      completion_criteria: isEn
        ? "Cancellation confirmation email or screenshot attached."
        : "Có ảnh chụp / xác nhận email đã hủy tự động gia hạn.",
      evidence: null,
      source_id: null,
      source_reference: isEn ? "DEMO / Recurring Audit" : "DEMO / Danh sách chi phí định kỳ",
      verification_status: "USER_REPORTED",
      requires_approval: false,
      approval_id: null,
      created_at: nowIso,
      updated_at: nowIso,
      completed_at: null,
      archived_at: null,
      revision: 1,
      is_demo: true,
    },
    {
      id: "demo-task-004",
      display_id: `PRJ-${compact}-001`,
      title: isEn ? tpl.task4TitleEn : tpl.task4TitleVi,
      description: isEn
        ? "[DEMO] Review pre-release QA checklist and approve deployment gate in Approval Center."
        : "[DỮ LIỆU DEMO] Kiểm tra checklist phát hành cho dự án trọng điểm trước khi phê duyệt chính thức.",
      module: "PROJECTS",
      scope: "PROJECT",
      status: "APPROVAL_REQUIRED",
      priority: "P1",
      importance: "HIGH",
      urgency: "HIGH",
      owner_id: DEFAULT_OWNER_ID,
      project_id: projectMainId,
      assigned_agent_id: "agent-codex",
      due_at: addDaysToDateKey(todayKey, 1),
      estimated_minutes: 45,
      next_action: isEn
        ? "Inspect QA test report and decide the request in Approval Center."
        : "Rà soát danh sách kiểm tra QA và phê duyệt trong Trung tâm Phê duyệt.",
      completion_criteria: isEn
        ? "100% QA checks green and linked Approval marked APPROVED."
        : "Checklist kiểm thử đạt 100% và có quyết định APPROVED.",
      evidence: isEn
        ? "DEMO smoke suite passed 12/12 assertions locally."
        : "Bản kiểm thử cục bộ DEMO pass 12/12 hạng mục cơ bản.",
      source_id: null,
      source_reference: isEn ? "DEMO / Release Gate" : "DEMO / Checklist Phát hành",
      verification_status: "USER_REPORTED",
      requires_approval: true,
      approval_id: approvalProjectId,
      created_at: nowIso,
      updated_at: nowIso,
      completed_at: null,
      archived_at: null,
      revision: 1,
      is_demo: true,
    },
    {
      id: "demo-task-005",
      display_id: `CMD-${compact}-001`,
      title: isEn ? "Complete Weekly Review" : "Hoàn thành Weekly Review",
      description: isEn
        ? "[DEMO] Run your structured weekly check-in across finances, project momentum, health, and top 3 priorities."
        : "[DỮ LIỆU DEMO] Thực hiện đánh giá tuần theo Personal OS Protocol v3.0: tổng hợp tài chính, học tập, sức khỏe và 3 ưu tiên tuần tới.",
      module: "COMMAND",
      scope: "PERSONAL",
      status: "NEW",
      priority: "P1",
      importance: "HIGH",
      urgency: "LOW",
      owner_id: DEFAULT_OWNER_ID,
      project_id: null,
      assigned_agent_id: "agent-chatgpt",
      due_at: weekEnd,
      estimated_minutes: 40,
      next_action: isEn
        ? "Open Weekly Review and record achievements, risks, and next 3 priorities."
        : "Mở mục Review tuần và điền các trường phản hồi chính.",
      completion_criteria: isEn
        ? "Current week review saved with up to 3 next-week priorities."
        : "Lưu bản ghi Weekly Review tuần hiện tại kèm tối đa 3 ưu tiên tuần kế tiếp.",
      evidence: null,
      source_id: null,
      source_reference: "DEMO / Personal OS Protocol v3.0",
      verification_status: "USER_REPORTED",
      requires_approval: false,
      approval_id: null,
      created_at: nowIso,
      updated_at: nowIso,
      completed_at: null,
      archived_at: null,
      revision: 1,
      is_demo: true,
    },
    {
      id: "demo-task-006",
      display_id: `LRN-${compact}-001`,
      title: isEn ? tpl.task6TitleEn : tpl.task6TitleVi,
      description: isEn
        ? "[DEMO] Complete core reading block and summarize actionable takeaways into Knowledge Base."
        : "[DỮ LIỆU DEMO] Hoàn thành chuyên đề kiến thức nền tảng và đúc kết ghi chú vào Kho tri thức.",
      module: "LEARNING",
      scope: "PROFESSIONAL_ABSTRACT",
      status: "IN_PROGRESS",
      priority: "P2",
      importance: "HIGH",
      urgency: "LOW",
      owner_id: DEFAULT_OWNER_ID,
      project_id: projectSideId,
      assigned_agent_id: "agent-chatgpt",
      due_at: addDaysToDateKey(todayKey, 5),
      estimated_minutes: 90,
      next_action: isEn
        ? "Finish core module and write 5 key flashcards in Knowledge Base."
        : "Đọc hết mô-đun cốt lõi và ghi chú 5 câu hỏi trọng tâm.",
      completion_criteria: isEn
        ? "Summary note linked in Knowledge Base and self-quiz passed."
        : "Hoàn thành ghi chú tóm tắt kiến thức và bài kiểm tra cuối chương.",
      evidence: null,
      source_id: null,
      source_reference: isEn ? "DEMO / Learning Track" : "DEMO / Lộ trình học tập",
      verification_status: "USER_REPORTED",
      requires_approval: false,
      approval_id: null,
      created_at: nowIso,
      updated_at: nowIso,
      completed_at: null,
      archived_at: null,
      revision: 1,
      is_demo: true,
    },
    {
      id: "demo-task-007",
      display_id: `HLT-${compact}-001`,
      title: isEn ? "Plan weekly gym sessions" : "Lên kế hoạch các buổi tập gym",
      description: isEn
        ? "[DEMO] Schedule 3 strength training sessions around core deep-work blocks."
        : "[DỮ LIỆU DEMO] Sắp xếp 3 buổi tập gym phù hợp lịch làm việc trong tuần.",
      module: "HEALTH",
      scope: "PERSONAL",
      status: "WAITING",
      priority: "P3",
      importance: "LOW",
      urgency: "LOW",
      owner_id: DEFAULT_OWNER_ID,
      project_id: null,
      assigned_agent_id: null,
      due_at: null,
      estimated_minutes: 25,
      next_action: isEn
        ? "Lock in 3 evening workout slots after work hours."
        : "Chốt 3 khung giờ tập sau giờ làm trong tuần.",
      completion_criteria: isEn
        ? "Three workout dates and muscle groups planned."
        : "Có lịch 3 buổi tập rõ ngày và nhóm cơ.",
      evidence: null,
      source_id: null,
      source_reference: null,
      verification_status: "USER_REPORTED",
      requires_approval: false,
      approval_id: null,
      created_at: nowIso,
      updated_at: nowIso,
      completed_at: null,
      archived_at: null,
      revision: 1,
      is_demo: true,
    },
  ];

  const daily_focus: DailyFocusEntry[] = [
    {
      id: "demo-focus-1",
      focus_date: todayKey,
      task_id: "demo-task-002",
      rank: 1,
      is_override: false,
      created_at: nowIso,
      is_demo: true,
    },
    {
      id: "demo-focus-2",
      focus_date: todayKey,
      task_id: "demo-task-001",
      rank: 2,
      is_override: false,
      created_at: nowIso,
      is_demo: true,
    },
  ];

  const inbox_items: InboxItem[] = [
    {
      id: "demo-inbox-001",
      title: isEn
        ? "Idea: Curate top references for quarterly skill milestone"
        : "Ghi chú: Tổng hợp danh sách tài liệu mục tiêu quý tới",
      content: isEn
        ? "[DEMO] Triage reading material and link key takeaways to Career/Learning goals."
        : "[DEMO] Cần phân loại tài liệu nào nên học trước trong quý tới, gắn thẻ mục tiêu Sự nghiệp.",
      source_type: "IDEA",
      source_reference: isEn ? "DEMO / Quick Capture" : "DEMO / Ghi chú nhanh",
      status: "UNPROCESSED",
      linked_task_id: null,
      clarification_note: null,
      received_at: nowIso,
      processed_at: null,
      is_demo: true,
    },
    {
      id: "demo-inbox-002",
      title: isEn
        ? "Follow-up: Audit monthly AI & cloud tool subscriptions"
        : "Theo dõi đề xuất tối ưu chi phí phần mềm cá nhân",
      content: isEn
        ? "[DEMO] Review overlapping SaaS subscriptions alongside Canva before next billing cycle."
        : "[DEMO] Ngoài Canva, cần xem lại các gói công cụ AI và lưu trữ đám mây đang dùng cá nhân.",
      source_type: "DOT_HANDOFF",
      source_reference: "DEMO / DOT Handoff #01",
      status: "UNPROCESSED",
      linked_task_id: null,
      clarification_note: null,
      received_at: nowIso,
      processed_at: null,
      is_demo: true,
    },
  ];

  const accounts: Account[] = [
    {
      id: "demo-acc-bank",
      name: isEn ? "[DEMO] Primary Operating Bank" : "[DEMO] Tài khoản ngân hàng chính",
      account_type: "BANK",
      opening_balance: money(18500000, 320000),
      reserved_amount: money(5000000, 100000),
      currency,
      reconciliation_status: "UNRECONCILED",
      reconciled_at: null,
      notes: isEn
        ? "Illustrative DEMO balance — not linked to any live bank API."
        : "Số liệu minh họa DEMO — không phải số dư thực tế từ ngân hàng.",
      archived_at: null,
      created_at: nowIso,
      updated_at: nowIso,
      is_demo: true,
    },
    {
      id: "demo-acc-savings",
      name: isEn ? "[DEMO] Emergency Reserve Vault" : "[DEMO] Quỹ khẩn cấp & Tích lũy",
      account_type: "SAVINGS",
      opening_balance: money(35000000, 850000),
      reserved_amount: money(35000000, 850000),
      currency,
      reconciliation_status: "RECONCILED",
      reconciled_at: nowIso,
      notes: isEn
        ? "DEMO reserve vault (kept separate from available spending cash)."
        : "Quỹ dự phòng DEMO (được giữ riêng, không tính là chi phí).",
      archived_at: null,
      created_at: nowIso,
      updated_at: nowIso,
      is_demo: true,
    },
    {
      id: "demo-acc-cash",
      name: isEn ? "[DEMO] Daily Cash Wallet" : "[DEMO] Tiền mặt chi tiêu hàng ngày",
      account_type: "CASH",
      opening_balance: money(2000000, 25000),
      reserved_amount: 0,
      currency,
      reconciliation_status: "UNRECONCILED",
      reconciled_at: null,
      notes: isEn ? "DEMO cash wallet." : "Ví tiền mặt DEMO.",
      archived_at: null,
      created_at: nowIso,
      updated_at: nowIso,
      is_demo: true,
    },
  ];

  const confirmedIncomeAmt = money(22000000, 420000);
  const expectedIncomeAmt = money(4500000, 95000);
  const housingExpAmt = money(5500000, 145000);
  const foodExpAmt = money(1850000, 32000);
  const transferAmt = money(3000000, 50000);

  const transactions: Transaction[] = [
    {
      id: "demo-tx-001",
      account_id: "demo-acc-bank",
      destination_account_id: null,
      transaction_type: "INCOME",
      amount: confirmedIncomeAmt,
      category_id: "cat-inc-salary",
      status: "CONFIRMED",
      verification_status: "USER_REPORTED",
      transaction_date: monthStart,
      description: isEn ? "[DEMO] Confirmed monthly revenue/salary" : "[DEMO] Thu nhập tháng đã xác nhận",
      source_reference: "DEMO / Finance Ledger",
      created_at: nowIso,
      updated_at: nowIso,
      is_demo: true,
    },
    {
      id: "demo-tx-002",
      account_id: "demo-acc-bank",
      destination_account_id: null,
      transaction_type: "INCOME",
      amount: expectedIncomeAmt,
      category_id: "cat-inc-side",
      status: "EXPECTED",
      verification_status: "UNVERIFIED",
      transaction_date: addDaysToDateKey(todayKey, 4),
      description: isEn
        ? "[DEMO] Expected invoice/bonus (excluded from cash balance)"
        : "[DEMO] Khoản hoa hồng / dự án dự kiến (chưa cộng vào số dư)",
      source_reference: isEn ? "DEMO / Forecast" : "DEMO / Dự báo",
      created_at: nowIso,
      updated_at: nowIso,
      is_demo: true,
    },
    {
      id: "demo-tx-003",
      account_id: "demo-acc-bank",
      destination_account_id: null,
      transaction_type: "EXPENSE",
      amount: housingExpAmt,
      category_id: "cat-exp-housing",
      status: "CONFIRMED",
      verification_status: "USER_REPORTED",
      transaction_date: addDaysToDateKey(monthStart, 1),
      description: isEn ? "[DEMO] Monthly housing & utilities" : "[DEMO] Chi phí nhà ở & tiện ích tháng",
      source_reference: isEn ? "DEMO / Bills" : "DEMO / Hóa đơn",
      created_at: nowIso,
      updated_at: nowIso,
      is_demo: true,
    },
    {
      id: "demo-tx-004",
      account_id: "demo-acc-cash",
      destination_account_id: null,
      transaction_type: "EXPENSE",
      amount: foodExpAmt,
      category_id: "cat-exp-food",
      status: "CONFIRMED",
      verification_status: "USER_REPORTED",
      transaction_date: todayKey,
      description: isEn ? "[DEMO] Weekly groceries & dining" : "[DEMO] Ăn uống & sinh hoạt tuần",
      source_reference: null,
      created_at: nowIso,
      updated_at: nowIso,
      is_demo: true,
    },
    {
      id: "demo-tx-005",
      account_id: "demo-acc-bank",
      destination_account_id: "demo-acc-savings",
      transaction_type: "TRANSFER",
      amount: transferAmt,
      category_id: null,
      status: "CONFIRMED",
      verification_status: "VERIFIED",
      transaction_date: todayKey,
      description: isEn
        ? "[DEMO] Internal transfer to Emergency Reserve (not an expense)"
        : "[DEMO] Chuyển nội bộ sang Quỹ khẩn cấp (không tính thu/chi)",
      source_reference: isEn ? "DEMO / Internal" : "DEMO / Nội bộ",
      created_at: nowIso,
      updated_at: nowIso,
      is_demo: true,
    },
  ];

  const budgets: Budget[] = [
    {
      id: "demo-bgt-food",
      category_id: "cat-exp-food",
      period_start: monthStart,
      period_end: monthEnd,
      allocated_amount: money(4500000, 65000),
      status: "ACTIVE",
      created_at: nowIso,
      updated_at: nowIso,
      is_demo: true,
    },
    {
      id: "demo-bgt-housing",
      category_id: "cat-exp-housing",
      period_start: monthStart,
      period_end: monthEnd,
      allocated_amount: money(6000000, 160000),
      status: "ACTIVE",
      created_at: nowIso,
      updated_at: nowIso,
      is_demo: true,
    },
    {
      id: "demo-bgt-learning",
      category_id: "cat-exp-learning",
      period_start: monthStart,
      period_end: monthEnd,
      allocated_amount: money(1500000, 20000),
      status: "ACTIVE",
      created_at: nowIso,
      updated_at: nowIso,
      is_demo: true,
    },
  ];

  const debts: Debt[] = [
    {
      id: "demo-debt-001",
      creditor: isEn ? "[DEMO] Workstation Installment Plan" : "[DEMO] Trả góp thiết bị làm việc",
      outstanding_amount: money(7200000, 96000),
      installment_amount: money(1200000, 16000),
      due_date: addDaysToDateKey(todayKey, 5),
      status: "ACTIVE",
      verification_status: "USER_REPORTED",
      notes: isEn
        ? "DEMO installment tracking schedule."
        : "Số liệu DEMO minh họa theo dõi kỳ trả góp.",
      created_at: nowIso,
      updated_at: nowIso,
      is_demo: true,
    },
  ];

  const goals: Goal[] = [
    {
      id: "demo-goal-emergency",
      module: "FINANCE",
      project_id: null,
      title: isEn ? "[DEMO] 6-Month Emergency Fund" : "[DEMO] Quỹ khẩn cấp 6 tháng chi tiêu",
      target_value: money(90000000, 1800000),
      current_value: money(38000000, 850000),
      unit: currency,
      target_date: addDaysToDateKey(todayKey, 240),
      status: "ACTIVE",
      created_at: nowIso,
      updated_at: nowIso,
      is_demo: true,
    },
    {
      id: "demo-goal-housing",
      module: "PROJECTS",
      project_id: projectMainId,
      title: isEn
        ? `[DEMO] ${tpl.projectMain.nameEn} First 100 Milestones`
        : `[DEMO] Mục tiêu cột mốc ${tpl.projectMain.nameVi}`,
      target_value: 100,
      current_value: 65,
      unit: "%",
      target_date: addDaysToDateKey(todayKey, 90),
      status: "ACTIVE",
      created_at: nowIso,
      updated_at: nowIso,
      is_demo: true,
    },
  ];

  const approvals: Approval[] = [
    {
      id: approvalProjectId,
      request_code: `APR-${compact}-001`,
      requested_action: isEn
        ? `[DEMO] Approve production release of ${tpl.projectMain.nameEn}`
        : `[DEMO] Phê duyệt phát hành ${tpl.projectMain.nameVi} lên môi trường thực tế`,
      category: "PRODUCTION_DEPLOYMENT",
      target_entity: "TASK",
      target_id: "demo-task-004",
      requester: isEn ? "Codex (Manual Handoff)" : "Codex (Bàn giao thủ công)",
      risk_level: "HIGH",
      scope: isEn
        ? "Scoped strictly to this release candidate; no unrelated infrastructure changes."
        : "Chỉ áp dụng cho bản phát hành dự án hiện tại, không thay đổi hạ tầng khác.",
      status: "PENDING",
      decision_maker: null,
      decision_reason: null,
      created_at: nowIso,
      decided_at: null,
      is_demo: true,
    },
    {
      id: approvalFinancePlanId,
      request_code: `APR-${compact}-002`,
      requested_action: isEn
        ? "[DEMO] Propose increasing next month Learning budget allocation"
        : "[DEMO] Điều chỉnh phân bổ ngân sách học tập tháng tới",
      category: "FINANCIAL_PLAN_CHANGE",
      target_entity: "BUDGET",
      target_id: "demo-bgt-learning",
      requester: isEn ? "ChatGPT (Strategy Proposal)" : "ChatGPT (Đề xuất chiến lược)",
      risk_level: "MEDIUM",
      scope: isEn
        ? "Next billing period only; never alters existing confirmed ledger entries."
        : "Chỉ áp dụng cho kỳ ngân sách kế tiếp; không tự động sửa sổ đã chốt.",
      status: "PENDING",
      decision_maker: null,
      decision_reason: null,
      created_at: nowIso,
      decided_at: null,
      is_demo: true,
    },
  ];

  const weekly_reviews: WeeklyReview[] = [
    {
      id: "demo-review-current",
      week_start: weekStart,
      week_end: weekEnd,
      calculated_income: confirmedIncomeAmt,
      calculated_expenses: housingExpAmt + foodExpAmt,
      calculated_available_funds:
        money(18500000, 320000) +
        money(35000000, 850000) +
        money(2000000, 25000) +
        confirmedIncomeAmt -
        (housingExpAmt + foodExpAmt) -
        money(40000000, 950000),
      reported_income: null,
      reported_expenses: null,
      reported_available_funds: null,
      career_summary: isEn
        ? "[DEMO] Steady execution rhythm with clear separation between personal & company info."
        : "[DEMO] Duy trì nhịp độ công việc ổn định và tách biệt rõ dữ liệu cá nhân.",
      project_summary: isEn
        ? `[DEMO] ${tpl.projectMain.nameEn} local QA completed; awaiting approval decision.`
        : `[DEMO] ${tpl.projectMain.nameVi} đã hoàn tất kiểm thử cục bộ, chờ rà soát phê duyệt.`,
      learning_summary: isEn
        ? "[DEMO] Active deep-work blocks on core technical & strategic topics."
        : "[DEMO] Duy trì khung giờ tự học chủ động hàng tuần.",
      average_sleep_hours: 7.0,
      gym_sessions: 2,
      mobility_summary: isEn ? "[DEMO] Consistent commute & routine." : "[DEMO] Di chuyển ổn định theo lịch.",
      achievements: isEn
        ? "[DEMO] Tracked confirmed cash flow accurately and isolated expected revenue."
        : "[DEMO] Giữ kỷ luật ghi chép giao dịch đã xác nhận và tách riêng thu nhập dự kiến.",
      obstacles: isEn
        ? "[DEMO] Mid-week context switching impacted evening study slot."
        : "[DEMO] Một số việc phát sinh đột xuất ảnh hưởng khung giờ tự học buổi tối.",
      risks: isEn
        ? "[DEMO] Upcoming installment due date and uncancelled trial subscriptions."
        : "[DEMO] Cần chú ý hạn trả góp và không để quên hủy gói đăng ký không dùng.",
      lessons_learned: isEn
        ? "[DEMO] Capping Daily Focus at 3 tasks prevents afternoon overwhelm."
        : "[DEMO] Giới hạn tối đa 3 trọng tâm mỗi ngày giúp giảm quá tải rõ rệt.",
      next_week_priorities: isEn
        ? [
            "Reconcile accounts and installment due dates",
            "Ship approved project milestone",
            "Complete 3 strength training sessions",
          ]
        : [
            "Hoàn tất rà soát trả góp & đối soát tài khoản",
            "Hoàn thành cột mốc dự án trọng điểm",
            "Duy trì tối thiểu 3 buổi tập gym",
          ],
      proposed_budget_adjustments: isEn
        ? "[DEMO] Reallocate savings from unused SaaS tools toward Learning budget (requires approval)."
        : "[DEMO] Đề xuất tăng nhẹ ngân sách học tập nếu cắt giảm chi phí phần mềm thừa (chưa tự áp dụng).",
      proposed_schedule_adjustments: isEn
        ? "[DEMO] Block 20:00–21:00 Tue/Thu for focused learning (requires approval)."
        : "[DEMO] Chặn khung 20:00–21:00 Thứ 3/Thứ 5 cho tự học (chưa tự sửa lịch).",
      created_at: nowIso,
      updated_at: nowIso,
      is_demo: true,
    },
  ];

  const sources: Source[] = [
    {
      id: "demo-src-finance-os",
      name: isEn ? "Primary Spreadsheet Ledger" : "Sổ tài chính ngoài (Nguồn tham chiếu)",
      source_type: "SPREADSHEET_EXTERNAL",
      reference: isEn ? "External Finance Workbook" : "Sổ Thu Chi Chính",
      verification_status: "USER_REPORTED",
      last_checked_at: null,
      is_demo: true,
    },
  ];

  const knowledge_notes: KnowledgeNote[] = [
    {
      id: "demo-note-cyber-01",
      title: isEn ? tpl.noteTitleEn : tpl.noteTitleVi,
      content: isEn
        ? "Key principles:\n1. Verify explicitly before execution or release.\n2. Keep sensitive data separated from external handoffs.\n3. Review metrics against real confirmed records weekly."
        : "3 nguyên tắc cốt lõi:\n1. Xác thực tường minh trước khi chốt hoàn thành hoặc phát hành.\n2. Tách biệt dữ liệu cá nhân & dữ liệu mật công ty (BR-014).\n3. Đối soát định kỳ theo số liệu thực tế hàng tuần.",
      module: "LEARNING",
      tags: ["playbook", "core-notes"],
      linked_task_id: "demo-task-006",
      source_reference: isEn ? "DEMO / Playbook" : "DEMO / Sổ tay kiến thức",
      pinned: true,
      created_at: nowIso,
      updated_at: nowIso,
      is_demo: true,
    },
    {
      id: "demo-note-protocol-01",
      title: isEn
        ? "[DEMO] Weekly Review Execution Checklist"
        : "[DEMO] Checklist Review tuần theo Protocol v3.0",
      content: isEn
        ? "1. Reconcile CONFIRMED vs EXPECTED transactions.\n2. Clear pending items in Universal Inbox.\n3. Review next 7 days on Calendar.\n4. Lock up to 3 priorities for next week."
        : "1. Đối chiếu giao dịch CONFIRMED và tách riêng thu dự kiến (EXPECTED).\n2. Đóng các đầu mục Universal Inbox còn tồn.\n3. Kiểm tra hạn chót 7 ngày tới trên Lịch.\n4. Chốt tối đa 3 ưu tiên cho tuần mới.",
      module: "COMMAND",
      tags: ["protocol", "weekly-review"],
      linked_task_id: "demo-task-005",
      source_reference: "Personal OS Protocol v3.0",
      pinned: false,
      created_at: nowIso,
      updated_at: nowIso,
      is_demo: true,
    },
  ];

  const module_entries: ModuleEntry[] = [
    {
      id: "demo-mod-career-1",
      module: "CAREER",
      project_id: null,
      entry_type: isEn ? "Skill / Milestone" : "Kỹ năng / Chứng chỉ",
      title: isEn ? tpl.careerEntryEn : tpl.careerEntryVi,
      detail: isEn
        ? "Abstracted personal growth tracking — never store proprietary employer or client records."
        : "Theo dõi năng lực cá nhân trừu tượng, không lưu thông tin bảo mật công ty.",
      entry_date: todayKey,
      metric_value: 65,
      metric_unit: "%",
      status: "ACTIVE",
      created_at: nowIso,
      updated_at: nowIso,
      is_demo: true,
    },
    {
      id: "demo-mod-learning-1",
      module: "LEARNING",
      project_id: projectSideId,
      entry_type: isEn ? "Study Session" : "Phiên tự học",
      title: isEn
        ? "[DEMO] Core Architecture & Security Deep Dive"
        : "[DEMO] Hệ thống cốt lõi & Bảo mật ứng dụng",
      detail: isEn ? "Completed summary notes and practice quiz." : "Hoàn thành ghi chú chương 1–2 và 20 câu hỏi ôn tập.",
      entry_date: todayKey,
      metric_value: 2,
      metric_unit: isEn ? "hours" : "giờ",
      status: "COMPLETED",
      created_at: nowIso,
      updated_at: nowIso,
      is_demo: true,
    },
    {
      id: "demo-mod-health-1",
      module: "HEALTH",
      project_id: null,
      entry_type: isEn ? "Gym Workout" : "Tập Gym",
      title: isEn ? "[DEMO] Upper Body Strength Session" : "[DEMO] Buổi tập thân trên (Upper Body)",
      detail: isEn ? "45m resistance training + 10m mobility." : "45 phút tập kháng lực + 10 phút giãn cơ.",
      entry_date: addDaysToDateKey(todayKey, -1),
      metric_value: 1,
      metric_unit: isEn ? "sessions" : "buổi",
      status: "COMPLETED",
      created_at: nowIso,
      updated_at: nowIso,
      is_demo: true,
    },
    {
      id: "demo-mod-health-2",
      module: "HEALTH",
      project_id: null,
      entry_type: isEn ? "Sleep Log" : "Giấc ngủ",
      title: isEn ? "[DEMO] Overnight sleep tracking" : "[DEMO] Theo dõi giấc ngủ đêm qua",
      detail: isEn ? "Asleep before 23:30." : "Ngủ đúng giờ trước 23:30.",
      entry_date: todayKey,
      metric_value: 7,
      metric_unit: isEn ? "hours" : "giờ",
      status: "COMPLETED",
      created_at: nowIso,
      updated_at: nowIso,
      is_demo: true,
    },
    {
      id: "demo-mod-life-1",
      module: "LIFE",
      project_id: null,
      entry_type: isEn ? "Subscription" : "Đăng ký định kỳ",
      title: isEn ? "[DEMO] Canva Pro (Audit auto-renew)" : "[DEMO] Gói Canva Pro (Cần rà soát hủy gia hạn)",
      detail: isEn ? "Review renewal cycle to reduce unused recurring cost." : "Kiểm tra chu kỳ gia hạn trong tháng để tiết kiệm chi phí không cần thiết.",
      entry_date: todayKey,
      metric_value: money(150000, 1500),
      metric_unit: `${currency}/mo`,
      status: "ACTIVE",
      created_at: nowIso,
      updated_at: nowIso,
      is_demo: true,
    },
    {
      id: "demo-mod-proj-1",
      module: "PROJECTS",
      project_id: projectMainId,
      entry_type: isEn ? "Release Milestone" : "Cột mốc phát hành",
      title: isEn
        ? `[DEMO] ${tpl.projectMain.nameEn} — QA Release Gate 90%`
        : `[DEMO] ${tpl.projectMain.nameVi} — Checklist kiểm thử 90%`,
      detail: isEn
        ? "Passed 12/12 local checks; awaiting owner sign-off in Approval Center."
        : "Đã vượt qua 12/12 hạng mục kiểm thử cục bộ; đang chờ phê duyệt phát hành.",
      entry_date: todayKey,
      metric_value: 90,
      metric_unit: "%",
      status: "ACTIVE",
      created_at: nowIso,
      updated_at: nowIso,
      is_demo: true,
    },
  ];

  return {
    project_spaces,
    tasks,
    daily_focus,
    inbox_items,
    accounts,
    transactions,
    budgets,
    debts,
    goals,
    approvals,
    weekly_reviews,
    sources,
    knowledge_notes,
    module_entries,
  };
}
