"use client";

import { ClipboardList, Search } from "lucide-react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import { setApplicationStatus, setPayment } from "@/domain/actions";
import { formatDate, formatDateTime, formatShortDate, yen } from "@/domain/dates";
import { APP_STATUS_LABEL, PAYMENT_LABEL, boothUsage, eventDateOf, eventOf, memberOf } from "@/domain/rules";
import type { Application, ApplicationStatus, DB, Member } from "@/domain/types";
import { AttendanceBadge, PaymentBadge } from "@/components/status";
import { useToast } from "@/components/toast";
import { Button, Card, Checkbox, Chips, Empty, Input, Select, Table, Td } from "@/components/ui";
import { useDB } from "@/lib/store";
import { CsvButton, PageHeader, Responsive, useAdminRun } from "../shared";

export default function ApplicationsPage() {
  return (
    <Suspense>
      <Applications />
    </Suspense>
  );
}

type StatusFilter = ApplicationStatus | "active";

function booths(db: DB, a: Application) {
  const ev = eventOf(db, a.eventId);
  return a.items.map((it) => `${ev?.boothTypes.find((b) => b.id === it.boothTypeId)?.name}×${it.qty}`).join("、");
}

function Applications() {
  const db = useDB();
  const run = useAdminRun();
  const toast = useToast();
  const params = useSearchParams();
  const [dateId, setDateId] = useState(params.get("date") ?? "");
  const [status, setStatus] = useState<StatusFilter>((params.get("status") as StatusFilter) || "active");
  const [payment, setPaymentFilter] = useState(params.get("payment") ?? "");
  const [q, setQ] = useState("");
  const [selected, setSelected] = useState<Set<string>>(new Set());

  const dateOptions = db.events.flatMap((e) => e.dates.map((d) => ({ e, d }))).sort((a, b) => b.d.date.localeCompare(a.d.date));

  const needle = q.trim().toLowerCase();
  const base = db.applications
    .map((a) => ({ a, m: memberOf(db, a.memberId), ev: eventOf(db, a.eventId), date: eventDateOf(db, a)?.date ?? "" }))
    .filter(({ a, m }) => {
      if (dateId && a.eventDateId !== dateId) return false;
      if (payment && a.payment.status !== payment) return false;
      if (needle && !(m && [m.memberNo, m.name, m.kana, m.shopName, a.appNo].some((v) => v.toLowerCase().includes(needle)))) return false;
      return true;
    });
  const matches = (a: Application, s: StatusFilter) => (s === "active" ? a.status !== "cancelled" && a.status !== "rejected" : a.status === s);
  const rows = base.filter(({ a }) => matches(a, status)).sort((x, y) => y.date.localeCompare(x.date) || x.a.appNo.localeCompare(y.a.appNo));
  const chips = [
    { value: "active" as StatusFilter, label: "有効な申込", count: base.filter(({ a }) => matches(a, "active")).length },
    ...(Object.keys(APP_STATUS_LABEL) as ApplicationStatus[]).map((s) => ({ value: s as StatusFilter, label: APP_STATUS_LABEL[s], count: base.filter(({ a }) => a.status === s).length })),
  ];

  const capacity = (() => {
    const o = dateOptions.find((x) => x.d.id === dateId);
    if (!o) return null;
    const used = boothUsage(db, o.e.id, dateId);
    return o.e.boothTypes.map((b) => ({ name: b.name, used: used[b.id] ?? 0, cap: b.capacity }));
  })();

  const toggle = (id: string) => setSelected((s) => (s.has(id) ? new Set([...s].filter((x) => x !== id)) : new Set([...s, id])));
  const bulkAccept = () => {
    let n = 0;
    for (const id of selected) if (run(setApplicationStatus, { applicationId: id, status: "accepted" })) n++;
    setSelected(new Set());
    if (n) toast(`${n}件を受付済みにしました`, "success");
  };

  const statusSelect = (a: Application, className = "") => (
    <Select
      value={a.status}
      onChange={(e) => run(setApplicationStatus, { applicationId: a.id, status: e.target.value as ApplicationStatus }, "受付状況を変更しました")}
      disabled={a.attendance === "attended"}
      aria-label={`${a.appNo}の受付状況`}
      className={className}
    >
      {Object.entries(APP_STATUS_LABEL).map(([k, v]) => (
        <option key={k} value={k}>
          {v}
        </option>
      ))}
    </Select>
  );

  const payButton = (a: Application, size: "sm" | "md" = "sm") =>
    a.payment.status === "free" ? null : (
      <Button
        size={size}
        variant={a.payment.status === "paid" ? "ghost" : "secondary"}
        onClick={() => run(setPayment, { applicationId: a.id, paid: a.payment.status !== "paid" }, a.payment.status === "paid" ? "入金確認を取り消しました" : "入金を確認しました")}
      >
        {a.payment.status === "paid" ? "入金を取消" : "入金を確認"}
      </Button>
    );

  const memberCell = (m?: Member) =>
    m && (
      <Link href={`/admin/members/${m.id}`} className="block min-w-0 hover:underline">
        <span className="block truncate font-semibold">{m.name}</span>
        <span className="block truncate text-xs text-slate-500">
          <span className="font-mono">{m.memberNo}</span>
          {m.shopName && `・${m.shopName}`}
        </span>
      </Link>
    );

  return (
    <>
      <PageHeader title="出店申込" description="受付状況と入金を管理します。変更すると出店者のLINEにお知らせが届きます。" actions={<CsvButton kind="applications" />} />

      <div className="mb-4 space-y-3">
        <div className="grid gap-2 sm:grid-cols-[minmax(0,2fr)_minmax(0,1fr)_minmax(0,2fr)]">
          <Select value={dateId} onChange={(e) => setDateId(e.target.value)} aria-label="開催日で絞り込み">
            <option value="">すべての開催日</option>
            {dateOptions.map(({ e, d }) => (
              <option key={d.id} value={d.id}>
                {formatShortDate(d.date)} {e.name}
              </option>
            ))}
          </Select>
          <Select value={payment} onChange={(e) => setPaymentFilter(e.target.value)} aria-label="入金状況で絞り込み">
            <option value="">入金：すべて</option>
            {Object.entries(PAYMENT_LABEL).map(([k, v]) => (
              <option key={k} value={k}>
                {v}
              </option>
            ))}
          </Select>
          <div className="relative">
            <Search size={18} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" aria-hidden />
            <Input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="会員・屋号・申込番号" className="pl-10" aria-label="申込を検索" />
          </div>
        </div>
        <Chips label="受付状況で絞り込み" value={status} onChange={setStatus} options={chips} />
        {capacity && (
          <div className="flex flex-wrap gap-x-5 gap-y-1 rounded-xl bg-white px-4 py-3 text-xs ring-1 ring-slate-200">
            <span className="font-semibold text-slate-500">枠の使用状況</span>
            {capacity.map((c) => (
              <span key={c.name} className="tabular-nums">
                {c.name} <b className={c.used >= c.cap ? "text-red-600" : "text-slate-900"}>{c.used}</b>/{c.cap}
              </span>
            ))}
          </div>
        )}
      </div>

      {selected.size > 0 && (
        <div className="fixed inset-x-3 bottom-[calc(76px+env(safe-area-inset-bottom))] z-20 flex items-center gap-3 rounded-2xl bg-slate-900 px-4 py-3 text-sm font-semibold text-white shadow-xl md:sticky md:inset-x-auto md:bottom-auto md:top-4 md:mb-4">
          <span className="flex-1">{selected.size}件を選択中</span>
          <Button size="sm" variant="ghost" className="text-white/80 hover:bg-white/10" onClick={() => setSelected(new Set())}>
            解除
          </Button>
          <Button size="sm" variant="secondary" onClick={bulkAccept}>
            まとめて受付
          </Button>
        </div>
      )}

      <Card flush>
        {rows.length === 0 ? (
          <Empty icon={<ClipboardList size={32} />}>該当する申込はありません。</Empty>
        ) : (
          <Responsive
            phone={
              <ul className="divide-y divide-slate-100">
                {rows.map(({ a, m, ev, date }) => (
                  <li key={a.id} className="space-y-3 px-4 py-4">
                    <div className="flex items-start gap-3">
                      {a.status === "submitted" && (
                        <div className="-my-2 -ml-1">
                          <Checkbox checked={selected.has(a.id)} onChange={() => toggle(a.id)} label={<span className="sr-only">{a.appNo}を選択</span>} />
                        </div>
                      )}
                      <div className="min-w-0 flex-1">{memberCell(m)}</div>
                      <div className="shrink-0 text-right">
                        <p className="text-sm font-bold tabular-nums">{yen(a.amount)}</p>
                        {a.couponId && <p className="text-[11px] font-semibold text-violet-700">無料券利用</p>}
                      </div>
                    </div>
                    <div className="rounded-xl bg-slate-50 px-3 py-2.5 text-[13px]">
                      <p className="font-semibold">
                        <span className="tabular-nums">{formatDate(date, true)}</span>
                        <span className="ml-2 font-normal text-slate-600">{ev?.name}</span>
                      </p>
                      <p className="mt-0.5 text-slate-600">{booths(db, a)}</p>
                      {a.note && <p className="mt-1 text-amber-800">連絡：{a.note}</p>}
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      {statusSelect(a)}
                      <div className="flex items-center justify-end gap-2">
                        <PaymentBadge status={a.payment.status} />
                        {payButton(a)}
                      </div>
                    </div>
                    <div className="flex items-center justify-between text-[11px] text-slate-400">
                      <span className="font-mono">
                        {a.appNo}・{formatDateTime(a.createdAt)}
                      </span>
                      <AttendanceBadge status={a.attendance} />
                    </div>
                  </li>
                ))}
              </ul>
            }
            desktop={
              <Table head={["", "申込", "開催日・イベント", "会員", "ブース・金額", "受付状況", "入金", "出店実績"]}>
                {rows.map(({ a, m, ev, date }) => (
                  <tr key={a.id}>
                    <Td className="w-10">
                      {a.status === "submitted" && <Checkbox checked={selected.has(a.id)} onChange={() => toggle(a.id)} label={<span className="sr-only">{a.appNo}を選択</span>} />}
                    </Td>
                    <Td>
                      <p className="font-mono text-xs">{a.appNo}</p>
                      <p className="whitespace-nowrap text-[11px] tabular-nums text-slate-400">{formatDateTime(a.createdAt)}</p>
                    </Td>
                    <Td>
                      <p className="whitespace-nowrap tabular-nums">{formatDate(date, true)}</p>
                      <p className="whitespace-nowrap text-xs text-slate-500">{ev?.name}</p>
                    </Td>
                    <Td className="max-w-44">{memberCell(m)}</Td>
                    <Td className="max-w-56">
                      <p className="text-xs leading-relaxed">{booths(db, a)}</p>
                      <p className="text-xs font-semibold tabular-nums">
                        {yen(a.amount)}
                        {a.couponId && <span className="ml-1.5 text-violet-700">無料券利用</span>}
                      </p>
                      {a.note && <p className="mt-1 text-xs text-amber-800">連絡：{a.note}</p>}
                    </Td>
                    <Td>{statusSelect(a, "w-36")}</Td>
                    <Td>
                      <div className="flex flex-col items-start gap-1">
                        <PaymentBadge status={a.payment.status} />
                        {payButton(a)}
                      </div>
                    </Td>
                    <Td>
                      <AttendanceBadge status={a.attendance} />
                    </Td>
                  </tr>
                ))}
              </Table>
            }
          />
        )}
      </Card>
    </>
  );
}
