"use client";

import { Gift } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { setCouponStatus } from "@/domain/actions";
import { formatDate } from "@/domain/dates";
import { eventDateOf, eventOf, memberOf } from "@/domain/rules";
import type { Coupon, CouponStatus } from "@/domain/types";
import { Badge, Button, Card, Chips, Empty, Table, Td, useConfirm } from "@/components/ui";
import { useDB } from "@/lib/store";
import { CsvButton, PageHeader, Responsive, useAdminRun } from "../shared";

type Filter = CouponStatus | "all";

export default function CouponsPage() {
  const db = useDB();
  const run = useAdminRun();
  const confirm = useConfirm();
  const [filter, setFilter] = useState<Filter>("issued");
  const rows = db.coupons.filter((c) => filter === "all" || c.status === filter).sort((a, b) => b.issuedAt.localeCompare(a.issuedAt));
  const count = (s: Filter) => (s === "all" ? db.coupons.length : db.coupons.filter((c) => c.status === s).length);

  const usedFor = (c: Coupon) => {
    const app = c.applicationId ? db.applications.find((a) => a.id === c.applicationId) : undefined;
    return app ? `${eventOf(db, app.eventId)?.name} ${formatDate(eventDateOf(db, app)?.date)}` : null;
  };
  const statusBadge = (c: Coupon) => (
    <Badge tone={c.status === "issued" ? "violet" : c.status === "used" ? "green" : "gray"}>
      {c.status === "issued" ? (c.applicationId ? "申込で利用予定" : "未使用") : c.status === "used" ? "利用済み" : "無効"}
    </Badge>
  );
  const action = (c: Coupon) =>
    c.status === "issued" ? (
      <Button
        size="sm"
        variant="ghost"
        onClick={async () => {
          if (await confirm({ title: `${c.code} を無効にしますか？`, message: "申込に使われている場合は、その申込の出店料が通常料金に戻ります。", confirmLabel: "無効にする", danger: true }))
            run(setCouponStatus, { couponId: c.id, status: "void", note: "" }, "無効にしました");
        }}
      >
        無効にする
      </Button>
    ) : c.status === "void" ? (
      <Button size="sm" variant="ghost" onClick={() => run(setCouponStatus, { couponId: c.id, status: "issued", note: "無効を取消" }, "未使用に戻しました")}>
        未使用に戻す
      </Button>
    ) : null;

  return (
    <>
      <PageHeader title="無料出店券" description={`スタンプ${db.settings.stampsForReward}個で自動発行されます。会員の詳細画面から手動発行もできます。`} actions={<CsvButton kind="coupons" />} />
      <div className="mb-4">
        <Chips
          label="状態で絞り込み"
          value={filter}
          onChange={setFilter}
          options={[
            { value: "issued", label: "未使用", count: count("issued") },
            { value: "used", label: "利用済み", count: count("used") },
            { value: "void", label: "無効", count: count("void") },
            { value: "all", label: "すべて", count: count("all") },
          ]}
        />
      </div>
      <Card flush>
        {rows.length === 0 ? (
          <Empty icon={<Gift size={32} />}>該当する券はありません。</Empty>
        ) : (
          <Responsive
            phone={
              <ul className="divide-y divide-slate-100">
                {rows.map((c) => {
                  const m = memberOf(db, c.memberId);
                  return (
                    <li key={c.id} className="px-4 py-3.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono text-sm font-bold">{c.code}</span>
                        {statusBadge(c)}
                      </div>
                      {m && (
                        <Link href={`/admin/members/${m.id}`} className="mt-1 block truncate text-sm font-semibold hover:underline">
                          {m.name}
                          <span className="ml-1.5 font-mono text-xs font-normal text-slate-500">{m.memberNo}</span>
                        </Link>
                      )}
                      <p className="mt-0.5 text-xs text-slate-500">
                        {formatDate(c.issuedAt)}発行・{c.source === "reward" ? "自動" : "手動"}（{c.note}）
                      </p>
                      {usedFor(c) && <p className="mt-0.5 text-xs text-slate-600">利用先：{usedFor(c)}</p>}
                      {action(c) && <div className="mt-2 -ml-2">{action(c)}</div>}
                    </li>
                  );
                })}
              </ul>
            }
            desktop={
              <Table head={["券番号", "会員", "発行日・理由", "状態", "利用先", ""]}>
                {rows.map((c) => {
                  const m = memberOf(db, c.memberId);
                  return (
                    <tr key={c.id}>
                      <Td className="font-mono text-xs font-semibold">{c.code}</Td>
                      <Td>
                        {m && (
                          <Link href={`/admin/members/${m.id}`} className="hover:underline">
                            <p className="font-semibold">{m.name}</p>
                            <p className="font-mono text-xs text-slate-500">{m.memberNo}</p>
                          </Link>
                        )}
                      </Td>
                      <Td>
                        <p className="tabular-nums">{formatDate(c.issuedAt)}</p>
                        <p className="text-xs text-slate-500">
                          {c.source === "reward" ? "自動" : "手動"}・{c.note}
                        </p>
                      </Td>
                      <Td>{statusBadge(c)}</Td>
                      <Td className="text-xs">{usedFor(c) ?? "—"}</Td>
                      <Td className="text-right">{action(c)}</Td>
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
