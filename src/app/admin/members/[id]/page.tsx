"use client";

import { ChevronLeft } from "lucide-react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useState } from "react";
import { adjustStamps, issueManualCoupon, rejoin, setCouponStatus, setExpiryOverride, setJoinFeePaid, updateMember } from "@/domain/actions";
import { formatDate, formatDateTime, yen } from "@/domain/dates";
import { availableCoupons, eventDateOf, eventOf, expiresAt, lastAttendedDate, memberStatus, stampBalance } from "@/domain/rules";
import type { Member, StampKind } from "@/domain/types";
import { AppStatusBadge, AttendanceBadge, MemberStatusBadge, PaymentBadge } from "@/components/status";
import { Badge, Button, Card, Empty, Field, Input, Table, Td, Textarea, useConfirm } from "@/components/ui";
import { useDB } from "@/lib/store";
import { PageHeader, Responsive, useAdminRun } from "../../shared";

export default function MemberDetailPage() {
  const { id } = useParams<{ id: string }>();
  const db = useDB();
  const m = db.members.find((x) => x.id === id);
  if (!m) {
    return (
      <Empty>
        会員が見つかりません。
        <Link href="/admin/members" className="font-semibold underline">
          会員一覧へ
        </Link>
      </Empty>
    );
  }
  return <MemberDetail key={m.id} member={m} />;
}

const STAMP_KIND: Record<StampKind, string> = {
  attendance: "出店",
  attendance_revoked: "出店取消",
  reward_issued: "特典に交換",
  manual: "手動修正",
  migration: "紙の会員証から移行",
  rejoin_reset: "再入会",
};

function MemberDetail({ member: m }: { member: Member }) {
  const db = useDB();
  const run = useAdminRun();
  const confirm = useConfirm();
  const status = memberStatus(db, m);
  const apps = db.applications
    .filter((a) => a.memberId === m.id)
    .sort((a, b) => (eventDateOf(db, b)?.date ?? "").localeCompare(eventDateOf(db, a)?.date ?? ""));
  const stamps = [...db.stamps.filter((s) => s.memberId === m.id)].reverse();
  const coupons = db.coupons.filter((c) => c.memberId === m.id);
  const logs = db.audit.filter((l) => l.target.startsWith(m.memberNo) || l.detail.includes(m.memberNo));

  const [profile, setProfile] = useState({ name: m.name, kana: m.kana, shopName: m.shopName, phone: m.phone, note: m.note });
  const [stampForm, setStampForm] = useState({ delta: "", note: "" });
  const [expForm, setExpForm] = useState({ date: m.expiryOverride ?? "", note: "" });
  const [couponNote, setCouponNote] = useState("");

  return (
    <>
      <Link href="/admin/members" className="-ml-2 mb-2 inline-flex h-9 items-center gap-0.5 rounded-lg pl-1 pr-2 text-sm font-semibold text-slate-500 hover:bg-slate-100">
        <ChevronLeft size={18} aria-hidden />
        会員一覧
      </Link>
      <PageHeader
        title={m.name}
        description={
          <span className="flex flex-wrap items-center gap-x-2 gap-y-1.5">
            <span className="font-mono text-slate-700">{m.memberNo}</span>
            {m.shopName && <span>{m.shopName}</span>}
            <MemberStatusBadge status={status} />
            {m.lineUserId ? <Badge tone="green">LINE：{m.lineDisplayName}</Badge> : <Badge>LINE未連携</Badge>}
          </span>
        }
        actions={
          status === "expired" ? (
            <Button
              onClick={async () => {
                if (await confirm({ title: "再入会の手続き", message: `入会金${yen(db.settings.joinFee)}のご入金確認後に会員資格が有効になります。${db.settings.resetStampsOnRejoin ? "スタンプは0個に戻ります。" : ""}`, confirmLabel: "手続きする" }))
                  run(rejoin, { memberId: m.id }, "再入会の手続きをしました");
              }}
            >
              再入会の手続き
            </Button>
          ) : m.joinFeePaidAt ? (
            <Button variant="secondary" size="sm" onClick={() => run(setJoinFeePaid, { memberId: m.id, paid: false }, "入会金の確認を取り消しました")}>
              入会金の確認を取消
            </Button>
          ) : (
            <Button onClick={() => run(setJoinFeePaid, { memberId: m.id, paid: true }, "入会金の入金を確認しました")}>入会金（{yen(db.settings.joinFee)}）の入金を確認</Button>
          )
        }
      />

      <dl className="mb-6 grid grid-cols-3 divide-x divide-slate-100 rounded-2xl bg-white py-4 text-center ring-1 ring-slate-200">
        {[
          ["スタンプ", `${stampBalance(db, m.id)}個`],
          ["有効期限", formatDate(expiresAt(db, m)).replace(/^\d+年/, "")],
          ["無料出店券", `${availableCoupons(db, m.id).length}枚`],
        ].map(([k, v]) => (
          <div key={k} className="px-2">
            <dt className="text-[11px] font-semibold text-slate-500">{k}</dt>
            <dd className="mt-1 text-lg font-bold tabular-nums sm:text-xl">{v}</dd>
          </div>
        ))}
      </dl>

      <div className="grid gap-6 lg:grid-cols-3">
        <Card title="会員資格">
          <dl className="space-y-2.5 text-sm">
            {[
              ["入会日", formatDate(m.joinedAt)],
              ["入会金確認日", formatDate(m.joinFeePaidAt)],
              ["最終出店日", formatDate(lastAttendedDate(db, m))],
              ["有効期限", formatDate(expiresAt(db, m))],
              ["手動設定の期限", formatDate(m.expiryOverride)],
            ].map(([k, v]) => (
              <div key={k} className="flex justify-between gap-4">
                <dt className="text-slate-500">{k}</dt>
                <dd className="font-semibold tabular-nums">{v}</dd>
              </div>
            ))}
          </dl>
          <div className="mt-5 space-y-3 border-t border-slate-100 pt-5">
            <p className="text-[13px] font-bold text-slate-700">有効期限の手動修正</p>
            <p className="text-xs leading-relaxed text-slate-500">計算上の期限より後の日付のみ有効です。以後の出店でさらに延長されます。</p>
            <Input type="date" value={expForm.date} onChange={(e) => setExpForm({ ...expForm, date: e.target.value })} aria-label="有効期限" />
            <Input placeholder="修正理由（必須）" value={expForm.note} onChange={(e) => setExpForm({ ...expForm, note: e.target.value })} aria-label="修正理由" />
            <div className="flex flex-wrap gap-2">
              <Button size="sm" onClick={() => run(setExpiryOverride, { memberId: m.id, date: expForm.date || null, note: expForm.note }, "有効期限を修正しました") && setExpForm({ ...expForm, note: "" })}>
                保存
              </Button>
              {m.expiryOverride && (
                <Button size="sm" variant="ghost" onClick={() => run(setExpiryOverride, { memberId: m.id, date: null, note: expForm.note || "手動設定を解除" }, "手動設定を解除しました")}>
                  手動設定を解除
                </Button>
              )}
            </div>
          </div>
        </Card>

        <Card title="スタンプ" flush>
          <div className="space-y-3 border-b border-slate-100 p-4 sm:p-5">
            <p className="text-[13px] font-bold text-slate-700">手動修正</p>
            <div className="flex gap-2">
              <Input type="number" inputMode="numeric" placeholder="±数" value={stampForm.delta} onChange={(e) => setStampForm({ ...stampForm, delta: e.target.value })} className="w-24" aria-label="増減する個数" />
              <Input placeholder="修正理由（必須）" value={stampForm.note} onChange={(e) => setStampForm({ ...stampForm, note: e.target.value })} aria-label="修正理由" />
            </div>
            <Button size="sm" onClick={() => run(adjustStamps, { memberId: m.id, delta: Number(stampForm.delta), note: stampForm.note }, "スタンプを修正しました") && setStampForm({ delta: "", note: "" })}>
              反映する
            </Button>
          </div>
          <ul className="max-h-80 divide-y divide-slate-100 overflow-y-auto">
            {stamps.map((s) => (
              <li key={s.id} className="flex items-start justify-between gap-3 px-4 py-3 sm:px-5">
                <div className="min-w-0">
                  <p className="text-sm font-semibold">{STAMP_KIND[s.kind]}</p>
                  {s.note && <p className="truncate text-xs text-slate-600">{s.note}</p>}
                  <p className="text-[11px] tabular-nums text-slate-400">
                    {formatDateTime(s.at)}・{s.actor}
                  </p>
                </div>
                <span className={s.delta > 0 ? "font-bold tabular-nums text-emerald-700" : "font-bold tabular-nums text-slate-500"}>{s.delta > 0 ? `+${s.delta}` : s.delta}</span>
              </li>
            ))}
          </ul>
        </Card>

        <Card title="無料出店券" flush>
          <ul className="divide-y divide-slate-100">
            {coupons.map((c) => (
              <li key={c.id} className="px-4 py-3 sm:px-5">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-sm font-semibold">{c.code}</span>
                  <Badge tone={c.status === "issued" ? "violet" : c.status === "used" ? "green" : "gray"}>
                    {c.status === "issued" ? (c.applicationId ? "申込で利用予定" : "未使用") : c.status === "used" ? `利用済み` : "無効"}
                  </Badge>
                </div>
                <p className="mt-0.5 text-xs text-slate-500">
                  {formatDate(c.issuedAt)}発行・{c.note}
                  {c.usedAt && `・${formatDate(c.usedAt)}利用`}
                </p>
                {c.status === "issued" && (
                  <div className="mt-2 flex gap-2">
                    <Button size="sm" variant="secondary" onClick={() => run(setCouponStatus, { couponId: c.id, status: "used", note: "手動で利用済み" }, "利用済みにしました")}>
                      利用済みにする
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={async () => {
                        if (await confirm({ title: `${c.code} を無効にしますか？`, message: "申込に使われている場合は、その申込の出店料が通常料金に戻ります。", confirmLabel: "無効にする", danger: true }))
                          run(setCouponStatus, { couponId: c.id, status: "void", note: "手動で無効化" }, "無効にしました");
                      }}
                    >
                      無効にする
                    </Button>
                  </div>
                )}
              </li>
            ))}
            {coupons.length === 0 && <Empty>発行された券はありません。</Empty>}
          </ul>
          <div className="space-y-3 border-t border-slate-100 p-4 sm:p-5">
            <Input placeholder="手動発行の理由（必須）" value={couponNote} onChange={(e) => setCouponNote(e.target.value)} aria-label="発行理由" />
            <Button size="sm" variant="secondary" onClick={() => run(issueManualCoupon, { memberId: m.id, note: couponNote }, "無料出店券を発行しました") && setCouponNote("")}>
              無料出店券を手動発行
            </Button>
          </div>
        </Card>
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-3">
        <Card title="出店・申込履歴" flush className="lg:col-span-2">
          {apps.length === 0 ? (
            <Empty>申込はまだありません。</Empty>
          ) : (
            <Responsive
              phone={
                <ul className="divide-y divide-slate-100">
                  {apps.map((a) => (
                    <li key={a.id} className="px-4 py-3">
                      <div className="flex items-baseline justify-between gap-2">
                        <p className="text-sm font-semibold">{eventOf(db, a.eventId)?.name}</p>
                        <p className="shrink-0 text-xs tabular-nums text-slate-500">{formatDate(eventDateOf(db, a)?.date, true)}</p>
                      </div>
                      <div className="mt-2 flex flex-wrap items-center gap-1.5">
                        <AppStatusBadge status={a.status} />
                        <PaymentBadge status={a.payment.status} />
                        <AttendanceBadge status={a.attendance} />
                        <span className="ml-auto text-sm font-semibold tabular-nums">{yen(a.amount)}</span>
                      </div>
                    </li>
                  ))}
                </ul>
              }
              desktop={
                <Table head={["開催日", "イベント", "金額", "受付", "入金", "出店実績"]}>
                  {apps.map((a) => (
                    <tr key={a.id}>
                      <Td className="whitespace-nowrap tabular-nums">{formatDate(eventDateOf(db, a)?.date, true)}</Td>
                      <Td>{eventOf(db, a.eventId)?.name}</Td>
                      <Td className="whitespace-nowrap tabular-nums">{yen(a.amount)}</Td>
                      <Td>
                        <AppStatusBadge status={a.status} />
                      </Td>
                      <Td>
                        <PaymentBadge status={a.payment.status} />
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

        <Card title="会員情報">
          <div className="space-y-4">
            {(
              [
                ["name", "氏名", "text"],
                ["kana", "フリガナ", "text"],
                ["shopName", "屋号・店名", "text"],
                ["phone", "電話番号", "tel"],
              ] as const
            ).map(([k, label, mode]) => (
              <Field key={k} label={label}>
                <Input value={profile[k]} inputMode={mode} onChange={(e) => setProfile({ ...profile, [k]: e.target.value })} />
              </Field>
            ))}
            <Field label="メモ（運営のみ）">
              <Textarea rows={3} value={profile.note} onChange={(e) => setProfile({ ...profile, note: e.target.value })} />
            </Field>
            <Button className="w-full sm:w-auto" onClick={() => run(updateMember, { memberId: m.id, patch: profile }, "会員情報を保存しました")}>
              保存
            </Button>
          </div>
        </Card>
      </div>

      <Card title="この会員の操作履歴" flush className="mt-6">
        {logs.length === 0 ? (
          <Empty>操作履歴はありません。</Empty>
        ) : (
          <ul className="divide-y divide-slate-100">
            {logs.map((l) => (
              <li key={l.id} className="flex flex-col gap-0.5 px-4 py-3 sm:flex-row sm:gap-4 sm:px-5">
                <span className="shrink-0 text-xs tabular-nums text-slate-500 sm:w-32">{formatDateTime(l.at)}</span>
                <div className="min-w-0 text-sm">
                  <p>
                    <span className="font-semibold">{l.action}</span>
                    <span className="ml-2 text-xs text-slate-500">{l.actor}</span>
                  </p>
                  {l.detail && <p className="text-xs leading-relaxed text-slate-600">{l.detail}</p>}
                </div>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </>
  );
}
