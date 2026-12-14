"use client";

import { BellRing, ChevronRight } from "lucide-react";
import Link from "next/link";
import { notifyExpiringMembers } from "@/domain/actions";
import { diffDays, formatDate, formatDateTime, yen } from "@/domain/dates";
import { eventDateOf, expiresAt, memberStatus, today } from "@/domain/rules";
import { Badge, Button, Card, Empty, ListLink, cx, useConfirm } from "@/components/ui";
import { useDB } from "@/lib/store";
import { PageHeader, useAdminRun } from "./shared";

const WEEK = ["日", "月", "火", "水", "木", "金", "土"];

export default function Dashboard() {
  const db = useDB();
  const run = useAdminRun();
  const confirm = useConfirm();
  const t = today(db);
  const statuses = db.members.map((m) => memberStatus(db, m));
  const count = (s: string) => statuses.filter((x) => x === s).length;
  const live = db.applications.filter((a) => a.status !== "cancelled" && a.status !== "rejected");
  const submitted = live.filter((a) => a.status === "submitted").length;
  const unpaid = live.filter((a) => a.status === "accepted" && a.payment.status === "unpaid" && a.attendance === "pending");
  const todayApps = live.filter((a) => eventDateOf(db, a)?.date === t && a.status === "accepted");
  const expiring = db.members.filter((m) => memberStatus(db, m) === "expiring");

  const upcoming = db.events
    .flatMap((e) => e.dates.filter((d) => d.date >= t).map((d) => ({ e, d })))
    .sort((a, b) => a.d.date.localeCompare(b.d.date))
    .slice(0, 6);

  const todo = [
    { label: "受付待ちの申込", value: submitted, unit: "件", href: "/admin/applications?status=submitted", alert: submitted > 0 },
    { label: "未入金（受付済み）", value: unpaid.length, unit: "件", sub: yen(unpaid.reduce((s, a) => s + a.amount, 0)), href: "/admin/applications?payment=unpaid", alert: unpaid.length > 0 },
    { label: "入会金 未確認", value: count("pending"), unit: "名", href: "/admin/members?status=pending", alert: count("pending") > 0 },
    { label: "本日の出店", value: `${todayApps.filter((a) => a.attendance === "attended").length}/${todayApps.length}`, unit: "名", href: "/admin/checkin" },
    { label: "有効な会員", value: count("active") + count("expiring"), unit: "名", href: "/admin/members" },
    { label: "期限まで30日以内", value: count("expiring"), unit: "名", href: "/admin/members?status=expiring", alert: count("expiring") > 0 },
  ];

  return (
    <>
      <PageHeader title="ダッシュボード" description={`${formatDate(t, true)} 時点`} />

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-6">
        {todo.map((s) => (
          <Link
            key={s.label}
            href={s.href}
            className="group flex min-h-28 flex-col rounded-2xl bg-white p-4 ring-1 ring-slate-200 transition hover:ring-slate-400 active:bg-slate-50"
          >
            <span className="flex items-center gap-1.5 text-xs font-semibold text-slate-500">
              {s.alert && <span className="h-2 w-2 rounded-full bg-amber-500" aria-label="対応が必要" />}
              {s.label}
            </span>
            <span className="mt-auto pt-2 text-[28px] font-bold leading-none tabular-nums text-slate-900">
              {s.value}
              <span className="ml-0.5 text-sm font-semibold text-slate-500">{s.unit}</span>
            </span>
            {s.sub && <span className="mt-1 text-xs tabular-nums text-slate-500">{s.sub}</span>}
          </Link>
        ))}
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <Card title="今後の開催日" flush actions={<Link href="/admin/events" className="text-sm font-semibold text-slate-600 hover:underline">すべて</Link>}>
          {upcoming.length === 0 ? (
            <Empty>予定されている開催日はありません。</Empty>
          ) : (
            <ul className="divide-y divide-slate-100">
              {upcoming.map(({ e, d }) => {
                const apps = live.filter((a) => a.eventDateId === d.id);
                const [, m, day] = d.date.split("-").map(Number);
                const w = WEEK[new Date(`${d.date}T00:00:00Z`).getUTCDay()];
                const isToday = d.date === t;
                return (
                  <li key={d.id}>
                    <Link href={`/admin/applications?date=${d.id}`} className="flex items-center gap-4 px-4 py-3 transition-colors hover:bg-slate-50 active:bg-slate-100 sm:px-5">
                      <div className={cx("flex h-12 w-12 shrink-0 flex-col items-center justify-center rounded-xl", isToday ? "bg-emerald-600 text-white" : "bg-slate-100 text-slate-700")}>
                        <span className="text-[10px] font-semibold leading-none">{m}月</span>
                        <span className="text-lg font-bold leading-tight tabular-nums">{day}</span>
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-[15px] font-semibold sm:text-sm">{e.name}</p>
                        <p className="mt-0.5 text-xs text-slate-500">
                          {isToday ? "本日" : `${w}曜日・あと${diffDays(d.date, t)}日`}
                        </p>
                      </div>
                      <div className="flex shrink-0 flex-col items-end gap-1 text-xs">
                        <span className="font-semibold tabular-nums text-slate-700">受付 {apps.filter((a) => a.status === "accepted").length}</span>
                        {apps.some((a) => a.status === "submitted") && <Badge tone="blue">待ち {apps.filter((a) => a.status === "submitted").length}</Badge>}
                      </div>
                      <ChevronRight size={18} className="shrink-0 text-slate-300" aria-hidden />
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
        </Card>

        <Card
          title="期限間近の会員"
          flush
          actions={
            <Button
              size="sm"
              variant="secondary"
              disabled={!expiring.length}
              onClick={async () => {
                const ok = await confirm({
                  title: "期限間近の会員にお知らせ",
                  message: `LINE連携済みの${expiring.filter((m) => m.lineUserId).length}名に、有効期限が近いことをLINEでお知らせします。`,
                  confirmLabel: "送信する",
                });
                if (ok) run(notifyExpiringMembers, {}, "LINEでお知らせしました");
              }}
            >
              <BellRing size={15} aria-hidden />
              LINEで通知
            </Button>
          }
        >
          {expiring.length === 0 ? (
            <Empty>該当する会員はいません。</Empty>
          ) : (
            <ul className="divide-y divide-slate-100">
              {expiring.map((m) => (
                <li key={m.id}>
                  <ListLink href={`/admin/members/${m.id}`}>
                    <div className="flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <p className="truncate text-[15px] font-semibold sm:text-sm">{m.name}</p>
                        <p className="truncate text-xs text-slate-500">
                          {m.memberNo}・{m.shopName}
                        </p>
                      </div>
                      <div className="shrink-0 text-right text-xs">
                        <p className="font-semibold text-amber-700">あと{diffDays(expiresAt(db, m), t)}日</p>
                        <p className="text-slate-500">{m.lineUserId ? "LINE連携済み" : "LINE未連携"}</p>
                      </div>
                    </div>
                  </ListLink>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>

      <Card title="最近の操作" flush className="mt-6" actions={<Link href="/admin/logs" className="text-sm font-semibold text-slate-600 hover:underline">すべて</Link>}>
        <ul className="divide-y divide-slate-100">
          {db.audit.slice(0, 8).map((l) => (
            <li key={l.id} className="flex flex-col gap-0.5 px-4 py-3 sm:flex-row sm:items-baseline sm:gap-4 sm:px-5">
              <span className="shrink-0 text-xs tabular-nums text-slate-500 sm:w-32">{formatDateTime(l.at)}</span>
              <span className="text-sm">
                <span className="font-semibold">{l.action}</span>
                <span className="ml-2 text-slate-600">{l.target}</span>
              </span>
            </li>
          ))}
        </ul>
      </Card>
    </>
  );
}
