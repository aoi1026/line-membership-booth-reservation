"use client";

import { History, Search } from "lucide-react";
import { useState } from "react";
import { formatDateTime } from "@/domain/dates";
import { Button, Card, Empty, Input } from "@/components/ui";
import { useDB } from "@/lib/store";
import { CsvButton, PageHeader } from "../shared";

export default function LogsPage() {
  const db = useDB();
  const [q, setQ] = useState("");
  const [limit, setLimit] = useState(50);
  const needle = q.trim().toLowerCase();
  const rows = db.audit.filter((l) => !needle || [l.actor, l.action, l.target, l.detail].some((v) => v.toLowerCase().includes(needle)));

  return (
    <>
      <PageHeader
        title="操作履歴"
        description="誰が・いつ・何を変更したかを記録しています。記録は削除・編集できません。"
        actions={
          <>
            <CsvButton kind="stamps" label="スタンプ履歴CSV" />
            <CsvButton kind="audit" label="操作履歴CSV" />
          </>
        }
      />
      <div className="relative mb-4">
        <Search size={18} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" aria-hidden />
        <Input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="操作者・操作・対象・内容" className="pl-10" aria-label="操作履歴を検索" />
      </div>
      <Card flush>
        {rows.length === 0 ? (
          <Empty icon={<History size={32} />}>該当する操作はありません。</Empty>
        ) : (
          <ul className="divide-y divide-slate-100">
            {rows.slice(0, limit).map((l) => (
              <li key={l.id} className="grid gap-x-6 gap-y-0.5 px-4 py-3 sm:px-5 md:grid-cols-[8.5rem_10rem_minmax(0,1fr)]">
                <span className="text-xs tabular-nums text-slate-500 md:pt-0.5">{formatDateTime(l.at)}</span>
                <span className="order-last text-xs text-slate-500 md:order-none md:pt-0.5">{l.actor}</span>
                <div className="min-w-0 text-sm">
                  <p>
                    <span className="font-semibold">{l.action}</span>
                    <span className="ml-2 text-slate-700">{l.target}</span>
                  </p>
                  {l.detail && <p className="mt-0.5 break-words text-xs leading-relaxed text-slate-500">{l.detail}</p>}
                </div>
              </li>
            ))}
          </ul>
        )}
        {rows.length > limit && (
          <div className="border-t border-slate-100 p-3 text-center">
            <Button variant="ghost" onClick={() => setLimit(limit + 50)}>
              さらに表示（残り{rows.length - limit}件）
            </Button>
          </div>
        )}
      </Card>
    </>
  );
}
