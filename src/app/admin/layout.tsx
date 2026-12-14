"use client";

import { CalendarDays, ClipboardCheck, ClipboardList, Gift, History, LayoutDashboard, Menu, Settings, Smartphone, Users, X } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState, type ReactNode } from "react";
import { formatDate } from "@/domain/dates";
import { today } from "@/domain/rules";
import { IconButton, cx } from "@/components/ui";
import { useDB } from "@/lib/store";

const NAV = [
  { href: "/admin", label: "ダッシュボード", short: "ホーム", icon: LayoutDashboard },
  { href: "/admin/applications", label: "出店申込", short: "申込", icon: ClipboardList },
  { href: "/admin/checkin", label: "当日受付・出店実績", short: "当日受付", icon: ClipboardCheck },
  { href: "/admin/members", label: "会員", short: "会員", icon: Users },
  { href: "/admin/events", label: "イベント・会場", short: "イベント", icon: CalendarDays },
  { href: "/admin/coupons", label: "無料出店券", short: "特典", icon: Gift },
  { href: "/admin/logs", label: "操作履歴", short: "履歴", icon: History },
  { href: "/admin/settings", label: "ルール設定", short: "設定", icon: Settings },
];
/** The four screens staff use most on a phone get the bottom bar; the rest live in the menu. */
const BOTTOM = NAV.slice(0, 4);

export default function AdminLayout({ children }: { children: ReactNode }) {
  const path = usePathname();
  const db = useDB();
  const [open, setOpen] = useState(false);
  const isActive = (href: string) => (href === "/admin" ? path === href : path.startsWith(href));
  const inBottom = BOTTOM.some((n) => isActive(n.href));

  const navList = (onNavigate?: () => void) => (
    <nav aria-label="管理メニュー" className="flex flex-col gap-0.5 px-3">
      {NAV.map(({ href, label, icon: Icon }) => (
        <Link
          key={href}
          href={href}
          onClick={onNavigate}
          aria-current={isActive(href) ? "page" : undefined}
          className={cx(
            "flex h-11 items-center gap-3 rounded-xl px-3 text-[15px] font-medium transition-colors lg:h-10 lg:text-sm",
            isActive(href) ? "bg-slate-900 text-white" : "text-slate-700 hover:bg-slate-100",
          )}
        >
          <Icon size={18} aria-hidden />
          {label}
        </Link>
      ))}
      <Link
        href="/liff"
        target="_blank"
        onClick={onNavigate}
        className="mt-3 flex h-11 items-center gap-3 rounded-xl px-3 text-[15px] font-medium text-emerald-700 hover:bg-emerald-50 lg:h-10 lg:text-sm"
      >
        <Smartphone size={18} aria-hidden />
        出店者画面を開く
      </Link>
    </nav>
  );

  const brand = (
    <Link href="/admin" className="block leading-tight">
      <span className="block text-[11px] font-medium text-slate-500">TMCマルシェ</span>
      <span className="block text-[15px] font-bold text-slate-900">会員・出店管理</span>
    </Link>
  );

  return (
    <div className="min-h-dvh lg:flex">
      {/* PC: fixed sidebar */}
      <aside className="hidden lg:sticky lg:top-0 lg:flex lg:h-dvh lg:w-64 lg:shrink-0 lg:flex-col lg:border-r lg:border-slate-200 lg:bg-white">
        <div className="px-6 pb-5 pt-6">{brand}</div>
        {navList()}
        <Link href="/" className="mt-auto px-6 py-5 text-xs text-slate-500 hover:underline">
          ← デモのトップへ
        </Link>
      </aside>

      {/* Phone & tablet: top bar + drawer */}
      <header className="sticky top-0 z-30 flex h-14 items-center gap-1 border-b border-slate-200 bg-white/90 px-2 backdrop-blur-md lg:hidden">
        <IconButton label="メニューを開く" onClick={() => setOpen(true)}>
          <Menu size={22} />
        </IconButton>
        <div className="flex-1 px-1">{brand}</div>
        <Link href="/liff" target="_blank" className="inline-flex h-11 items-center gap-1.5 rounded-xl px-3 text-sm font-semibold text-emerald-700 hover:bg-emerald-50">
          <Smartphone size={18} aria-hidden />
          <span className="hidden sm:inline">出店者画面</span>
        </Link>
      </header>
      {open && (
        <div className="fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal="true" aria-label="管理メニュー">
          <div className="animate-fade absolute inset-0 bg-slate-900/40" onClick={() => setOpen(false)} />
          <div className="animate-drawer absolute inset-y-0 left-0 flex w-[min(300px,85vw)] flex-col bg-white pb-[env(safe-area-inset-bottom)] pt-[env(safe-area-inset-top)] shadow-2xl">
            <div className="flex h-14 items-center justify-between pl-5 pr-2">
              {brand}
              <IconButton label="メニューを閉じる" onClick={() => setOpen(false)}>
                <X size={22} />
              </IconButton>
            </div>
            <div className="mt-2 overflow-y-auto">{navList(() => setOpen(false))}</div>
            <Link href="/" onClick={() => setOpen(false)} className="mt-auto px-6 py-5 text-sm text-slate-500">
              ← デモのトップへ
            </Link>
          </div>
        </div>
      )}

      <main className="min-w-0 flex-1 pb-[calc(88px+env(safe-area-inset-bottom))] md:pb-12">
        {db.settings.demoToday && (
          <div className="bg-amber-100 px-4 py-2 text-center text-xs font-medium text-amber-900">
            デモ用の日付「{formatDate(today(db), true)}」で動作中です
            <Link href="/admin/settings" className="ml-2 underline">
              解除
            </Link>
          </div>
        )}
        <div className="mx-auto max-w-6xl px-4 pt-5 sm:px-6 sm:pt-6 lg:px-10 lg:pt-10">{children}</div>
      </main>

      {/* Phone: bottom tab bar */}
      <nav
        aria-label="よく使う画面"
        className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-5 border-t border-slate-200 bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-md md:hidden"
      >
        {BOTTOM.map(({ href, short, icon: Icon }) => (
          <Link
            key={href}
            href={href}
            aria-current={isActive(href) ? "page" : undefined}
            className={cx("flex h-16 flex-col items-center justify-center gap-1 text-[11px] font-semibold", isActive(href) ? "text-slate-900" : "text-slate-400")}
          >
            <Icon size={22} strokeWidth={isActive(href) ? 2.4 : 1.8} aria-hidden />
            {short}
          </Link>
        ))}
        <button
          onClick={() => setOpen(true)}
          className={cx("flex h-16 flex-col items-center justify-center gap-1 text-[11px] font-semibold", !inBottom ? "text-slate-900" : "text-slate-400")}
        >
          <Menu size={22} strokeWidth={!inBottom ? 2.4 : 1.8} aria-hidden />
          その他
        </button>
      </nav>
    </div>
  );
}
