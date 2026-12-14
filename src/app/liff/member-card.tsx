"use client";

import { AlertTriangle, CalendarPlus, CheckCircle2, Gift, Info, Ticket } from "lucide-react";
import { QRCodeSVG } from "qrcode.react";
import type { ReactNode } from "react";
import { rejoin } from "@/domain/actions";
import { diffDays, formatDate, yen } from "@/domain/dates";
import { eventDateOf, eventOf, expiresAt, isActiveApplication, lastAttendedDate, memberStatus, stampBalance, today, vendorProgress } from "@/domain/rules";
import type { Member } from "@/domain/types";
import { Button, cx, useConfirm } from "@/components/ui";
import { useDB, useRun } from "@/lib/store";

const STATUS_PILL = {
  pending: { label: "入会金 確認待ち", cls: "bg-amber-300 text-amber-950" },
  active: { label: "有効", cls: "bg-white/25 text-white" },
  expiring: { label: "期限間近", cls: "bg-amber-300 text-amber-950" },
  expired: { label: "失効", cls: "bg-red-500 text-white" },
};

export function MemberCardTab({ member, goApply }: { member: Member; goApply: () => void }) {
  const db = useDB();
  const run = useRun(`出店者（${member.name}）`);
  const confirm = useConfirm();
  const t = today(db);
  const status = memberStatus(db, member);
  const exp = expiresAt(db, member);
  const balance = stampBalance(db, member.id);
  const n = db.settings.stampsForReward;
  const filled = Math.max(0, db.settings.resetStampsOnReward ? Math.min(balance, n) : balance % n);
  const coupons = db.coupons.filter((c) => c.memberId === member.id && c.status === "issued");
  const daysLeft = diffDays(exp, t);
  const next = db.applications
    .filter((a) => a.memberId === member.id && isActiveApplication(a) && a.attendance === "pending")
    .map((a) => ({ a, date: eventDateOf(db, a)?.date ?? "" }))
    .filter((x) => x.date >= t)
    .sort((x, y) => x.date.localeCompare(y.date))[0];

  return (
    <div className="space-y-4">
      {/* Membership card */}
      <section aria-label="会員証" className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-[#06C755] via-emerald-600 to-teal-700 p-5 text-white shadow-lg shadow-emerald-900/20">
        <div className="pointer-events-none absolute -right-16 -top-20 h-56 w-56 rounded-full bg-white/10" aria-hidden />
        <div className="pointer-events-none absolute -bottom-24 -left-10 h-48 w-48 rounded-full bg-black/5" aria-hidden />
        <div className="relative flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-[11px] font-semibold tracking-wider text-white/80">TMC MARCHÉ MEMBER</p>
            <p className="phrase mt-2 text-[22px] font-bold leading-tight">{member.shopName || member.name}</p>
            {member.shopName && <p className="mt-0.5 text-sm text-white/90">{member.name} 様</p>}
          </div>
          <div className="shrink-0 rounded-xl bg-white p-1.5 shadow-sm">
            <QRCodeSVG value={member.memberNo} size={76} aria-label={`会員番号 ${member.memberNo} のQRコード`} />
          </div>
        </div>
        <dl className="relative mt-6 flex items-end justify-between gap-3">
          <div>
            <dt className="text-[11px] text-white/75">会員番号</dt>
            <dd className="font-mono text-lg font-bold tracking-wider">{member.memberNo}</dd>
          </div>
          <div className="text-right">
            <dt className="text-[11px] text-white/75">有効期限</dt>
            <dd className="text-[15px] font-bold tabular-nums">{formatDate(exp)}</dd>
          </div>
        </dl>
        <span className={cx("relative mt-4 inline-flex h-6 items-center rounded-full px-2.5 text-xs font-bold", STATUS_PILL[status].cls)}>{STATUS_PILL[status].label}</span>
      </section>
      <p className="-mt-1 text-center text-xs text-slate-500">当日の受付で、このQRコードをご提示ください</p>

      {status === "pending" && (
        <Notice tone="amber" title="入会金のご入金をお待ちしています">
          入会金 {yen(db.settings.joinFee)} のご入金を確認後、会員資格が有効になります。出店申込は先に行っていただけます。
        </Notice>
      )}
      {status === "expiring" && (
        <Notice tone="amber" title={`有効期限まであと${daysLeft}日`}>
          期限内にご出店いただくと、出店日から1年間延長されます。
        </Notice>
      )}
      {status === "expired" && (
        <Notice tone="red" title="会員資格が失効しています">
          <p>
            {formatDate(exp)}に失効しました。出店申込には再入会（入会金 {yen(db.settings.joinFee)}）が必要です。
            {db.settings.resetStampsOnRejoin && "スタンプは0個からのスタートになります。"}
          </p>
          <Button
            className="mt-3 w-full"
            variant="line"
            onClick={async () => {
              if (await confirm({ title: "再入会を申し込みますか？", message: `入会金 ${yen(db.settings.joinFee)} のご入金確認後に、会員資格が有効になります。`, confirmLabel: "申し込む" }))
                run(rejoin, { memberId: member.id }, "再入会を受け付けました");
            }}
          >
            再入会を申し込む
          </Button>
        </Notice>
      )}

      {status !== "expired" && (
        <Button variant="line" size="lg" className="w-full" onClick={goApply}>
          <CalendarPlus size={20} aria-hidden />
          出店を申し込む
        </Button>
      )}

      {next && (
        <section className="flex items-center gap-3 rounded-2xl bg-white p-4 ring-1 ring-slate-200">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700">
            <CheckCircle2 size={22} aria-hidden />
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-[11px] font-semibold text-slate-500">次回の出店</p>
            <p className="truncate text-[15px] font-bold">{eventOf(db, next.a.eventId)?.name}</p>
            <p className="text-xs tabular-nums text-slate-600">{formatDate(next.date, true)}</p>
          </div>
          <span className="shrink-0 rounded-full bg-slate-100 px-2.5 py-1 text-xs font-bold text-slate-700">{vendorProgress(next.a)}</span>
        </section>
      )}

      {/* Stamps */}
      <section className="rounded-2xl bg-white p-4 ring-1 ring-slate-200">
        <div className="flex items-baseline justify-between">
          <h2 className="text-base font-bold">スタンプカード</h2>
          <p className="tabular-nums">
            <span className="text-[28px] font-bold leading-none text-emerald-600">{balance}</span>
            <span className="text-sm font-semibold text-slate-400"> / {n}</span>
          </p>
        </div>
        <ol className="mt-4 grid grid-cols-5 gap-2.5 min-[360px]:grid-cols-10 min-[360px]:gap-1.5" aria-label={`スタンプ ${filled}/${n}個`}>
          {Array.from({ length: n }, (_, i) => (
            <li
              key={i}
              className={cx(
                "flex aspect-square items-center justify-center rounded-full text-[10px] font-bold tabular-nums",
                i < filled ? "bg-emerald-500 text-white shadow-sm shadow-emerald-700/30" : "bg-slate-50 text-slate-300 ring-1 ring-inset ring-slate-200",
                i === n - 1 && i >= filled && "bg-violet-50 text-violet-400 ring-violet-200",
              )}
            >
              {i < filled ? "★" : i === n - 1 ? <Gift size={12} aria-hidden /> : i + 1}
            </li>
          ))}
        </ol>
        <div className="mt-4 h-1.5 overflow-hidden rounded-full bg-slate-100" aria-hidden>
          <div className="h-full rounded-full bg-emerald-500 transition-all" style={{ width: `${(filled / n) * 100}%` }} />
        </div>
        <p className="mt-2.5 text-sm font-semibold text-slate-700">{filled >= n ? "特典の発行を準備しています" : `あと${n - filled}個で出店料1回分が無料`}</p>
        <p className="mt-0.5 text-xs text-slate-500">
          出店1回につき1個（複数ブースでも1個）・最終出店日 {formatDate(lastAttendedDate(db, member))}
        </p>
      </section>

      {/* Coupons */}
      <section className="rounded-2xl bg-white p-4 ring-1 ring-slate-200">
        <h2 className="flex items-center gap-2 text-base font-bold">
          <Gift size={18} className="text-violet-600" aria-hidden />
          無料出店券
          {coupons.length > 0 && <span className="rounded-full bg-violet-100 px-2 text-xs font-bold text-violet-700">{coupons.length}枚</span>}
        </h2>
        {coupons.length === 0 ? (
          <p className="mt-2 text-sm text-slate-500">スタンプが{n}個たまると、ここに届きます。</p>
        ) : (
          <ul className="mt-3 space-y-2">
            {coupons.map((c) => (
              <li key={c.id} className="relative flex items-center gap-3 overflow-hidden rounded-xl bg-gradient-to-r from-violet-50 to-fuchsia-50 p-3.5 ring-1 ring-inset ring-violet-200">
                <Ticket className="shrink-0 text-violet-600" size={24} aria-hidden />
                <div className="min-w-0 flex-1">
                  <p className="font-mono text-sm font-bold">{c.code}</p>
                  <p className="truncate text-xs text-slate-600">
                    {formatDate(c.issuedAt)}発行・{c.note}
                  </p>
                </div>
                <span className={cx("shrink-0 rounded-full px-2 py-0.5 text-[11px] font-bold", c.applicationId ? "bg-white text-violet-700" : "bg-violet-600 text-white")}>
                  {c.applicationId ? "利用予定" : "利用できます"}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

export function Notice({ tone, title, children }: { tone: "amber" | "red" | "green" | "blue"; title?: string; children: ReactNode }) {
  const Icon = tone === "blue" ? Info : AlertTriangle;
  return (
    <div
      role={tone === "red" ? "alert" : "status"}
      className={cx(
        "flex gap-3 rounded-2xl p-4 text-sm leading-relaxed ring-1 ring-inset",
        tone === "amber" && "bg-amber-50 text-amber-900 ring-amber-200",
        tone === "red" && "bg-red-50 text-red-900 ring-red-200",
        tone === "green" && "bg-emerald-50 text-emerald-900 ring-emerald-200",
        tone === "blue" && "bg-sky-50 text-sky-900 ring-sky-200",
      )}
    >
      <Icon size={18} className="mt-0.5 shrink-0" aria-hidden />
      <div className="min-w-0 flex-1">
        {title && <p className="font-bold">{title}</p>}
        <div className={title ? "mt-0.5" : ""}>{children}</div>
      </div>
    </div>
  );
}
