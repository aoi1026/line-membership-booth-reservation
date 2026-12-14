import {
  APP_STATUS_LABEL,
  ATTENDANCE_LABEL,
  MEMBER_STATUS_LABEL,
  PAYMENT_LABEL,
  eventDateOf,
  eventOf,
  expiresAt,
  lastAttendedDate,
  memberOf,
  memberStatus,
  stampBalance,
} from "./rules";
import type { DB } from "./types";

type Cell = string | number | null | undefined;

export function toCSV(header: string[], rows: Cell[][]): string {
  const esc = (v: Cell) => {
    const s = v == null ? "" : String(v);
    return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  // BOM so Excel opens the Japanese text correctly.
  return "﻿" + [header, ...rows].map((r) => r.map(esc).join(",")).join("\r\n");
}

export const CSV_EXPORTS = {
  members: {
    label: "会員一覧",
    build: (db: DB) =>
      toCSV(
        ["会員番号", "氏名", "フリガナ", "屋号", "電話番号", "状態", "スタンプ", "有効期限", "最終出店日", "入会日", "入会金確認日", "LINE連携", "メモ"],
        db.members.map((m) => [
          m.memberNo, m.name, m.kana, m.shopName, m.phone, MEMBER_STATUS_LABEL[memberStatus(db, m)], stampBalance(db, m.id),
          expiresAt(db, m), lastAttendedDate(db, m), m.joinedAt, m.joinFeePaidAt, m.lineUserId ? "済" : "未", m.note,
        ]),
      ),
  },
  applications: {
    label: "出店申込一覧",
    build: (db: DB) =>
      toCSV(
        ["申込番号", "イベント", "開催日", "会員番号", "氏名", "屋号", "ブース", "出店料", "無料出店券", "受付状況", "入金状況", "入金日", "出店実績", "申込日時"],
        db.applications.map((a) => {
          const ev = eventOf(db, a.eventId);
          const m = memberOf(db, a.memberId);
          return [
            a.appNo, ev?.name, eventDateOf(db, a)?.date, m?.memberNo, m?.name, m?.shopName,
            a.items.map((it) => `${ev?.boothTypes.find((b) => b.id === it.boothTypeId)?.name}×${it.qty}`).join(" / "),
            a.amount, a.couponId ? db.coupons.find((c) => c.id === a.couponId)?.code : "", APP_STATUS_LABEL[a.status],
            PAYMENT_LABEL[a.payment.status], a.payment.paidAt, ATTENDANCE_LABEL[a.attendance], a.createdAt,
          ];
        }),
      ),
  },
  stamps: {
    label: "スタンプ履歴",
    build: (db: DB) =>
      toCSV(
        ["日時", "会員番号", "氏名", "増減", "種別", "内容", "操作者"],
        db.stamps.map((s) => {
          const m = memberOf(db, s.memberId);
          return [s.at, m?.memberNo, m?.name, s.delta, s.kind, s.note, s.actor];
        }),
      ),
  },
  coupons: {
    label: "無料出店券",
    build: (db: DB) =>
      toCSV(
        ["券番号", "会員番号", "氏名", "発行日", "発行理由", "状態", "利用日"],
        db.coupons.map((c) => {
          const m = memberOf(db, c.memberId);
          return [c.code, m?.memberNo, m?.name, c.issuedAt, c.note, c.status, c.usedAt];
        }),
      ),
  },
  audit: {
    label: "操作履歴",
    build: (db: DB) => toCSV(["日時", "操作者", "操作", "対象", "内容"], db.audit.map((l) => [l.at, l.actor, l.action, l.target, l.detail])),
  },
} as const;

export type CsvKind = keyof typeof CSV_EXPORTS;
