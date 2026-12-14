"use client";

import { CheckCircle2, ClipboardCheck, QrCode } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { setAttendance } from "@/domain/actions";
import { formatDate, formatShortDate } from "@/domain/dates";
import { eventOf, memberOf, stampBalance, today } from "@/domain/rules";
import type { Application, AttendanceStatus } from "@/domain/types";
import { AttendanceBadge, PaymentBadge } from "@/components/status";
import { useToast } from "@/components/toast";
import { Button, Card, Empty, Input, Select, Table, Td, cx } from "@/components/ui";
import { getDB, useDB } from "@/lib/store";
import { PageHeader, Responsive, useAdminRun } from "../shared";

export default function CheckinPage() {
  const db = useDB();
  const run = useAdminRun();
  const toast = useToast();
  const t = today(db);
  const dates = db.events
    .flatMap((e) => e.dates.filter((d) => d.date <= t).map((d) => ({ e, d })))
    .sort((a, b) => b.d.date.localeCompare(a.d.date));
  const [dateId, setDateId] = useState(dates[0]?.d.id ?? "");
  const [code, setCode] = useState("");

  const current = dates.find((x) => x.d.id === dateId);
  const apps = db.applications
    .filter((a) => a.eventDateId === dateId && a.status === "accepted")
    .sort((a, b) => Number(a.attendance === "attended") - Number(b.attendance === "attended") || (memberOf(db, a.memberId)?.kana ?? "").localeCompare(memberOf(db, b.memberId)?.kana ?? ""));
  const attended = apps.filter((a) => a.attendance === "attended").length;
  const pct = apps.length ? Math.round((attended / apps.length) * 100) : 0;

  const mark = (id: string, attendance: AttendanceStatus) => {
    const app = db.applications.find((a) => a.id === id)!;
    const m = memberOf(db, app.memberId)!;
    const couponsBefore = db.coupons.length;
    const ok = run(setAttendance, { applicationId: id, attendance }, attendance === "attended" ? `${m.name}さんを出店済みにしました` : "出店実績を変更しました");
    if (ok && getDB().coupons.length > couponsBefore) {
      toast(`${m.name}さんがスタンプ${db.settings.stampsForReward}個を達成！無料出店券を発行しました`, "success");
    }
  };

  const scan = () => {
    const no = code.trim().toUpperCase();
    const app = apps.find((a) => memberOf(db, a.memberId)?.memberNo === no);
    if (!app) toast(`${no || "会員番号"} の受付済み申込はこの開催日にありません`, "error");
    else if (app.attendance === "attended") toast("すでに出店済みです", "info");
    else mark(app.id, "attended");
    setCode("");
  };

  const booths = (a: Application) => {
    const ev = eventOf(db, a.eventId);
    return a.items.map((it) => `${ev?.boothTypes.find((b) => b.id === it.boothTypeId)?.name}×${it.qty}`).join("、");
  };

  const actions = (a: Application, phone: boolean) => (
    <div className={cx("flex gap-2", phone ? "" : "justify-end")}>
      {a.attendance !== "attended" && (
        <Button size={phone ? "md" : "sm"} variant="success" className={phone ? "flex-1" : ""} onClick={() => mark(a.id, "attended")}>
          <CheckCircle2 size={phone ? 18 : 15} aria-hidden />
          出店済み
        </Button>
      )}
      {a.attendance === "pending" && (
        <Button size={phone ? "md" : "sm"} variant="secondary" onClick={() => mark(a.id, "absent")}>
          欠席
        </Button>
      )}
      {a.attendance !== "pending" && (
        <Button size={phone ? "md" : "sm"} variant="ghost" onClick={() => mark(a.id, "pending")}>
          未確定に戻す
        </Button>
      )}
    </div>
  );

  return (
    <>
      <PageHeader title="当日受付・出店実績" description="「出店済み」にすると、スタンプ付与（1イベント1個）と有効期限の延長が自動で行われます。" />

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)] lg:gap-6">
        <Card>
          <Select value={dateId} onChange={(e) => setDateId(e.target.value)} aria-label="開催日">
            {dates.map(({ e, d }) => (
              <option key={d.id} value={d.id}>
                {formatShortDate(d.date)} {e.name}
                {d.date === t ? "（本日）" : ""}
              </option>
            ))}
          </Select>
          {current && (
            <p className="mt-3 text-sm text-slate-600">
              {formatDate(current.d.date, true)}・{db.venues.find((v) => v.id === current.e.venueId)?.name}
            </p>
          )}
          <div className="mt-4 flex items-end justify-between">
            <p className="text-[32px] font-bold leading-none tabular-nums">
              {attended}
              <span className="text-base font-semibold text-slate-500"> / {apps.length}名</span>
            </p>
            <p className="text-sm font-semibold text-slate-500">出店済み</p>
          </div>
          <div className="mt-3 h-2 overflow-hidden rounded-full bg-slate-100" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label="出店済みの割合">
            <div className="h-full rounded-full bg-emerald-500 transition-all" style={{ width: `${pct}%` }} />
          </div>
        </Card>

        <div className="sticky top-14 z-10 -mx-4 bg-slate-100/95 px-4 py-2 backdrop-blur-md sm:-mx-6 sm:px-6 lg:static lg:m-0 lg:bg-transparent lg:p-0 lg:backdrop-blur-none">
          <Card>
            <form
              className="flex gap-2"
              onSubmit={(e) => {
                e.preventDefault();
                scan();
              }}
            >
              <div className="relative min-w-0 flex-1">
                <QrCode size={18} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" aria-hidden />
                <Input value={code} onChange={(e) => setCode(e.target.value)} placeholder="会員番号（例：TMC-00001）" className="pl-10" autoCapitalize="characters" aria-label="会員番号" />
              </div>
              <Button type="submit">受付</Button>
            </form>
            <p className="mt-2 text-xs leading-relaxed text-slate-500">本番では、スマホのカメラで出店者のLINE会員証のQRコードを読み取ります。デモでは会員番号を入力してください。</p>
          </Card>
        </div>
      </div>

      <Card className="mt-4 lg:mt-6" title="受付済みの出店者" flush>
        {apps.length === 0 ? (
          <Empty icon={<ClipboardCheck size={32} />}>この開催日に受付済みの申込はありません。</Empty>
        ) : (
          <Responsive
            phone={
              <ul className="divide-y divide-slate-100">
                {apps.map((a) => {
                  const m = memberOf(db, a.memberId)!;
                  return (
                    <li key={a.id} className={cx("space-y-3 px-4 py-4", a.attendance === "attended" && "bg-emerald-50/60")}>
                      <div className="flex items-start justify-between gap-3">
                        <Link href={`/admin/members/${m.id}`} className="min-w-0">
                          <p className="truncate text-[15px] font-semibold">{m.name}</p>
                          <p className="truncate text-xs text-slate-500">
                            <span className="font-mono">{m.memberNo}</span>・{m.shopName}
                          </p>
                        </Link>
                        <AttendanceBadge status={a.attendance} />
                      </div>
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-600">
                        <span>{booths(a)}</span>
                        <PaymentBadge status={a.payment.status} />
                        <span className="tabular-nums">スタンプ {stampBalance(db, m.id)}個</span>
                      </div>
                      {actions(a, true)}
                    </li>
                  );
                })}
              </ul>
            }
            desktop={
              <Table head={["会員", "ブース", "入金", "スタンプ", "出店実績", ""]}>
                {apps.map((a) => {
                  const m = memberOf(db, a.memberId)!;
                  return (
                    <tr key={a.id} className={cx(a.attendance === "attended" && "bg-emerald-50/50")}>
                      <Td>
                        <Link href={`/admin/members/${m.id}`} className="hover:underline">
                          <p className="font-semibold">{m.name}</p>
                          <p className="text-xs text-slate-500">
                            <span className="font-mono">{m.memberNo}</span>・{m.shopName}
                          </p>
                        </Link>
                      </Td>
                      <Td className="text-xs">{booths(a)}</Td>
                      <Td>
                        <PaymentBadge status={a.payment.status} />
                      </Td>
                      <Td className="tabular-nums">{stampBalance(db, m.id)}個</Td>
                      <Td>
                        <AttendanceBadge status={a.attendance} />
                      </Td>
                      <Td>{actions(a, false)}</Td>
                    </tr>
                  );
                })}
              </Table>
            }
          />
        )}
      </Card>
    </>
  );
}
