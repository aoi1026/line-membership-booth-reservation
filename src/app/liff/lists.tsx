"use client";

import { Bell, CalendarPlus, Check, ClipboardList, History, MapPin } from "lucide-react";
import { useState } from "react";
import { cancelApplicationByVendor } from "@/domain/actions";
import { formatDate, formatDateTime, yen } from "@/domain/dates";
import { eventDateOf, eventOf, isActiveApplication, today, vendorProgress } from "@/domain/rules";
import type { Application, Member, StampKind } from "@/domain/types";
import { Button, Empty, cx, useConfirm } from "@/components/ui";
import { useDB, useRun } from "@/lib/store";

function useMemberApps(member: Member) {
  const db = useDB();
  const t = today(db);
  const apps = db.applications
    .filter((a) => a.memberId === member.id)
    .map((a) => ({ a, date: eventDateOf(db, a)?.date ?? "" }))
    .sort((x, y) => x.date.localeCompare(y.date));
  const upcoming = apps.filter(({ a, date }) => isActiveApplication(a) && a.attendance === "pending" && date >= t);
  const past = apps.filter((x) => !upcoming.includes(x)).reverse();
  return { upcoming, past };
}

const PROGRESS_TONE: Record<string, string> = {
  出店確定: "bg-emerald-50 text-emerald-700",
  出店済み: "bg-emerald-50 text-emerald-700",
  ご入金待ち: "bg-amber-50 text-amber-800",
  受付確認中: "bg-sky-50 text-sky-700",
  キャンセル待ち: "bg-violet-50 text-violet-700",
};

function Steps({ app }: { app: Application }) {
  const paid = app.payment.status !== "unpaid";
  const steps = [
    { label: "申込", done: true },
    { label: "受付", done: app.status === "accepted" },
    { label: app.payment.status === "free" ? "無料" : "入金", done: paid },
    { label: "確定", done: app.status === "accepted" && paid },
  ];
  return (
    <ol className="mt-4 grid grid-cols-4" aria-label="申込の進み具合">
      {steps.map((s, i) => (
        <li key={s.label} className="relative flex flex-col items-center">
          {i > 0 && <span className={cx("absolute right-1/2 top-3 h-0.5 w-full -translate-y-1/2", s.done ? "bg-emerald-400" : "bg-slate-200")} aria-hidden />}
          <span className={cx("relative flex h-6 w-6 items-center justify-center rounded-full text-[11px] font-bold", s.done ? "bg-emerald-500 text-white" : "bg-white text-slate-400 ring-2 ring-inset ring-slate-200")}>
            {s.done ? <Check size={13} strokeWidth={3} /> : i + 1}
          </span>
          <span className={cx("mt-1 text-[11px] font-semibold", s.done ? "text-emerald-700" : "text-slate-400")}>
            {s.label}
            <span className="sr-only">{s.done ? "（完了）" : "（未完了）"}</span>
          </span>
        </li>
      ))}
    </ol>
  );
}

function AppCard({ app, member, cancellable }: { app: Application; member: Member; cancellable?: boolean }) {
  const db = useDB();
  const run = useRun(`出店者（${member.name}）`);
  const confirm = useConfirm();
  const ev = eventOf(db, app.eventId);
  const day = eventDateOf(db, app);
  const venue = db.venues.find((v) => v.id === ev?.venueId);
  const progress = vendorProgress(app);
  const muted = !isActiveApplication(app);
  return (
    <article className={cx("rounded-2xl bg-white p-4 ring-1 ring-slate-200", muted && "opacity-70")}>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[15px] font-bold leading-snug">{ev?.name}</p>
          <p className="mt-0.5 text-sm font-semibold tabular-nums text-slate-700">{formatDate(day?.date, true)}</p>
        </div>
        <span className={cx("shrink-0 whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-bold", PROGRESS_TONE[progress] ?? "bg-slate-100 text-slate-600")}>{progress}</span>
      </div>
      <p className="mt-1 flex items-center gap-1 text-xs text-slate-500">
        <MapPin size={12} className="shrink-0" aria-hidden />
        {venue?.name}
      </p>
      <div className="mt-3 flex items-baseline justify-between gap-3 rounded-xl bg-slate-50 px-3 py-2 text-xs">
        <span className="min-w-0 text-slate-600">{app.items.map((it) => `${ev?.boothTypes.find((b) => b.id === it.boothTypeId)?.name}×${it.qty}`).join("、")}</span>
        <span className="shrink-0 text-sm font-bold tabular-nums">
          {yen(app.amount)}
          {app.couponId && <span className="ml-1 text-[11px] text-violet-700">無料券</span>}
        </span>
      </div>
      {isActiveApplication(app) && app.status !== "waitlisted" && app.attendance === "pending" && <Steps app={app} />}
      {app.status === "accepted" && app.payment.status === "unpaid" && app.attendance === "pending" && (
        <p className="mt-3 rounded-xl bg-amber-50 px-3 py-2 text-xs leading-relaxed text-amber-900">出店料 {yen(app.amount)} のお支払いをお願いします。ご入金の確認後に出店確定となります。</p>
      )}
      <div className="mt-3 flex items-center justify-between">
        <span className="font-mono text-[11px] text-slate-400">申込番号 {app.appNo}</span>
        {cancellable && (
          <Button
            size="sm"
            variant="ghost"
            className="-mr-2 text-red-600 hover:bg-red-50"
            onClick={async () => {
              if (await confirm({ title: "この申込を取り消しますか？", message: `${ev?.name} ${formatDate(day?.date, true)}${app.couponId ? "\n利用予定の無料出店券はお手元に戻ります。" : ""}`, confirmLabel: "取り消す", danger: true }))
                run(cancelApplicationByVendor, { applicationId: app.id, memberId: member.id }, "申込を取り消しました");
            }}
          >
            申込を取り消す
          </Button>
        )}
      </div>
    </article>
  );
}

export function ApplicationsTab({ member, goApply }: { member: Member; goApply: () => void }) {
  const db = useDB();
  const t = today(db);
  const { upcoming } = useMemberApps(member);
  if (upcoming.length === 0) {
    return (
      <div className="rounded-2xl bg-white ring-1 ring-slate-200">
        <Empty icon={<ClipboardList size={36} />}>
          <p>現在お申込み中のイベントはありません。</p>
          <Button variant="line" className="mt-3" onClick={goApply}>
            <CalendarPlus size={18} aria-hidden />
            出店を申し込む
          </Button>
        </Empty>
      </div>
    );
  }
  return (
    <div className="space-y-3">
      {upcoming.map(({ a, date }) => (
        <AppCard key={a.id} app={a} member={member} cancellable={date > t} />
      ))}
    </div>
  );
}

const STAMP_KIND: Record<StampKind, string> = {
  attendance: "出店",
  attendance_revoked: "出店の取消",
  reward_issued: "無料出店券に交換",
  manual: "運営による修正",
  migration: "紙の会員証から移行",
  rejoin_reset: "再入会",
};

export function HistoryTab({ member }: { member: Member }) {
  const db = useDB();
  const { past } = useMemberApps(member);
  const [view, setView] = useState<"apps" | "stamps">("apps");
  const stamps = db.stamps.filter((s) => s.memberId === member.id).reverse();
  return (
    <div>
      <div role="tablist" aria-label="履歴の種類" className="mb-4 grid grid-cols-2 rounded-xl bg-slate-200/70 p-1">
        {(
          [
            ["apps", "出店・申込"],
            ["stamps", "スタンプ"],
          ] as const
        ).map(([k, label]) => (
          <button
            key={k}
            role="tab"
            aria-selected={view === k}
            onClick={() => setView(k)}
            className={cx("h-10 rounded-lg text-sm font-bold transition-colors", view === k ? "bg-white text-slate-900 shadow-sm" : "text-slate-500")}
          >
            {label}
          </button>
        ))}
      </div>

      {view === "apps" ? (
        past.length === 0 ? (
          <div className="rounded-2xl bg-white ring-1 ring-slate-200">
            <Empty icon={<History size={36} />}>履歴はまだありません。</Empty>
          </div>
        ) : (
          <div className="space-y-3">
            {past.map(({ a }) => (
              <AppCard key={a.id} app={a} member={member} />
            ))}
          </div>
        )
      ) : (
        <ul className="divide-y divide-slate-100 overflow-hidden rounded-2xl bg-white ring-1 ring-slate-200">
          {stamps.map((s) => (
            <li key={s.id} className="flex items-center justify-between gap-3 px-4 py-3">
              <div className="min-w-0">
                <p className="text-sm font-bold">{STAMP_KIND[s.kind]}</p>
                <p className="truncate text-xs text-slate-500">{s.note}</p>
                <p className="text-[11px] tabular-nums text-slate-400">{formatDateTime(s.at)}</p>
              </div>
              <span className={cx("shrink-0 rounded-full px-2.5 py-1 text-sm font-bold tabular-nums", s.delta > 0 ? "bg-emerald-50 text-emerald-700" : "bg-slate-100 text-slate-500")}>
                {s.delta > 0 ? `+${s.delta}` : s.delta}
              </span>
            </li>
          ))}
          {stamps.length === 0 && <Empty>スタンプ履歴はまだありません。</Empty>}
        </ul>
      )}
    </div>
  );
}

export function NewsTab({ member }: { member: Member }) {
  const db = useDB();
  const msgs = db.notifications.filter((n) => n.memberId === member.id);
  return (
    <div className="space-y-4">
      <p className="rounded-xl bg-white/70 px-3 py-2 text-center text-xs text-slate-500 ring-1 ring-slate-200">実際の運用では、LINEのトークにメッセージとして届きます</p>
      {msgs.length === 0 && <Empty icon={<Bell size={36} />}>お知らせはまだありません。</Empty>}
      {msgs.map((m) => (
        <div key={m.id} className="flex gap-2.5">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#06C755] text-[10px] font-bold text-white" aria-hidden>
            TMC
          </div>
          <div className="min-w-0 flex-1">
            <p className="mb-1 text-[11px] font-semibold text-slate-500">TMCマルシェ</p>
            <div className="max-w-[85%] rounded-2xl rounded-tl-md bg-white px-3.5 py-3 text-sm leading-relaxed shadow-sm ring-1 ring-slate-200">
              <p className="font-bold">{m.title}</p>
              <p className="mt-1 whitespace-pre-line text-slate-700">{m.body}</p>
            </div>
            <p className="mt-1 text-[11px] tabular-nums text-slate-400">{formatDateTime(m.at)}</p>
          </div>
        </div>
      ))}
    </div>
  );
}
