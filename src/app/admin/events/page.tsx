"use client";

import { MapPin, Pencil, Plus, Trash2 } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { saveEvent, saveVenue, type EventInput } from "@/domain/actions";
import { addDays, formatDate, formatShortDate, yen } from "@/domain/dates";
import { isActiveApplication, today } from "@/domain/rules";
import type { MarketEvent } from "@/domain/types";
import { Badge, Button, Card, Checkbox, Field, IconButton, Input, Modal, Select, Textarea } from "@/components/ui";
import { useDB } from "@/lib/store";
import { PageHeader, useAdminRun } from "../shared";

export default function EventsPage() {
  const db = useDB();
  const t = today(db);
  const run = useAdminRun();
  const [editing, setEditing] = useState<MarketEvent | "new" | null>(null);
  const [venueEdit, setVenueEdit] = useState<{ id?: string; name: string; address: string } | null>(null);

  const events = [...db.events].sort((a, b) => {
    const pa = (a.dates.at(-1)?.date ?? "") < t;
    const pb = (b.dates.at(-1)?.date ?? "") < t;
    if (pa !== pb) return pa ? 1 : -1; // upcoming first
    return pa ? (b.dates[0]?.date ?? "").localeCompare(a.dates[0]?.date ?? "") : (a.dates[0]?.date ?? "").localeCompare(b.dates[0]?.date ?? "");
  });

  return (
    <>
      <PageHeader
        title="イベント・会場"
        description="開催日ごとに申込を受け付けます。複数日開催も1つのイベントとして登録できます。"
        actions={
          <Button size="sm" onClick={() => setEditing("new")}>
            <Plus size={15} aria-hidden />
            イベントを登録
          </Button>
        }
      />
      <div className="grid gap-6 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <div className="space-y-3">
          {events.map((ev) => {
            const venue = db.venues.find((v) => v.id === ev.venueId);
            const past = (ev.dates.at(-1)?.date ?? "") < t;
            const open = !past && ev.published && ev.applyDeadline >= t;
            const apps = db.applications.filter((a) => a.eventId === ev.id && isActiveApplication(a));
            return (
              <article key={ev.id} className={`rounded-2xl bg-white p-4 ring-1 ring-slate-200 sm:p-5 ${past ? "opacity-75" : ""}`}>
                <div className="flex items-start gap-3">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="text-base font-bold">{ev.name}</h2>
                      {open && <Badge tone="green">受付中</Badge>}
                      {!past && !open && ev.published && <Badge tone="amber">締切済み</Badge>}
                      {!ev.published && <Badge>非公開</Badge>}
                      {past && <Badge>終了</Badge>}
                    </div>
                    <p className="mt-1 flex items-center gap-1 text-xs text-slate-500">
                      <MapPin size={13} className="shrink-0" aria-hidden />
                      <span className="truncate">{venue?.name}</span>
                      <span className="shrink-0">・締切 {formatDate(ev.applyDeadline)}</span>
                    </p>
                  </div>
                  <IconButton label={`${ev.name}を編集`} onClick={() => setEditing(ev)} className="-mr-2 -mt-2">
                    <Pencil size={18} />
                  </IconButton>
                </div>
                <div className="mt-3 flex flex-wrap gap-2">
                  {ev.dates.map((d) => (
                    <Link
                      key={d.id}
                      href={`/admin/applications?date=${d.id}`}
                      className="inline-flex h-9 items-center gap-2 rounded-xl bg-slate-50 px-3 text-sm font-semibold ring-1 ring-inset ring-slate-200 hover:bg-slate-100 sm:h-8"
                    >
                      <span className="tabular-nums">{formatShortDate(d.date)}</span>
                      <span className="text-xs font-normal tabular-nums text-slate-500">{apps.filter((a) => a.eventDateId === d.id).length}件</span>
                    </Link>
                  ))}
                </div>
                <ul className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-600">
                  {ev.boothTypes.map((b) => (
                    <li key={b.id} className="tabular-nums">
                      {b.name} <b className="font-semibold text-slate-800">{yen(b.fee)}</b>・{b.capacity}枠
                    </li>
                  ))}
                </ul>
              </article>
            );
          })}
        </div>

        <Card
          title="会場"
          flush
          className="self-start"
          actions={
            <Button size="sm" variant="secondary" onClick={() => setVenueEdit({ name: "", address: "" })}>
              <Plus size={15} aria-hidden />
              追加
            </Button>
          }
        >
          <ul className="divide-y divide-slate-100">
            {db.venues.map((v) => (
              <li key={v.id} className="flex items-center gap-2 py-2 pl-4 pr-2 sm:pl-5">
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold">{v.name}</p>
                  <p className="truncate text-xs text-slate-500">{v.address}</p>
                </div>
                <IconButton label={`${v.name}を編集`} onClick={() => setVenueEdit({ id: v.id, name: v.name, address: v.address })}>
                  <Pencil size={16} />
                </IconButton>
              </li>
            ))}
          </ul>
        </Card>
      </div>

      {editing && <EventForm event={editing === "new" ? null : editing} onClose={() => setEditing(null)} />}
      <Modal
        open={!!venueEdit}
        title={venueEdit?.id ? "会場を編集" : "会場を追加"}
        onClose={() => setVenueEdit(null)}
        footer={
          <>
            <Button variant="secondary" onClick={() => setVenueEdit(null)}>
              キャンセル
            </Button>
            <Button onClick={() => venueEdit && run(saveVenue, { venueId: venueEdit.id, name: venueEdit.name, address: venueEdit.address }, "会場を保存しました") && setVenueEdit(null)}>保存</Button>
          </>
        }
      >
        {venueEdit && (
          <div className="space-y-4">
            <Field label="会場名">
              <Input value={venueEdit.name} onChange={(e) => setVenueEdit({ ...venueEdit, name: e.target.value })} />
            </Field>
            <Field label="住所">
              <Input value={venueEdit.address} onChange={(e) => setVenueEdit({ ...venueEdit, address: e.target.value })} />
            </Field>
          </div>
        )}
      </Modal>
    </>
  );
}

function EventForm({ event, onClose }: { event: MarketEvent | null; onClose: () => void }) {
  const db = useDB();
  const run = useAdminRun();
  const t = today(db);
  const [f, setF] = useState<EventInput>(
    event
      ? { ...event, dates: event.dates.map((d) => ({ ...d })), boothTypes: event.boothTypes.map((b) => ({ ...b })) }
      : { name: "", venueId: db.venues[0]?.id ?? "", dates: [{ date: addDays(t, 30) }], boothTypes: [{ name: "一般ブース", fee: 3000, capacity: 30 }], applyDeadline: addDays(t, 20), published: true, description: "" },
  );

  return (
    <Modal
      open
      title={event ? "イベントを編集" : "イベントを登録"}
      onClose={onClose}
      wide
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            キャンセル
          </Button>
          <Button onClick={() => run(saveEvent, { eventId: event?.id, input: f }, "イベントを保存しました") && onClose()}>保存</Button>
        </>
      }
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="イベント名" className="sm:col-span-2">
          <Input value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} />
        </Field>
        <Field label="会場">
          <Select value={f.venueId} onChange={(e) => setF({ ...f, venueId: e.target.value })}>
            {db.venues.map((v) => (
              <option key={v.id} value={v.id}>
                {v.name}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="申込締切日">
          <Input type="date" value={f.applyDeadline} onChange={(e) => setF({ ...f, applyDeadline: e.target.value })} />
        </Field>
        <Field label="説明（出店者向け）" className="sm:col-span-2">
          <Textarea rows={2} value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} />
        </Field>
        <div className="sm:col-span-2">
          <Checkbox checked={f.published} onChange={(v) => setF({ ...f, published: v })} label="出店者に公開する（LINEの申込画面に表示）" />
        </div>
      </div>

      <fieldset className="mt-6">
        <legend className="mb-2 text-[13px] font-bold text-slate-700">開催日</legend>
        <div className="grid gap-2 sm:grid-cols-3">
          {f.dates.map((d, i) => (
            <div key={d.id ?? i} className="flex items-center gap-1">
              <Input type="date" value={d.date} onChange={(e) => setF({ ...f, dates: f.dates.map((x, j) => (j === i ? { ...x, date: e.target.value } : x)) })} aria-label={`開催日${i + 1}`} />
              <IconButton label="開催日を削除" disabled={f.dates.length === 1} onClick={() => setF({ ...f, dates: f.dates.filter((_, j) => j !== i) })} className="text-slate-400 hover:text-red-600">
                <Trash2 size={17} />
              </IconButton>
            </div>
          ))}
        </div>
        <Button size="sm" variant="secondary" className="mt-2" onClick={() => setF({ ...f, dates: [...f.dates, { date: f.dates.at(-1) ? addDays(f.dates.at(-1)!.date, 1) : t }] })}>
          <Plus size={15} aria-hidden />
          開催日を追加
        </Button>
      </fieldset>

      <fieldset className="mt-6">
        <legend className="mb-2 text-[13px] font-bold text-slate-700">ブース区分（開催日ごとの枠数）</legend>
        <div className="space-y-3">
          {f.boothTypes.map((b, i) => {
            const upd = (patch: Partial<typeof b>) => setF({ ...f, boothTypes: f.boothTypes.map((x, j) => (j === i ? { ...x, ...patch } : x)) });
            return (
              <div key={b.id ?? i} className="grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto] items-center gap-2 rounded-xl bg-slate-50 p-3 sm:grid-cols-[minmax(0,2fr)_8rem_6rem_auto] sm:bg-transparent sm:p-0">
                <Input placeholder="区分名" value={b.name} onChange={(e) => upd({ name: e.target.value })} className="col-span-2 sm:col-span-1" aria-label="区分名" />
                <IconButton label="ブース区分を削除" disabled={f.boothTypes.length === 1} onClick={() => setF({ ...f, boothTypes: f.boothTypes.filter((_, j) => j !== i) })} className="text-slate-400 hover:text-red-600 sm:order-last">
                  <Trash2 size={17} />
                </IconButton>
                <label className="relative">
                  <Input type="number" inputMode="numeric" min={0} value={b.fee} onChange={(e) => upd({ fee: Number(e.target.value) })} className="pr-9" aria-label="出店料" />
                  <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-sm text-slate-500">円</span>
                </label>
                <label className="relative">
                  <Input type="number" inputMode="numeric" min={1} value={b.capacity} onChange={(e) => upd({ capacity: Number(e.target.value) })} className="pr-9" aria-label="枠数" />
                  <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-sm text-slate-500">枠</span>
                </label>
              </div>
            );
          })}
        </div>
        <Button size="sm" variant="secondary" className="mt-3" onClick={() => setF({ ...f, boothTypes: [...f.boothTypes, { name: "", fee: 3000, capacity: 10 }] })}>
          <Plus size={15} aria-hidden />
          ブース区分を追加
        </Button>
      </fieldset>
    </Modal>
  );
}
