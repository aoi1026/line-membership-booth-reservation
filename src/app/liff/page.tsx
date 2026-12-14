"use client";

import { Bell, CalendarPlus, ClipboardList, History, IdCard, LayoutDashboard } from "lucide-react";
import Link from "next/link";
import { useRef, useState } from "react";
import { markNotificationsSeen, setDemoLineUser } from "@/domain/actions";
import { unreadCount } from "@/domain/rules";
import type { DB } from "@/domain/types";
import { cx } from "@/components/ui";
import { useDB, useRun } from "@/lib/store";
import { ApplyTab } from "./apply";
import { ApplicationsTab, HistoryTab, NewsTab } from "./lists";
import { MemberCardTab } from "./member-card";
import { Onboarding } from "./onboarding";

export type Tab = "card" | "apply" | "status" | "history" | "news";

const TABS: { id: Tab; label: string; title: string; icon: typeof IdCard }[] = [
  { id: "card", label: "会員証", title: "会員証", icon: IdCard },
  { id: "apply", label: "申込む", title: "出店申込", icon: CalendarPlus },
  { id: "status", label: "申込状況", title: "申込状況", icon: ClipboardList },
  { id: "history", label: "履歴", title: "出店履歴", icon: History },
  { id: "news", label: "お知らせ", title: "お知らせ", icon: Bell },
];

export default function LiffPage() {
  const db = useDB();
  const run = useRun("出店者（LINE）");
  const [tab, setTab] = useState<Tab>("card");
  const scroller = useRef<HTMLDivElement>(null);
  const lineUser = db.demo.lineAccounts.find((a) => a.userId === db.demo.currentLineUserId) ?? null;
  const member = lineUser ? db.members.find((m) => m.lineUserId === lineUser.userId) : undefined;
  const unread = member && tab !== "news" ? unreadCount(db, member.id) : 0;

  const go = (next: Tab) => {
    setTab(next);
    if (next === "news" && member) run(markNotificationsSeen, { memberId: member.id });
    window.scrollTo({ top: 0 });
    scroller.current?.scrollTo({ top: 0 });
  };
  const switchAccount = (userId: string | null) => {
    run(setDemoLineUser, { userId });
    go("card");
  };

  return (
    <div className="min-h-dvh bg-slate-100 sm:flex sm:items-center sm:justify-center sm:gap-10 sm:bg-[radial-gradient(circle_at_30%_20%,#e2f7ea,transparent_45%),radial-gradient(circle_at_80%_90%,#e0f2fe,transparent_40%)] sm:bg-slate-100 sm:p-6">
      <DemoGuide db={db} value={db.demo.currentLineUserId} onChange={switchAccount} />

      <div className="sm:w-[390px] sm:shrink-0">
        <DemoBar db={db} value={db.demo.currentLineUserId} onChange={switchAccount} />

        {/* The phone. Full screen on phones; a fixed-height frame that scrolls inside on tablet/PC. */}
        <div className="relative flex min-h-dvh flex-col bg-slate-50 sm:h-[min(844px,calc(100dvh-7rem))] sm:min-h-0 sm:overflow-hidden sm:rounded-[40px] sm:shadow-[0_30px_80px_-20px_rgba(15,23,42,0.35)] sm:ring-[10px] sm:ring-slate-900">
          <header className="sticky top-0 z-20 bg-[#06C755] text-white sm:static">
            <div className="flex h-14 items-center gap-3 px-4">
              <div className="flex h-8 w-8 items-center justify-center rounded-full bg-white/20 text-[10px] font-bold tracking-tight">TMC</div>
              <div className="min-w-0 flex-1">
                <p className="truncate text-base font-bold leading-tight">{member ? TABS.find((t) => t.id === tab)?.title : "TMCマルシェ"}</p>
                <p className="truncate text-[11px] leading-tight text-white/85">{member ? `${member.shopName || member.name} 様` : "会員ページ"}</p>
              </div>
            </div>
          </header>

          <div ref={scroller} className="flex-1 sm:overflow-y-auto sm:overscroll-contain">
            <main className={cx("px-4 pt-4", member ? "pb-[calc(96px+env(safe-area-inset-bottom))] sm:pb-6" : "pb-10")}>
              {!lineUser ? (
                <p className="py-24 text-center text-sm text-slate-500">デモ用のLINEアカウントを選んでください。</p>
              ) : !member ? (
                <Onboarding lineUser={lineUser} />
              ) : (
                <div key={`${member.id}-${tab}`} className="animate-fade">
                  {tab === "card" && <MemberCardTab member={member} goApply={() => go("apply")} />}
                  {tab === "apply" && <ApplyTab member={member} done={() => go("status")} />}
                  {tab === "status" && <ApplicationsTab member={member} goApply={() => go("apply")} />}
                  {tab === "history" && <HistoryTab member={member} />}
                  {tab === "news" && <NewsTab member={member} />}
                </div>
              )}
            </main>
          </div>

          {member && (
            <nav
              aria-label="メニュー"
              className="fixed inset-x-0 bottom-0 z-20 grid grid-cols-5 border-t border-slate-200 bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-md sm:static sm:pb-2"
            >
              {TABS.map(({ id, label, icon: Icon }) => {
                const on = tab === id;
                return (
                  <button
                    key={id}
                    onClick={() => go(id)}
                    aria-current={on ? "page" : undefined}
                    className={cx("relative flex h-16 flex-col items-center justify-center gap-1 text-[11px] font-semibold transition-colors", on ? "text-[#06C755]" : "text-slate-400")}
                  >
                    <span className="relative">
                      <Icon size={23} strokeWidth={on ? 2.4 : 1.8} aria-hidden />
                      {id === "news" && unread > 0 && (
                        <span className="absolute -right-2.5 -top-1.5 flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-red-500 px-1 text-[10px] font-bold leading-none text-white ring-2 ring-white">
                          {unread > 9 ? "9+" : unread}
                          <span className="sr-only">件の未読</span>
                        </span>
                      )}
                    </span>
                    {label}
                  </button>
                );
              })}
            </nav>
          )}
        </div>
      </div>
    </div>
  );
}

function accountOptions(db: DB) {
  return db.demo.lineAccounts.map((a) => {
    const m = db.members.find((x) => x.lineUserId === a.userId);
    return { value: a.userId, label: m ? `${a.displayName}（${m.name}）` : `${a.displayName}（未登録）` };
  });
}

/** Phones & tablets: a slim strip above the app to switch the simulated LINE account. */
function DemoBar({ db, value, onChange }: { db: DB; value: string | null; onChange: (v: string | null) => void }) {
  return (
    <div className="flex items-center gap-2 bg-amber-100 px-3 py-1.5 pt-[max(6px,env(safe-area-inset-top))] text-xs text-amber-900 sm:mb-4 sm:rounded-2xl sm:px-4 sm:py-2.5 lg:hidden">
      <span className="shrink-0 rounded-md bg-amber-200 px-1.5 py-0.5 text-[10px] font-bold">デモ</span>
      <select
        value={value ?? ""}
        onChange={(e) => onChange(e.target.value || null)}
        aria-label="デモ用のLINEアカウント"
        className="select-chevron h-8 min-w-0 flex-1 appearance-none rounded-lg border-0 bg-white/80 pl-2 pr-8 text-base font-medium ring-1 ring-inset ring-amber-300 sm:text-xs"
      >
        {accountOptions(db).map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
      <Link href="/admin" className="inline-flex h-8 shrink-0 items-center gap-1 rounded-lg px-2 font-semibold underline-offset-2 hover:underline">
        <LayoutDashboard size={14} aria-hidden />
        管理画面
      </Link>
    </div>
  );
}

/** PC: an explanation panel beside the phone. */
function DemoGuide({ db, value, onChange }: { db: DB; value: string | null; onChange: (v: string | null) => void }) {
  return (
    <aside className="hidden w-80 shrink-0 lg:block">
      <Link href="/" className="text-xs font-semibold text-slate-500 hover:underline">
        ← デモのトップへ
      </Link>
      <h1 className="mt-3 text-2xl font-bold leading-snug">出店者画面（LINE）</h1>
      <p className="mt-2 text-sm leading-relaxed text-slate-600">
        出店者がLINEのリッチメニューから開く画面です。実際にはスマートフォンのLINEアプリ内で表示されます。
      </p>
      <label className="mt-6 block">
        <span className="mb-1.5 block text-[13px] font-bold text-slate-700">デモ用のLINEアカウント</span>
        <select
          value={value ?? ""}
          onChange={(e) => onChange(e.target.value || null)}
          className="select-chevron h-10 w-full appearance-none rounded-xl border-0 bg-white pl-3 pr-10 text-sm ring-1 ring-inset ring-slate-300 focus:ring-2 focus:ring-slate-900 focus:outline-none"
        >
          {accountOptions(db).map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
      </label>
      <ul className="mt-4 space-y-2 text-[13px] leading-relaxed text-slate-600">
        <li>
          <b className="text-slate-800">はなこ</b>：スタンプ19個。管理画面の「当日受付」で出店済みにすると20個達成
        </li>
        <li>
          <b className="text-slate-800">みさき</b>：無料出店券を利用した申込あり
        </li>
        <li>
          <b className="text-slate-800">たかはし木工</b>：有効期限が間近
        </li>
        <li>
          <b className="text-slate-800">ゆみ</b>：会員資格が失効
        </li>
        <li>
          <b className="text-slate-800">新しいLINEユーザー</b>：新規登録・紙の会員証の連携（TMC-00006 / 090-7777-8888）
        </li>
      </ul>
      <Link href="/admin" target="_blank" className="mt-6 inline-flex h-10 items-center gap-2 rounded-xl bg-slate-900 px-4 text-sm font-semibold text-white hover:bg-slate-700">
        <LayoutDashboard size={16} aria-hidden />
        管理画面を別タブで開く
      </Link>
      <p className="mt-2 text-xs text-slate-500">管理画面での操作は、この画面にすぐ反映されます。</p>
    </aside>
  );
}
