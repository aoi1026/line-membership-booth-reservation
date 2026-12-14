import { addMonths, diffDays, jstToday, maxDate } from "./dates";
import type { Application, Coupon, DB, EventDate, ISODate, MarketEvent, Member } from "./types";

export function today(db: DB): ISODate {
  return db.settings.demoToday ?? jstToday();
}

export function eventOf(db: DB, eventId: string): MarketEvent | undefined {
  return db.events.find((e) => e.id === eventId);
}

export function eventDateOf(db: DB, app: Pick<Application, "eventId" | "eventDateId">): EventDate | undefined {
  return eventOf(db, app.eventId)?.dates.find((d) => d.id === app.eventDateId);
}

export function memberOf(db: DB, memberId: string): Member | undefined {
  return db.members.find((m) => m.id === memberId);
}

/** Dates the member actually attended within the current membership period. */
export function attendedDates(db: DB, member: Member): ISODate[] {
  return db.applications
    .filter((a) => a.memberId === member.id && a.attendance === "attended")
    .map((a) => eventDateOf(db, a)?.date)
    .filter((d): d is ISODate => !!d && d >= member.joinedAt)
    .sort();
}

export function lastAttendedDate(db: DB, member: Member): ISODate | null {
  return maxDate(attendedDates(db, member).at(-1), member.migratedLastAttendedAt);
}

/**
 * Expiry = (last actual attendance, or the join date if none) + validity period.
 * A manual override only ever extends it, so a later attendance still counts.
 */
export function expiresAt(db: DB, member: Member): ISODate {
  const base = maxDate(member.joinedAt, lastAttendedDate(db, member))!;
  return maxDate(addMonths(base, db.settings.validityMonths), member.expiryOverride)!;
}

export type MemberStatus = "pending" | "active" | "expiring" | "expired";

export function memberStatus(db: DB, member: Member): MemberStatus {
  const t = today(db);
  const exp = expiresAt(db, member);
  if (t > exp) return "expired";
  if (!member.joinFeePaidAt) return "pending";
  if (diffDays(exp, t) <= db.settings.expiryNoticeDays) return "expiring";
  return "active";
}

export const MEMBER_STATUS_LABEL: Record<MemberStatus, string> = {
  pending: "入会金 未確認",
  active: "有効",
  expiring: "期限間近",
  expired: "失効",
};

export function stampBalance(db: DB, memberId: string): number {
  return db.stamps.filter((s) => s.memberId === memberId).reduce((sum, s) => sum + s.delta, 0);
}

/** Coupons the member can still put on a new application. */
export function availableCoupons(db: DB, memberId: string): Coupon[] {
  return db.coupons.filter((c) => c.memberId === memberId && c.status === "issued" && !c.applicationId);
}

/** Key that decides "one stamp per X": the event, or the specific event date. */
export function stampKey(db: DB, app: Application): string {
  return db.settings.stampUnit === "event" ? app.eventId : app.eventDateId;
}

export function isActiveApplication(app: Application): boolean {
  return app.status !== "cancelled" && app.status !== "rejected";
}

export function boothUsage(db: DB, eventId: string, eventDateId: string): Record<string, number> {
  const usage: Record<string, number> = {};
  for (const a of db.applications) {
    if (a.eventId !== eventId || a.eventDateId !== eventDateId || !isActiveApplication(a)) continue;
    if (a.status === "waitlisted") continue;
    for (const it of a.items) usage[it.boothTypeId] = (usage[it.boothTypeId] ?? 0) + it.qty;
  }
  return usage;
}

/** Event dates still open for applications as of today. */
export function openEventDates(db: DB): { event: MarketEvent; date: EventDate }[] {
  const t = today(db);
  return db.events
    .filter((e) => e.published && e.applyDeadline >= t)
    .flatMap((event) => event.dates.filter((d) => d.date > t).map((date) => ({ event, date })))
    .sort((a, b) => a.date.date.localeCompare(b.date.date));
}

export const APP_STATUS_LABEL: Record<Application["status"], string> = {
  submitted: "受付待ち",
  accepted: "受付済み",
  waitlisted: "キャンセル待ち",
  rejected: "お断り",
  cancelled: "取消",
};

export const PAYMENT_LABEL: Record<Application["payment"]["status"], string> = {
  unpaid: "未入金",
  paid: "入金済み",
  free: "無料（特典）",
};

export const ATTENDANCE_LABEL: Record<Application["attendance"], string> = {
  pending: "未確定",
  attended: "出店済み",
  absent: "欠席",
};

/** One status for the vendor: where the application stands overall. */
export function vendorProgress(app: Application): string {
  if (app.status === "cancelled") return "取消済み";
  if (app.status === "rejected") return "お断り";
  if (app.status === "waitlisted") return "キャンセル待ち";
  if (app.status === "submitted") return "受付確認中";
  if (app.attendance === "attended") return "出店済み";
  if (app.attendance === "absent") return "欠席";
  if (app.payment.status === "unpaid") return "ご入金待ち";
  return "出店確定";
}

export function unreadCount(db: DB, memberId: string): number {
  const seen = db.demo.seen?.[memberId] ?? "";
  return db.notifications.filter((n) => n.memberId === memberId && n.at > seen).length;
}
