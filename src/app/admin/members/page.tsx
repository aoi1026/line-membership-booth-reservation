"use client";

import { Plus, Search, Users } from "lucide-react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import { registerMember, type RegisterArgs } from "@/domain/actions";
import { formatDate } from "@/domain/dates";
import { MEMBER_STATUS_LABEL, expiresAt, lastAttendedDate, memberStatus, stampBalance, type MemberStatus } from "@/domain/rules";
import { MemberStatusBadge } from "@/components/status";
import { Button, Card, Checkbox, Chips, Empty, Field, Input, ListLink, Modal, Table, Td } from "@/components/ui";
import { useDB } from "@/lib/store";
import { CsvButton, PageHeader, Responsive, useAdminRun } from "../shared";

export default function MembersPage() {
  return (
    <Suspense>
      <Members />
    </Suspense>
  );
}

type Filter = MemberStatus | "all";

function Members() {
  const db = useDB();
  const router = useRouter();
  const params = useSearchParams();
  const [q, setQ] = useState("");
  const [status, setStatus] = useState<Filter>((params.get("status") as Filter) || "all");
  const [adding, setAdding] = useState(false);

  const all = db.members.map((m) => ({ m, s: memberStatus(db, m) }));
  const needle = q.trim().toLowerCase().replace(/[-\s]/g, "");
  const rows = all
    .filter(({ m, s }) => {
      if (status !== "all" && s !== status) return false;
      if (!needle) return true;
      return [m.memberNo, m.name, m.kana, m.shopName, m.phone].some((v) => v.toLowerCase().replace(/[-\s]/g, "").includes(needle));
    })
    .sort((a, b) => a.m.memberNo.localeCompare(b.m.memberNo));

  const chips = [
    { value: "all" as Filter, label: "すべて", count: all.length },
    ...(Object.keys(MEMBER_STATUS_LABEL) as MemberStatus[]).map((s) => ({ value: s as Filter, label: MEMBER_STATUS_LABEL[s], count: all.filter((x) => x.s === s).length })),
  ];

  return (
    <>
      <PageHeader
        title="会員"
        description={`${db.members.length}名が登録されています`}
        actions={
          <>
            <CsvButton kind="members" />
            <Button size="sm" onClick={() => setAdding(true)}>
              <Plus size={15} aria-hidden />
              会員を追加
            </Button>
          </>
        }
      />

      <div className="mb-4 space-y-3">
        <div className="relative">
          <Search size={18} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" aria-hidden />
          <Input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="会員番号・氏名・フリガナ・屋号・電話番号" className="pl-10" aria-label="会員を検索" />
        </div>
        <Chips label="状態で絞り込み" value={status} onChange={setStatus} options={chips} />
      </div>

      <Card flush>
        {rows.length === 0 ? (
          <Empty icon={<Users size={32} />}>該当する会員はいません。</Empty>
        ) : (
          <Responsive
            phone={
              <ul className="divide-y divide-slate-100">
                {rows.map(({ m, s }) => (
                  <li key={m.id}>
                    <ListLink href={`/admin/members/${m.id}`}>
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <p className="truncate text-[15px] font-semibold">{m.name}</p>
                          <p className="truncate text-xs text-slate-500">
                            <span className="font-mono">{m.memberNo}</span>
                            {m.shopName && `・${m.shopName}`}
                          </p>
                        </div>
                        <MemberStatusBadge status={s} />
                      </div>
                      <p className="mt-1.5 flex gap-4 text-xs tabular-nums text-slate-600">
                        <span>
                          スタンプ <b className="text-slate-900">{stampBalance(db, m.id)}</b>
                        </span>
                        <span>期限 {formatDate(expiresAt(db, m))}</span>
                        {!m.lineUserId && <span className="text-slate-400">LINE未連携</span>}
                      </p>
                    </ListLink>
                  </li>
                ))}
              </ul>
            }
            desktop={
              <Table head={["会員番号", "氏名・屋号", "電話番号", "状態", "スタンプ", "有効期限", "最終出店日", "LINE"]}>
                {rows.map(({ m, s }) => (
                  <tr key={m.id} className="cursor-pointer transition-colors hover:bg-slate-50" onClick={() => router.push(`/admin/members/${m.id}`)}>
                    <Td className="font-mono text-xs">
                      <Link href={`/admin/members/${m.id}`} onClick={(e) => e.stopPropagation()}>
                        {m.memberNo}
                      </Link>
                    </Td>
                    <Td>
                      <p className="font-semibold">{m.name}</p>
                      <p className="text-xs text-slate-500">{m.shopName}</p>
                    </Td>
                    <Td className="whitespace-nowrap tabular-nums">{m.phone}</Td>
                    <Td>
                      <MemberStatusBadge status={s} />
                    </Td>
                    <Td className="tabular-nums">{stampBalance(db, m.id)}</Td>
                    <Td className="whitespace-nowrap tabular-nums">{formatDate(expiresAt(db, m))}</Td>
                    <Td className="whitespace-nowrap tabular-nums">{formatDate(lastAttendedDate(db, m))}</Td>
                    <Td className="whitespace-nowrap">{m.lineUserId ? "連携済み" : <span className="text-slate-400">未連携</span>}</Td>
                  </tr>
                ))}
              </Table>
            }
          />
        )}
      </Card>
      <AddMemberModal open={adding} onClose={() => setAdding(false)} />
    </>
  );
}

function AddMemberModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const run = useAdminRun();
  const blank = { name: "", kana: "", shopName: "", phone: "", memberNo: "", joinFeePaid: true, migrate: false, migratedStamps: "0", migratedLastAttendedAt: "", note: "" };
  const [f, setF] = useState(blank);
  const text = (k: keyof typeof blank) => (e: React.ChangeEvent<HTMLInputElement>) => setF({ ...f, [k]: e.target.value });

  const submit = () => {
    const args: RegisterArgs = { name: f.name, kana: f.kana, shopName: f.shopName, phone: f.phone, joinFeePaid: f.joinFeePaid, note: f.note };
    if (f.migrate) {
      args.memberNo = f.memberNo || undefined;
      args.migratedStamps = Number(f.migratedStamps) || 0;
      args.migratedLastAttendedAt = f.migratedLastAttendedAt || null;
    }
    if (run(registerMember, args, "会員を登録しました")) {
      setF(blank);
      onClose();
    }
  };

  return (
    <Modal
      open={open}
      title="会員を追加"
      onClose={onClose}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            キャンセル
          </Button>
          <Button onClick={submit}>登録する</Button>
        </>
      }
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="氏名（必須）">
          <Input value={f.name} onChange={text("name")} autoComplete="off" />
        </Field>
        <Field label="フリガナ（必須）">
          <Input value={f.kana} onChange={text("kana")} />
        </Field>
        <Field label="屋号・店名">
          <Input value={f.shopName} onChange={text("shopName")} />
        </Field>
        <Field label="電話番号（必須）">
          <Input value={f.phone} onChange={text("phone")} inputMode="tel" />
        </Field>
      </div>
      <div className="mt-3">
        <Checkbox checked={f.joinFeePaid} onChange={(v) => setF({ ...f, joinFeePaid: v })} label="入会金を受領済み" />
        <Checkbox checked={f.migrate} onChange={(v) => setF({ ...f, migrate: v })} label="紙の会員証から移行する" />
      </div>
      {f.migrate && (
        <div className="mt-2 grid gap-4 rounded-xl bg-slate-50 p-4 sm:grid-cols-3">
          <Field label="会員番号" hint="空欄なら自動で採番">
            <Input value={f.memberNo} onChange={text("memberNo")} autoCapitalize="characters" />
          </Field>
          <Field label="現在のスタンプ数">
            <Input type="number" inputMode="numeric" min={0} value={f.migratedStamps} onChange={text("migratedStamps")} />
          </Field>
          <Field label="最終出店日">
            <Input type="date" value={f.migratedLastAttendedAt} onChange={text("migratedLastAttendedAt")} />
          </Field>
        </div>
      )}
      <Field label="メモ（運営のみ）" className="mt-4">
        <Input value={f.note} onChange={text("note")} />
      </Field>
      <p className="mt-3 text-xs leading-relaxed text-slate-500">本番では、既存会員の一覧をCSVでまとめて登録する機能もご用意します。</p>
    </Modal>
  );
}
