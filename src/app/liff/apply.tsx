"use client";

import { CalendarDays, Check, ChevronLeft, ChevronRight, MapPin, Minus, Plus, Ticket } from "lucide-react";
import { useState } from "react";
import { submitApplication } from "@/domain/actions";
import { diffDays, formatDate, yen } from "@/domain/dates";
import { availableCoupons, boothUsage, isActiveApplication, memberStatus, openEventDates, today } from "@/domain/rules";
import type { Member } from "@/domain/types";
import { Button, Empty, Textarea, cx } from "@/components/ui";
import { useDB, useRun } from "@/lib/store";
import { Notice } from "./member-card";

function Steps({ step }: { step: 1 | 2 }) {
  return (
    <ol className="mb-4 flex items-center gap-2 text-xs font-bold" aria-label="申込の手順">
      {["開催日を選ぶ", "内容を入力"].map((label, i) => {
        const n = i + 1;
        const done = n < step;
        const on = n === step;
        return (
          <li key={label} className="flex flex-1 items-center gap-2" aria-current={on ? "step" : undefined}>
            <span className={cx("flex h-6 w-6 shrink-0 items-center justify-center rounded-full", done || on ? "bg-[#06C755] text-white" : "bg-slate-200 text-slate-500")}>
              {done ? <Check size={14} strokeWidth={3} /> : n}
            </span>
            <span className={on ? "text-slate-900" : "text-slate-400"}>{label}</span>
            {i === 0 && <span className="h-px flex-1 bg-slate-200" aria-hidden />}
          </li>
        );
      })}
    </ol>
  );
}

export function ApplyTab({ member, done }: { member: Member; done: () => void }) {
  const db = useDB();
  const run = useRun(`出店者（${member.name}）`);
  const [pick, setPick] = useState<{ eventId: string; dateId: string } | null>(null);
  const [qty, setQty] = useState<Record<string, number>>({});
  const [couponId, setCouponId] = useState<string | null>(null);
  const [note, setNote] = useState("");
  const t = today(db);

  const open = openEventDates(db);
  const applied = new Set(db.applications.filter((a) => a.memberId === member.id && isActiveApplication(a)).map((a) => a.eventDateId));
  const coupons = availableCoupons(db, member.id);

  if (memberStatus(db, member) === "expired") {
    return <Notice tone="red" title="出店申込ができません">会員資格が失効しています。会員証の画面から再入会をお申し込みください。</Notice>;
  }

  if (!pick) {
    const grouped = [...open.reduce((map, o) => map.set(o.event.id, [...(map.get(o.event.id) ?? []), o]), new Map<string, typeof open>()).values()];
    return (
      <div>
        <Steps step={1} />
        {grouped.length === 0 && <Empty icon={<CalendarDays size={32} />}>現在受付中のイベントはありません。</Empty>}
        <div className="space-y-3">
          {grouped.map((dates) => {
            const ev = dates[0].event;
            const venue = db.venues.find((v) => v.id === ev.venueId);
            const left = diffDays(ev.applyDeadline, t);
            return (
              <section key={ev.id} className="overflow-hidden rounded-2xl bg-white ring-1 ring-slate-200">
                <div className="p-4 pb-3">
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="text-base font-bold leading-snug">{ev.name}</h3>
                    <span className={cx("shrink-0 rounded-full px-2 py-0.5 text-[11px] font-bold", left <= 3 ? "bg-red-50 text-red-700" : "bg-slate-100 text-slate-600")}>
                      {left === 0 ? "本日締切" : `締切まで${left}日`}
                    </span>
                  </div>
                  <p className="mt-1 flex items-center gap-1 text-xs text-slate-500">
                    <MapPin size={13} aria-hidden />
                    {venue?.name}
                  </p>
                  {ev.description && <p className="mt-2 text-[13px] leading-relaxed text-slate-600">{ev.description}</p>}
                </div>
                <ul className="divide-y divide-slate-100 border-t border-slate-100">
                  {dates.map(({ date }) => {
                    const already = applied.has(date.id);
                    return (
                      <li key={date.id}>
                        <button
                          disabled={already}
                          onClick={() => {
                            setPick({ eventId: ev.id, dateId: date.id });
                            setQty({});
                            setCouponId(null);
                            setNote("");
                          }}
                          className="flex h-14 w-full items-center justify-between px-4 text-left transition-colors hover:bg-emerald-50/60 active:bg-emerald-50 disabled:bg-slate-50"
                        >
                          <span className={cx("text-[15px] font-bold tabular-nums", already && "text-slate-400")}>{formatDate(date.date, true)}</span>
                          {already ? (
                            <span className="flex items-center gap-1 text-xs font-bold text-emerald-700">
                              <Check size={14} strokeWidth={3} aria-hidden />
                              申込済み
                            </span>
                          ) : (
                            <ChevronRight size={20} className="text-slate-300" aria-hidden />
                          )}
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </section>
            );
          })}
        </div>
      </div>
    );
  }

  const ev = db.events.find((e) => e.id === pick.eventId)!;
  const day = ev.dates.find((d) => d.id === pick.dateId)!;
  const usage = boothUsage(db, ev.id, day.id);
  const chosen = ev.boothTypes.filter((b) => (qty[b.id] ?? 0) > 0);
  const subtotal = chosen.reduce((s, b) => s + b.fee * qty[b.id], 0);
  const discount = couponId && chosen.length ? Math.max(...chosen.map((b) => b.fee)) : 0;

  const submit = () => {
    const ok = run(
      submitApplication,
      { memberId: member.id, eventId: ev.id, eventDateId: day.id, items: chosen.map((b) => ({ boothTypeId: b.id, qty: qty[b.id] })), couponId, note },
      "出店申込を送信しました",
    );
    if (ok) {
      setPick(null);
      done();
    }
  };

  return (
    <div>
      <Steps step={2} />
      <button onClick={() => setPick(null)} className="-ml-2 mb-2 inline-flex h-10 items-center gap-0.5 rounded-lg pl-1 pr-2 text-sm font-bold text-emerald-700 active:bg-emerald-50">
        <ChevronLeft size={18} aria-hidden />
        開催日を選び直す
      </button>

      <div className="space-y-5">
        <section className="rounded-2xl bg-white p-4 ring-1 ring-slate-200">
          <p className="text-base font-bold">{ev.name}</p>
          <p className="mt-1 text-sm tabular-nums text-slate-700">{formatDate(day.date, true)}</p>
          <p className="mt-0.5 flex items-center gap-1 text-xs text-slate-500">
            <MapPin size={13} aria-hidden />
            {db.venues.find((v) => v.id === ev.venueId)?.name}
          </p>
        </section>

        <section>
          <h3 className="mb-2 text-sm font-bold">ブース</h3>
          <ul className="space-y-2">
            {ev.boothTypes.map((b) => {
              const left = b.capacity - (usage[b.id] ?? 0);
              const n = qty[b.id] ?? 0;
              return (
                <li key={b.id} className={cx("flex items-center gap-3 rounded-2xl bg-white p-3 pl-4 ring-1 ring-inset transition-colors", n > 0 ? "ring-2 ring-[#06C755]" : "ring-slate-200")}>
                  <div className="min-w-0 flex-1">
                    <p className="text-[15px] font-bold leading-snug">{b.name}</p>
                    <p className="mt-0.5 text-xs tabular-nums text-slate-500">
                      <b className="text-slate-800">{yen(b.fee)}</b>
                      <span className={cx("ml-2", left <= 0 ? "font-bold text-red-600" : left <= 3 && "font-bold text-amber-700")}>{left > 0 ? `残り${left}枠` : "満枠・キャンセル待ち"}</span>
                    </p>
                  </div>
                  <div className="flex items-center gap-1">
                    <button
                      aria-label={`${b.name}を減らす`}
                      className="flex h-10 w-10 items-center justify-center rounded-full ring-1 ring-inset ring-slate-300 active:bg-slate-100 disabled:opacity-30"
                      disabled={n === 0}
                      onClick={() => setQty({ ...qty, [b.id]: n - 1 })}
                    >
                      <Minus size={16} />
                    </button>
                    <output className="w-8 text-center text-lg font-bold tabular-nums" aria-live="polite">
                      {n}
                    </output>
                    <button
                      aria-label={`${b.name}を増やす`}
                      className="flex h-10 w-10 items-center justify-center rounded-full bg-[#06C755] text-white active:bg-[#049a41] disabled:opacity-30"
                      disabled={n >= 3}
                      onClick={() => setQty({ ...qty, [b.id]: n + 1 })}
                    >
                      <Plus size={16} />
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
          <p className="mt-2 text-xs text-slate-500">複数ブースで出店した場合も、スタンプは1イベントにつき1個です。</p>
        </section>

        {coupons.length > 0 && (
          <section>
            <h3 className="mb-2 text-sm font-bold">無料出店券</h3>
            <div className="space-y-2" role="radiogroup" aria-label="無料出店券">
              {[null, ...coupons].map((c) => {
                const on = couponId === (c?.id ?? null);
                return (
                  <label
                    key={c?.id ?? "none"}
                    className={cx("flex min-h-14 cursor-pointer items-center gap-3 rounded-2xl bg-white px-4 py-3 text-[15px] ring-1 ring-inset", on ? "ring-2 ring-violet-500" : "ring-slate-200")}
                  >
                    <input type="radio" name="coupon" className="h-5 w-5 accent-violet-600" checked={on} onChange={() => setCouponId(c?.id ?? null)} />
                    {c ? (
                      <span className="flex min-w-0 flex-1 items-center gap-2">
                        <Ticket size={18} className="shrink-0 text-violet-600" aria-hidden />
                        <span className="min-w-0">
                          <span className="block font-mono text-sm font-bold">{c.code} を使う</span>
                          <span className="block text-xs text-slate-500">ブース1区画分の出店料が無料</span>
                        </span>
                      </span>
                    ) : (
                      "使わない"
                    )}
                  </label>
                );
              })}
            </div>
          </section>
        )}

        <section>
          <label htmlFor="apply-note" className="mb-2 block text-sm font-bold">
            運営への連絡事項<span className="ml-1 font-normal text-slate-500">（任意）</span>
          </label>
          <Textarea id="apply-note" rows={3} value={note} onChange={(e) => setNote(e.target.value)} placeholder="電源の使用、搬入時間のご希望など" />
        </section>
      </div>

      {/* Sticky footer: total + submit, always reachable with the thumb */}
      <div className="sticky bottom-[calc(65px+env(safe-area-inset-bottom))] z-10 -mx-4 mt-6 border-t border-slate-200 bg-white/95 px-4 pb-3 pt-3 backdrop-blur-md sm:bottom-0 sm:-mb-6 sm:pb-4">
        <div className="mb-2.5 flex items-end justify-between">
          <div className="text-xs text-slate-500">
            お支払い
            {discount > 0 && <span className="ml-2 tabular-nums text-violet-700 line-through decoration-violet-400">{yen(subtotal)}</span>}
          </div>
          <p className="text-2xl font-bold leading-none tabular-nums">{yen(subtotal - discount)}</p>
        </div>
        <Button variant="line" size="lg" className="w-full" disabled={!chosen.length} onClick={submit}>
          {chosen.length ? "この内容で申し込む" : "ブースを選択してください"}
        </Button>
      </div>
    </div>
  );
}
