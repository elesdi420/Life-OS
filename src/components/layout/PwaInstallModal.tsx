"use client";

import React, { useState } from "react";
import {
  CheckCircle2,
  Download,
  HardDrive,
  Laptop,
  Share,
  Smartphone,
  Wifi,
  WifiOff,
} from "lucide-react";
import { toast } from "sonner";
import type { DetectedPwaPlatform } from "@/hooks/usePwaInstall";
import { type AppLocale, tr } from "@/lib/i18n";
import { Badge, Button, Modal } from "@/components/ui/primitives";

export function PwaInstallModal({
  open,
  onClose,
  locale,
  isOnline,
  isStandalone,
  swReady,
  platform,
  canPromptInstall,
  onPromptInstall,
}: {
  open: boolean;
  onClose: () => void;
  locale: AppLocale;
  isOnline: boolean;
  isStandalone: boolean;
  swReady: boolean;
  platform: DetectedPwaPlatform;
  canPromptInstall: boolean;
  onPromptInstall: () => Promise<"accepted" | "dismissed" | "unavailable">;
}) {
  const t = (vi: string, en: string) => tr(locale, vi, en);
  const [persistedState, setPersistedState] = useState<"idle" | "granted" | "denied">("idle");

  const handleNativeInstall = async () => {
    const outcome = await onPromptInstall();
    if (outcome === "accepted") {
      toast.success(
        t("Đang cài đặt LifeOS Command vào thiết bị của bạn!", "Installing LifeOS Command on your device!"),
      );
      onClose();
    }
  };

  const handleRequestPersist = async () => {
    if (typeof navigator === "undefined" || !navigator.storage?.persist) {
      toast.info(
        t(
          "Trình duyệt này tự động quản lý lưu trữ bền vững khi bạn thêm app vào màn hình chính.",
          "This browser manages persistent storage automatically when installed to Home Screen / Dock.",
        ),
      );
      return;
    }
    const granted = await navigator.storage.persist();
    setPersistedState(granted ? "granted" : "denied");
    if (granted) {
      toast.success(
        t(
          "Đã bật chế độ lưu trữ bền vững (Persistent Storage) để trình duyệt ưu tiên giữ dữ liệu IndexedDB.",
          "Persistent Storage enabled — browser will prioritize keeping your local IndexedDB workspace.",
        ),
      );
    } else {
      toast.info(
        t(
          "Hãy cài app lên Dock / Màn hình chính và sao lưu JSON định kỳ tại Quản lý dữ liệu.",
          "Install the app to Dock / Home Screen and export JSON backups regularly under Sync & Data.",
        ),
      );
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={t("Cài đặt App cho macOS & iPhone (PWA — $0)", "Install App on macOS & iPhone (PWA — Free)")}
      description={t(
        "Chạy cửa sổ độc lập trên Dock macOS & Màn hình chính iPhone, hỗ trợ hoạt động Offline 100% không cần App Store.",
        "Run standalone on macOS Dock & iPhone Home Screen with 100% offline shell caching — zero App Store fee.",
      )}
      maxWidthClass="max-w-2xl"
    >
      <div className="space-y-4">
        {/* Live PWA Readiness Status Strip */}
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-slate-900/[0.08] bg-white/60 px-3.5 py-2.5 text-xs dark:border-white/[0.09] dark:bg-white/[0.04]">
          <div className="flex flex-wrap items-center gap-2">
            <Badge
              className={
                swReady
                  ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200"
                  : "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300"
              }
            >
              <CheckCircle2 className="h-3 w-3" />
              {swReady
                ? t("Offline Service Worker: Sẵn sàng", "Offline Service Worker: Ready")
                : t("Đang kích hoạt bộ đệm Offline...", "Activating Offline Cache...")}
            </Badge>

            <Badge
              className={
                isOnline
                  ? "bg-[#007AFF]/12 text-[#007AFF] dark:bg-[#0A84FF]/20 dark:text-[#66B2FF]"
                  : "bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-200"
              }
            >
              {isOnline ? <Wifi className="h-3 w-3" /> : <WifiOff className="h-3 w-3" />}
              {isOnline ? t("Đang trực tuyến", "Online") : t("Chế độ Offline (Local-First)", "Offline Mode (Local-First)")}
            </Badge>

            {isStandalone && (
              <Badge className="bg-indigo-100 text-indigo-800 dark:bg-indigo-950 dark:text-indigo-200">
                {t("Đang chạy dạng App độc lập", "Running as Installed App")}
              </Badge>
            )}
          </div>

          <Button size="sm" variant="outline" onClick={() => void handleRequestPersist()}>
            <HardDrive className="h-3.5 w-3.5 text-[#007AFF]" />
            {persistedState === "granted"
              ? t("Đã bảo vệ bộ nhớ", "Storage Protected")
              : t("Bảo vệ dữ liệu cục bộ", "Protect Local Storage")}
          </Button>
        </div>

        {/* 1-Click Native Chromium Install Banner when available */}
        {canPromptInstall && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#007AFF]/35 bg-[#007AFF]/[0.09] p-3.5">
            <div className="min-w-0">
              <p className="text-sm font-semibold text-slate-900 dark:text-slate-50">
                {t("Trình duyệt hỗ trợ cài đặt 1 chạm!", "1-Click Desktop App Install Ready!")}
              </p>
              <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-300">
                {t(
                  "Nhấn nút bên phải để thêm LifeOS Command ngay vào thư mục Ứng dụng & Dock.",
                  "Click to install LifeOS Command directly into your Applications folder & Dock.",
                )}
              </p>
            </div>
            <Button onClick={() => void handleNativeInstall()}>
              <Download className="h-4 w-4" />
              {t("Cài đặt ngay", "Install Now")}
            </Button>
          </div>
        )}

        {/* Platform-specific Guides: macOS & iOS */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {/* macOS Card */}
          <div
            className={`rounded-2xl border p-4 space-y-2.5 ${
              platform === "mac_safari" || platform === "chromium"
                ? "border-[#007AFF]/45 bg-[#007AFF]/[0.05] ring-1 ring-[#007AFF]/15"
                : "border-slate-900/[0.08] bg-white/55 dark:border-white/[0.08] dark:bg-white/[0.03]"
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#007AFF]/12 text-[#007AFF]">
                  <Laptop className="h-4 w-4" />
                </div>
                <div>
                  <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-50">
                    macOS (MacBook / iMac)
                  </h3>
                  <p className="text-[11px] text-slate-500">
                    {t("Safari 17+ hoặc Chrome / Edge", "Safari 17+ or Chrome / Edge")}
                  </p>
                </div>
              </div>
              {platform === "mac_safari" && (
                <Badge className="bg-[#007AFF] text-white text-[10px]">{t("Máy này", "This Mac")}</Badge>
              )}
            </div>

            <ol className="space-y-1.5 text-xs text-slate-700 dark:text-slate-300 list-decimal pl-4 leading-relaxed">
              <li>
                <strong>Safari:</strong>{" "}
                {t(
                  "Trên thanh menu góc trên chọn Tệp (File) → Thêm vào Dock… (Add to Dock…).",
                  "In the top menu bar choose File → Add to Dock…",
                )}
              </li>
              <li>
                <strong>Chrome / Edge:</strong>{" "}
                {t(
                  "Nhấn biểu tượng Cài đặt ở cuối thanh địa chỉ (hoặc nút Cài đặt ngay phía trên).",
                  "Click the Install icon in the address bar (or click Install Now above).",
                )}
              </li>
              <li>
                {t(
                  "Mở từ Dock như app macOS thật — giữ trọn phím tắt ⌘K, C, I, G+... và chạy Offline.",
                  "Launch straight from your Dock with full ⌘K, C, I, G-chords & offline support.",
                )}
              </li>
            </ol>
          </div>

          {/* iOS Card */}
          <div
            className={`rounded-2xl border p-4 space-y-2.5 ${
              platform === "ios_safari"
                ? "border-[#007AFF]/45 bg-[#007AFF]/[0.05] ring-1 ring-[#007AFF]/15"
                : "border-slate-900/[0.08] bg-white/55 dark:border-white/[0.08] dark:bg-white/[0.03]"
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-indigo-500/12 text-indigo-600 dark:text-indigo-400">
                  <Smartphone className="h-4 w-4" />
                </div>
                <div>
                  <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-50">
                    iOS (iPhone / iPad)
                  </h3>
                  <p className="text-[11px] text-slate-500">
                    {t("Dùng trình duyệt Safari", "Use built-in Safari")}
                  </p>
                </div>
              </div>
              {platform === "ios_safari" && (
                <Badge className="bg-[#007AFF] text-white text-[10px]">{t("Máy này", "This iPhone")}</Badge>
              )}
            </div>

            <ol className="space-y-1.5 text-xs text-slate-700 dark:text-slate-300 list-decimal pl-4 leading-relaxed">
              <li>
                {t("Mở đường dẫn LifeOS Command bằng trình duyệt ", "Open LifeOS Command in ")}
                <strong>Safari</strong>.
              </li>
              <li>
                {t("Nhấn nút ", "Tap the ")}
                <strong className="inline-flex items-center gap-0.5 align-baseline">
                  {t("Chia sẻ", "Share")} <Share className="inline h-3 w-3 text-[#007AFF]" />
                </strong>
                {t(" ở thanh đáy màn hình.", " button at the bottom bar.")}
              </li>
              <li>
                {t(
                  "Cuộn xuống chọn Thêm vào MH chính (Add to Home Screen) → nhấn Thêm.",
                  "Scroll down, tap Add to Home Screen → tap Add.",
                )}
              </li>
              <li>
                {t(
                  "Mở full-screen không thanh Safari, thao tác 1 tay với Mobile Bottom Dock.",
                  "Opens full-screen without Safari chrome, ready for 1-thumb Mobile Bottom Dock.",
                )}
              </li>
            </ol>
          </div>
        </div>

        <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
          {t(
            "Lưu ý Local-First: Dữ liệu trên Mac và iPhone hiện lưu tách biệt trên từng thiết bị. Để chuyển dữ liệu giữa 2 máy khi chưa bật Cloud Sync, dùng nút Xuất / Nhập JSON tại mục Quản lý dữ liệu (/data).",
            "Local-First Note: Data on Mac and iPhone is stored separately per device until Cloud Sync is enabled. Transfer anytime via JSON Export/Import in Sync & Data (/data).",
          )}
        </p>
      </div>
    </Modal>
  );
}
