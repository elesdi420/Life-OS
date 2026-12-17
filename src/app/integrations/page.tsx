"use client";

import React from "react";
import { CloudOff, FolderTree, Lock, Plug } from "lucide-react";
import {
  AlertBanner,
  Badge,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/primitives";

const INTEGRATIONS = [
  {
    name: "Google Drive — Personal OS v3.0 Data Hub",
    phase: "Giai đoạn 5 (Chưa kết nối)",
    description:
      "Thư mục kho dữ liệu gốc (00 — Command Center → 99 — Archive). Tuyệt đối không ghi đè tệp hiện có và không kết nối tự động khi chưa xác minh OAuth.",
    status: "NOT_CONNECTED",
  },
  {
    name: "Supabase PostgreSQL & Cloud Sync",
    phase: "Giai đoạn 2 (Chưa kết nối)",
    description:
      "Lưu trữ đám mây đa thiết bị kèm xác thực Google OAuth và Row Level Security (RLS) bắt buộc trước khi đưa dữ liệu cá nhân lên đám mây.",
    status: "NOT_CONNECTED",
  },
  {
    name: "Google Calendar",
    phase: "Giai đoạn 5 (Chưa kết nối)",
    description:
      "Đọc lịch trình & đề xuất sắp xếp thời gian (không tự động sửa lịch nếu chưa có phê duyệt).",
    status: "NOT_CONNECTED",
  },
  {
    name: "Gmail",
    phase: "Giai đoạn 5 (Chưa kết nối)",
    description:
      "Tóm tắt thông tin cá nhân & soạn bản nháp (Cấm tự ý gửi email ra bên ngoài — Cấp 2 cần phê duyệt).",
    status: "NOT_CONNECTED",
  },
  {
    name: "GitHub",
    phase: "Giai đoạn 2/5 (Chưa kết nối)",
    description:
      "Theo dõi issue và tiến độ dự án phát triển phần mềm (không tự ý merge code hay triển khai).",
    status: "NOT_CONNECTED",
  },
  {
    name: "LemonSqueezy / Polar / Stripe",
    phase: "Giai đoạn 2 (Cloud SaaS Billing — Chưa kết nối)",
    description:
      "Quản lý gói đăng ký Pro & Cloud Sync cho thị trường quốc tế (USD / Global MoR) sau khi hoàn tất xác thực tài khoản.",
    status: "NOT_CONNECTED",
  },
  {
    name: "Dịch vụ Ngân hàng / MoMo / Binance",
    phase: "CẤM KẾT NỐI TỰ ĐỘNG",
    description:
      "Theo quy tắc quản trị FR-007 & Cấp 3 (Mục 12.4), ứng dụng không tự động kết nối ngân hàng, ví điện tử hay sàn giao dịch và không thực hiện giao dịch tài chính.",
    status: "PROHIBITED",
  },
];

const DATA_HUB_FOLDERS = [
  "00 — Command Center",
  "01 — Finance (Finance OS — Sổ thẩm quyền gốc)",
  "02 — Career",
  "03 — Learning",
  "04 — Health",
  "05 — Life",
  "06 — Projects & Initiatives",
  "07 — Reports",
  "08 — Knowledge Base",
  "09 — System Administration",
  "99 — Archive",
];

export default function IntegrationsPage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
          Tích hợp hệ thống — Integrations
        </h1>
        <p className="mt-0.5 text-sm text-slate-500 dark:text-slate-400">
          Hiển thị trung thực trạng thái tích hợp bên ngoài • Mọi dịch vụ chưa cấu hình và xác minh đều ở trạng thái Chưa kết nối (BR-015 / AC-032).
        </p>
      </div>

      <AlertBanner tone="warning" title="Ranh giới dữ liệu công ty (Mục 12.5 & Mục 13)">
        Không gian làm việc chung <strong>WORK Shared Workspace</strong> nằm ngoài ranh giới của Personal OS v4.0. Không kết nối hoặc nhập dữ liệu khách hàng, hợp đồng, bảng giá hay tài liệu bảo mật công ty vào ứng dụng cá nhân này.
      </AlertBanner>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {INTEGRATIONS.map((item) => (
          <Card key={item.name}>
            <CardHeader>
              <div className="flex items-start justify-between gap-2">
                <CardTitle className="text-sm flex items-center gap-2">
                  {item.status === "PROHIBITED" ? (
                    <Lock className="h-4 w-4 text-red-500 shrink-0" />
                  ) : (
                    <Plug className="h-4 w-4 text-slate-400 shrink-0" />
                  )}
                  {item.name}
                </CardTitle>
                <Badge
                  className={
                    item.status === "PROHIBITED"
                      ? "bg-red-100 text-red-800 dark:bg-red-950 dark:text-red-200 shrink-0"
                      : "bg-slate-200 text-slate-700 dark:bg-slate-800 dark:text-slate-300 shrink-0"
                  }
                >
                  {item.status === "PROHIBITED" ? (
                    "Không hỗ trợ tự động"
                  ) : (
                    <>
                      <CloudOff className="h-3 w-3" />
                      Chưa kết nối
                    </>
                  )}
                </Badge>
              </div>
              <CardDescription>{item.phase}</CardDescription>
            </CardHeader>
            <CardContent>
              <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                {item.description}
              </p>
            </CardContent>
          </Card>
        ))}
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base flex items-center gap-2">
            <FolderTree className="h-4 w-4 text-indigo-500" />
            Tham chiếu cấu trúc Personal OS v3.0 Data Hub (Chỉ tham chiếu — Chưa đồng bộ API)
          </CardTitle>
          <CardDescription>
            Tài nguyên gốc được giữ nguyên vẹn, không xóa hoặc ghi đè khi chưa có phê duyệt di chuyển (Mục 13 & Mục 14).
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 text-xs">
            {DATA_HUB_FOLDERS.map((folder) => (
              <div
                key={folder}
                className="rounded-xl border border-slate-900/[0.07] bg-white/55 px-3 py-2 font-mono text-slate-700 dark:border-white/[0.08] dark:bg-white/[0.04] dark:text-slate-300"
              >
                {folder}
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
