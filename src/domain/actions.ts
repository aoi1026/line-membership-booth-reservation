/**
 * Every change to the data goes through a function here. Each takes the current DB and
 * returns a new one (the input is never mutated), records an audit log entry, and sends
 * LINE notifications where the vendor should hear about the change.
 * In the production system these become API handlers running in a DB transaction.
 */
import { formatDate, yen } from "./dates";
import {
  availableCoupons,
  eventDateOf,
  eventOf,
  expiresAt,
  isActiveApplication,
  memberStatus,
  stampBalance,
  stampKey,
  today,
} from "./rules";
import {
  DomainError,
  type Application,
  type ApplicationItem,
  type ApplicationStatus,
  type AttendanceStatus,
  type BoothType,
  type Coupon,
  type CouponStatus,
  type Ctx,
  type DB,
  type EventDate,
  type ISODate,
  type MarketEvent,
  type Member,
  type Settings,
  type StampEntry,
} from "./types";

// ---------------------------------------------------------------- helpers

function nextId(db: DB, prefix: string): string {
  db.seq.id += 1;
  return `${prefix}_${db.seq.id.toString(36)}`;
}

function audit(db: DB, ctx: Ctx, action: string, target: string, detail = ""): void {
  db.audit.unshift({ id: nextId(db, "log"), at: ctx.now, actor: ctx.actor, action, target, detail });
}

function notify(db: DB, ctx: Ctx, memberId: string, title: string, body: string): void {
  const m = db.members.find((x) => x.id === memberId);
  if (!m?.lineUserId) return; // Members not linked to LINE cannot receive messages.
  db.notifications.unshift({ id: nextId(db, "msg"), memberId, at: ctx.now, title, body });
}

function addStamp(db: DB, ctx: Ctx, e: Omit<StampEntry, "id" | "at" | "actor">): void {
  db.stamps.push({ ...e, id: nextId(db, "stp"), at: ctx.now, actor: ctx.actor });
}

function getMember(db: DB, id: string): Member {
  const m = db.members.find((x) => x.id === id);
  if (!m) throw new DomainError("会員が見つかりません");
  return m;
}

function getApp(db: DB, id: string): Application {
  const a = db.applications.find((x) => x.id === id);
  if (!a) throw new DomainError("申込が見つかりません");
  return a;
}

function getCoupon(db: DB, id: string): Coupon {
  const c = db.coupons.find((x) => x.id === id);
  if (!c) throw new DomainError("無料出店券が見つかりません");
  return c;
}

const digits = (s: string) => s.replace(/\D/g, "");
const label = (m: Member) => `${m.memberNo} ${m.name}`;

function appLabel(db: DB, a: Application): string {
  const ev = eventOf(db, a.eventId);
  const d = eventDateOf(db, a);
  return `${a.appNo}（${ev?.name ?? "?"} ${formatDate(d?.date, true)}）`;
}

function mutate<A>(fn: (db: DB, args: A, ctx: Ctx) => void) {
  return (db: DB, args: A, ctx: Ctx): DB => {
    const next = structuredClone(db);
    fn(next, args, ctx);
    return next;
  };
}

function issueCoupon(db: DB, ctx: Ctx, memberId: string, source: Coupon["source"], note: string): Coupon {
  db.seq.coupon += 1;
  const coupon: Coupon = {
    id: nextId(db, "cpn"),
    code: `FREE-${String(db.seq.coupon).padStart(4, "0")}`,
    memberId,
    issuedAt: today(db),
    status: "issued",
    applicationId: null,
    usedAt: null,
    source,
    note,
  };
  db.coupons.push(coupon);
  return coupon;
}

/** Issues free-entry coupons the member has earned but not yet received. */
function grantRewards(db: DB, ctx: Ctx, memberId: string): void {
  const { stampsForReward: n, resetStampsOnReward } = db.settings;
  const m = getMember(db, memberId);
  const issue = () => {
    const c = issueCoupon(db, ctx, memberId, "reward", `スタンプ${n}個達成`);
    audit(db, ctx, "無料出店券を自動発行", label(m), `${c.code}（スタンプ${n}個達成）`);
    notify(
      db,
      ctx,
      memberId,
      `スタンプ${n}個達成！無料出店券をお送りしました`,
      `いつもご出店ありがとうございます。出店料1回分が無料になる券（${c.code}）を発行しました。次回の出店申込時にご利用いただけます。`,
    );
  };
  if (resetStampsOnReward) {
    while (stampBalance(db, memberId) >= n) {
      issue();
      addStamp(db, ctx, { memberId, delta: -n, kind: "reward_issued", eventId: null, applicationId: null, note: `無料出店券の発行（${n}個使用）` });
    }
  } else {
    const earned = Math.floor(stampBalance(db, memberId) / n);
    const given = db.coupons.filter((c) => c.memberId === memberId && c.source === "reward").length;
    for (let i = given; i < earned; i++) issue();
  }
}

/** Detaches a coupon from an application and puts the full fee back. */
function releaseCoupon(db: DB, app: Application): void {
  if (!app.couponId) return;
  const c = db.coupons.find((x) => x.id === app.couponId);
  if (c && c.status !== "void") {
    c.applicationId = null;
    if (c.status === "used") {
      c.status = "issued";
      c.usedAt = null;
    }
  }
  app.couponId = null;
  app.amount = app.subtotal;
  if (app.payment.status === "free") app.payment = { status: app.amount > 0 ? "unpaid" : "free", paidAt: null, method: null };
}

// ---------------------------------------------------------------- members

export interface RegisterArgs {
  name: string;
  kana: string;
  shopName: string;
  phone: string;
  lineUserId?: string | null;
  lineDisplayName?: string | null;
  /** Staff-only options, e.g. moving a paper card into the system. */
  memberNo?: string;
  joinedAt?: ISODate;
  joinFeePaid?: boolean;
  migratedStamps?: number;
  migratedLastAttendedAt?: ISODate | null;
  note?: string;
}

export const registerMember = mutate<RegisterArgs>((db, a, ctx) => {
  for (const [k, v] of [["お名前", a.name], ["フリガナ", a.kana], ["電話番号", a.phone]] as const) {
    if (!v?.trim()) throw new DomainError(`${k}を入力してください`);
  }
  if (digits(a.phone).length < 10) throw new DomainError("電話番号を正しく入力してください");
  if (a.lineUserId && db.members.some((m) => m.lineUserId === a.lineUserId)) {
    throw new DomainError("このLINEアカウントはすでに会員登録されています");
  }
  let memberNo = a.memberNo?.trim();
  if (memberNo) {
    if (db.members.some((m) => m.memberNo === memberNo)) throw new DomainError(`会員番号 ${memberNo} はすでに使われています`);
  } else {
    db.seq.member += 1;
    memberNo = `TMC-${String(db.seq.member).padStart(5, "0")}`;
  }
  const joinedAt = a.joinedAt ?? today(db);
  const m: Member = {
    id: nextId(db, "mem"),
    memberNo,
    name: a.name.trim(),
    kana: a.kana.trim(),
    shopName: a.shopName.trim(),
    phone: a.phone.trim(),
    lineUserId: a.lineUserId ?? null,
    lineDisplayName: a.lineDisplayName ?? null,
    joinedAt,
    joinFeePaidAt: a.joinFeePaid ? joinedAt : null,
    migratedLastAttendedAt: a.migratedLastAttendedAt ?? null,
    expiryOverride: null,
    note: a.note ?? "",
    createdAt: ctx.now,
  };
  db.members.push(m);
  if (a.migratedStamps) {
    addStamp(db, ctx, { memberId: m.id, delta: a.migratedStamps, kind: "migration", eventId: null, applicationId: null, note: "紙の会員証から移行" });
    grantRewards(db, ctx, m.id);
  }
  audit(db, ctx, "会員登録", label(m), a.migratedStamps ? `紙の会員証から移行（スタンプ${a.migratedStamps}個）` : "");
  if (!m.joinFeePaidAt) {
    notify(
      db,
      ctx,
      m.id,
      "会員登録を受け付けました",
      `会員番号は ${m.memberNo} です。入会金${yen(db.settings.joinFee)}のご入金を確認後、会員資格が有効になります。`,
    );
  }
});

export const linkLineAccount = mutate<{ memberNo: string; phone: string; lineUserId: string; lineDisplayName: string }>(
  (db, a, ctx) => {
    const m = db.members.find((x) => x.memberNo === a.memberNo.trim().toUpperCase());
    if (!m || digits(m.phone) !== digits(a.phone)) {
      throw new DomainError("会員番号と電話番号の組み合わせが見つかりません。運営までお問い合わせください。");
    }
    if (m.lineUserId && m.lineUserId !== a.lineUserId) throw new DomainError("この会員番号はすでに別のLINEアカウントと連携されています");
    if (db.members.some((x) => x.lineUserId === a.lineUserId && x.id !== m.id)) {
      throw new DomainError("このLINEアカウントはすでに別の会員番号と連携されています");
    }
    m.lineUserId = a.lineUserId;
    m.lineDisplayName = a.lineDisplayName;
    audit(db, ctx, "LINE連携", label(m), a.lineDisplayName);
    notify(db, ctx, m.id, "LINE連携が完了しました", `${m.name} 様の会員証をLINEで表示できるようになりました。`);
  },
);

export type MemberPatch = Partial<Pick<Member, "name" | "kana" | "shopName" | "phone" | "note">>;

export const updateMember = mutate<{ memberId: string; patch: MemberPatch }>((db, { memberId, patch }, ctx) => {
  const m = getMember(db, memberId);
  const changes: string[] = [];
  for (const [k, v] of Object.entries(patch) as [keyof MemberPatch, string][]) {
    if (v === undefined || m[k] === v) continue;
    changes.push(`${k}: ${m[k] || "（空）"} → ${v || "（空）"}`);
    m[k] = v;
  }
  if (changes.length) audit(db, ctx, "会員情報を編集", label(m), changes.join(" / "));
});

export const setJoinFeePaid = mutate<{ memberId: string; paid: boolean }>((db, { memberId, paid }, ctx) => {
  const m = getMember(db, memberId);
  if (paid === !!m.joinFeePaidAt) return;
  m.joinFeePaidAt = paid ? today(db) : null;
  audit(db, ctx, paid ? "入会金の入金を確認" : "入会金の入金確認を取消", label(m));
  if (paid) notify(db, ctx, m.id, "入会金のご入金を確認しました", `会員資格が有効になりました。有効期限は ${formatDate(expiresAt(db, m))} です。`);
});

export const rejoin = mutate<{ memberId: string }>((db, { memberId }, ctx) => {
  const m = getMember(db, memberId);
  if (memberStatus(db, m) !== "expired") throw new DomainError("失効していない会員は再入会できません");
  const balance = stampBalance(db, m.id);
  m.joinedAt = today(db);
  m.joinFeePaidAt = null;
  m.migratedLastAttendedAt = null;
  m.expiryOverride = null;
  if (db.settings.resetStampsOnRejoin && balance !== 0) {
    addStamp(db, ctx, { memberId: m.id, delta: -balance, kind: "rejoin_reset", eventId: null, applicationId: null, note: "再入会によりリセット" });
  }
  audit(db, ctx, "再入会", label(m), db.settings.resetStampsOnRejoin ? `スタンプ${balance}個をリセット` : "スタンプを引き継ぎ");
  notify(db, ctx, m.id, "再入会を受け付けました", `入会金${yen(db.settings.joinFee)}のご入金を確認後、会員資格が有効になります。`);
});

export const setExpiryOverride = mutate<{ memberId: string; date: ISODate | null; note: string }>((db, a, ctx) => {
  const m = getMember(db, a.memberId);
  if (!a.note.trim()) throw new DomainError("修正理由を入力してください");
  const before = expiresAt(db, m);
  m.expiryOverride = a.date;
  audit(db, ctx, "有効期限を手動修正", label(m), `${formatDate(before)} → ${formatDate(expiresAt(db, m))}（理由：${a.note}）`);
});

export const adjustStamps = mutate<{ memberId: string; delta: number; note: string }>((db, a, ctx) => {
  const m = getMember(db, a.memberId);
  if (!Number.isInteger(a.delta) || a.delta === 0) throw new DomainError("増減する個数を入力してください");
  if (!a.note.trim()) throw new DomainError("修正理由を入力してください");
  addStamp(db, ctx, { memberId: m.id, delta: a.delta, kind: "manual", eventId: null, applicationId: null, note: a.note });
  audit(db, ctx, "スタンプを手動修正", label(m), `${a.delta > 0 ? "+" : ""}${a.delta}個（理由：${a.note}）`);
  if (a.delta > 0) grantRewards(db, ctx, m.id);
});

export const issueManualCoupon = mutate<{ memberId: string; note: string }>((db, a, ctx) => {
  const m = getMember(db, a.memberId);
  if (!a.note.trim()) throw new DomainError("発行理由を入力してください");
  const c = issueCoupon(db, ctx, m.id, "manual", a.note);
  audit(db, ctx, "無料出店券を手動発行", label(m), `${c.code}（理由：${a.note}）`);
  notify(db, ctx, m.id, "無料出店券をお送りしました", `出店料1回分が無料になる券（${c.code}）を発行しました。`);
});

export const setCouponStatus = mutate<{ couponId: string; status: CouponStatus; note: string }>((db, a, ctx) => {
  const c = getCoupon(db, a.couponId);
  if (c.status === a.status) return;
  const app = c.applicationId ? db.applications.find((x) => x.id === c.applicationId) : undefined;
  if (a.status === "void" && app) releaseCoupon(db, app);
  const before = c.status;
  c.status = a.status;
  c.usedAt = a.status === "used" ? (c.usedAt ?? today(db)) : null;
  const m = getMember(db, c.memberId);
  audit(db, ctx, "無料出店券の状態を変更", label(m), `${c.code}：${before} → ${a.status}${a.note ? `（${a.note}）` : ""}`);
});

export const notifyExpiringMembers = mutate<Record<string, never>>((db, _a, ctx) => {
  const targets = db.members.filter((m) => m.lineUserId && memberStatus(db, m) === "expiring");
  for (const m of targets) {
    notify(
      db,
      ctx,
      m.id,
      "会員資格の有効期限が近づいています",
      `有効期限は ${formatDate(expiresAt(db, m))} です。期限内にご出店いただくと、出店日から1年間延長されます。`,
    );
  }
  audit(db, ctx, "期限間近の会員へ通知", `${targets.length}名`);
});

// ---------------------------------------------------------------- events

export interface EventInput {
  name: string;
  venueId: string;
  dates: { id?: string; date: ISODate }[];
  boothTypes: (Omit<BoothType, "id"> & { id?: string })[];
  applyDeadline: ISODate;
  published: boolean;
  description: string;
}

function buildEvent(db: DB, input: EventInput, existing?: MarketEvent): MarketEvent {
  if (!input.name.trim()) throw new DomainError("イベント名を入力してください");
  if (!db.venues.some((v) => v.id === input.venueId)) throw new DomainError("会場を選択してください");
  const dates = input.dates.filter((d) => d.date);
  if (!dates.length) throw new DomainError("開催日を1日以上入力してください");
  if (new Set(dates.map((d) => d.date)).size !== dates.length) throw new DomainError("同じ開催日が重複しています");
  const booths = input.boothTypes.filter((b) => b.name.trim());
  if (!booths.length) throw new DomainError("ブース区分を1つ以上入力してください");
  if (booths.some((b) => b.fee < 0 || b.capacity < 1)) throw new DomainError("出店料は0円以上、枠数は1以上で入力してください");
  if (!input.applyDeadline) throw new DomainError("申込締切日を入力してください");
  const id = existing?.id ?? nextId(db, "evt");
  if (existing) {
    const used = db.applications.filter((a) => a.eventId === id);
    const keptDates = new Set(dates.map((d) => d.id));
    if (used.some((a) => !keptDates.has(a.eventDateId))) throw new DomainError("申込がある開催日は削除できません");
    const keptBooths = new Set(booths.map((b) => b.id));
    if (used.some((a) => a.items.some((it) => !keptBooths.has(it.boothTypeId)))) {
      throw new DomainError("申込があるブース区分は削除できません");
    }
  }
  return {
    id,
    name: input.name.trim(),
    venueId: input.venueId,
    dates: dates
      .map((d): EventDate => ({ id: d.id ?? nextId(db, "day"), date: d.date }))
      .sort((a, b) => a.date.localeCompare(b.date)),
    boothTypes: booths.map((b): BoothType => ({ id: b.id ?? nextId(db, "bth"), name: b.name.trim(), fee: b.fee, capacity: b.capacity })),
    applyDeadline: input.applyDeadline,
    published: input.published,
    description: input.description,
  };
}

export const saveEvent = mutate<{ eventId?: string; input: EventInput }>((db, { eventId, input }, ctx) => {
  const existing = eventId ? db.events.find((e) => e.id === eventId) : undefined;
  if (eventId && !existing) throw new DomainError("イベントが見つかりません");
  const ev = buildEvent(db, input, existing);
  if (existing) db.events[db.events.indexOf(existing)] = ev;
  else db.events.push(ev);
  audit(db, ctx, existing ? "イベントを編集" : "イベントを登録", ev.name, ev.dates.map((d) => d.date).join(", "));
});

export const saveVenue = mutate<{ venueId?: string; name: string; address: string }>((db, a, ctx) => {
  if (!a.name.trim()) throw new DomainError("会場名を入力してください");
  const v = a.venueId ? db.venues.find((x) => x.id === a.venueId) : undefined;
  if (v) {
    v.name = a.name.trim();
    v.address = a.address.trim();
  } else {
    db.venues.push({ id: nextId(db, "ven"), name: a.name.trim(), address: a.address.trim() });
  }
  audit(db, ctx, v ? "会場を編集" : "会場を登録", a.name.trim());
});

// ---------------------------------------------------------------- applications

export interface ApplyArgs {
  memberId: string;
  eventId: string;
  eventDateId: string;
  items: ApplicationItem[];
  couponId: string | null;
  note?: string;
}

export const submitApplication = mutate<ApplyArgs>((db, a, ctx) => {
  const m = getMember(db, a.memberId);
  if (memberStatus(db, m) === "expired") throw new DomainError("会員資格が失効しています。再入会のお手続きをお願いします。");
  const ev = eventOf(db, a.eventId);
  const day = ev?.dates.find((d) => d.id === a.eventDateId);
  if (!ev || !day || !ev.published) throw new DomainError("このイベントは申込を受け付けていません");
  const t = today(db);
  if (ev.applyDeadline < t || day.date <= t) throw new DomainError("申込期限を過ぎています");
  const items = a.items.filter((it) => it.qty > 0);
  if (!items.length) throw new DomainError("ブースを1つ以上選択してください");
  const booths = items.map((it) => {
    const b = ev.boothTypes.find((x) => x.id === it.boothTypeId);
    if (!b) throw new DomainError("ブース区分が見つかりません");
    return { b, qty: it.qty };
  });
  if (db.applications.some((x) => x.memberId === m.id && x.eventDateId === day.id && isActiveApplication(x))) {
    throw new DomainError("この開催日にはすでにお申込みいただいています");
  }
  if (a.couponId && !availableCoupons(db, m.id).some((c) => c.id === a.couponId)) {
    throw new DomainError("この無料出店券は利用できません");
  }
  const subtotal = booths.reduce((s, { b, qty }) => s + b.fee * qty, 0);
  // Assumption to confirm with TMC: one coupon covers one booth (the most expensive one chosen).
  const discount = a.couponId ? Math.max(...booths.map(({ b }) => b.fee)) : 0;
  const amount = subtotal - discount;
  db.seq.application += 1;
  const app: Application = {
    id: nextId(db, "app"),
    appNo: `A-${String(db.seq.application).padStart(5, "0")}`,
    memberId: m.id,
    eventId: ev.id,
    eventDateId: day.id,
    items,
    subtotal,
    amount,
    couponId: a.couponId,
    status: "submitted",
    payment: { status: amount === 0 ? "free" : "unpaid", paidAt: null, method: null },
    attendance: "pending",
    attendedAt: null,
    note: a.note ?? "",
    createdAt: ctx.now,
  };
  db.applications.push(app);
  if (a.couponId) getCoupon(db, a.couponId).applicationId = app.id;
  audit(db, ctx, "出店申込", appLabel(db, app), `${label(m)} / ${yen(amount)}${a.couponId ? "（無料出店券利用）" : ""}`);
  notify(
    db,
    ctx,
    m.id,
    "出店申込を受け付けました",
    `${ev.name} ${formatDate(day.date, true)}\n${booths.map(({ b, qty }) => `${b.name}×${qty}`).join("、")}\n出店料：${yen(amount)}\n運営にて内容を確認し、受付結果をお知らせします。`,
  );
});

export const cancelApplicationByVendor = mutate<{ applicationId: string; memberId: string }>((db, a, ctx) => {
  const app = getApp(db, a.applicationId);
  if (app.memberId !== a.memberId) throw new DomainError("この申込は取り消せません");
  if (!isActiveApplication(app) || app.attendance !== "pending") throw new DomainError("この申込は取り消せません");
  const day = eventDateOf(db, app);
  if (!day || day.date <= today(db)) throw new DomainError("開催日当日以降は取り消しできません。運営までご連絡ください。");
  releaseCoupon(db, app);
  app.status = "cancelled";
  audit(db, ctx, "申込を取消（出店者）", appLabel(db, app));
  notify(
    db,
    ctx,
    app.memberId,
    "出店申込を取り消しました",
    `${appLabel(db, app)} を取り消しました。${app.payment.status === "paid" ? "ご入金済みの出店料の扱いは運営よりご連絡します。" : ""}`,
  );
});

const STATUS_MESSAGE: Partial<Record<ApplicationStatus, [string, string]>> = {
  accepted: ["出店申込を受け付けました（受付完了）", "お申込みを受け付けました。"],
  waitlisted: ["キャンセル待ちでのご案内です", "現在満枠のため、キャンセル待ちとしてお預かりします。空きが出ましたらご連絡します。"],
  rejected: ["出店申込について", "誠に恐れ入りますが、今回はご出店をお受けできませんでした。またのお申込みをお待ちしております。"],
  cancelled: ["出店申込を取り消しました", "運営にて、お申込みを取り消しました。"],
};

export const setApplicationStatus = mutate<{ applicationId: string; status: ApplicationStatus }>((db, a, ctx) => {
  const app = getApp(db, a.applicationId);
  if (app.status === a.status) return;
  if (app.attendance === "attended") throw new DomainError("出店済みの申込です。先に出店実績を取り消してください。");
  const before = app.status;
  if (a.status === "rejected" || a.status === "cancelled") releaseCoupon(db, app);
  app.status = a.status;
  audit(db, ctx, "申込の受付状況を変更", appLabel(db, app), `${before} → ${a.status}`);
  const msg = STATUS_MESSAGE[a.status];
  if (msg) {
    const extra =
      a.status === "accepted"
        ? app.payment.status === "unpaid"
          ? `出店料 ${yen(app.amount)} のご入金をお願いします。ご入金確認後に出店確定となります。`
          : "出店が確定しました。当日はLINEの会員証をご提示ください。"
        : "";
    notify(db, ctx, app.memberId, msg[0], `${appLabel(db, app)}\n${msg[1]}${extra}`);
  }
});

export const setPayment = mutate<{ applicationId: string; paid: boolean; method?: string }>((db, a, ctx) => {
  const app = getApp(db, a.applicationId);
  if (app.payment.status === "free") throw new DomainError("無料出店券で全額無料の申込です");
  if (a.paid === (app.payment.status === "paid")) return;
  app.payment = a.paid ? { status: "paid", paidAt: today(db), method: a.method ?? "振込" } : { status: "unpaid", paidAt: null, method: null };
  audit(db, ctx, a.paid ? "入金を確認" : "入金確認を取消", appLabel(db, app), a.paid ? `${yen(app.amount)}（${app.payment.method}）` : "");
  if (a.paid) {
    notify(
      db,
      ctx,
      app.memberId,
      "ご入金を確認しました",
      `${appLabel(db, app)}\n出店料 ${yen(app.amount)} のご入金を確認しました。${app.status === "accepted" ? "出店が確定しました。当日はLINEの会員証をご提示ください。" : ""}`,
    );
  }
});

/** Sum of attendance stamps already given for the group of applications sharing one stamp. */
function groupStamps(db: DB, groupIds: Set<string>): number {
  return db.stamps
    .filter((s) => (s.kind === "attendance" || s.kind === "attendance_revoked") && s.applicationId && groupIds.has(s.applicationId))
    .reduce((sum, s) => sum + s.delta, 0);
}

/**
 * Records whether the vendor actually came. This — not the application — is what earns a
 * stamp and extends membership: one stamp per event (or per date, per settings) no matter
 * how many booths. Setting it back removes the stamp again; coupons already issued stay.
 */
export const setAttendance = mutate<{ applicationId: string; attendance: AttendanceStatus }>((db, a, ctx) => {
  const app = getApp(db, a.applicationId);
  if (app.attendance === a.attendance) return;
  const m = getMember(db, app.memberId);
  const day = eventDateOf(db, app);
  if (!day) throw new DomainError("開催日が見つかりません");
  const before = app.attendance;
  const key = stampKey(db, app);
  const group = db.applications.filter((x) => x.memberId === m.id && stampKey(db, x) === key);
  const groupIds = new Set(group.map((x) => x.id));
  const earnsStamp = (x: Application) => !x.couponId || db.settings.stampOnFreeEntry;

  if (a.attendance === "attended") {
    if (app.status !== "accepted") throw new DomainError("受付済みの申込のみ出店実績を登録できます");
    if (day.date > today(db)) throw new DomainError("開催日より前に出店実績は登録できません");
    app.attendance = "attended";
    app.attendedAt = ctx.now;
    if (app.couponId) {
      const c = getCoupon(db, app.couponId);
      c.status = "used";
      c.usedAt = day.date;
    }
    audit(db, ctx, "出店実績を登録", appLabel(db, app), label(m));
    if (earnsStamp(app) && groupStamps(db, groupIds) <= 0) {
      addStamp(db, ctx, { memberId: m.id, delta: 1, kind: "attendance", eventId: app.eventId, applicationId: app.id, note: `${eventOf(db, app.eventId)?.name ?? ""} ${day.date}` });
      notify(
        db,
        ctx,
        m.id,
        "ご出店ありがとうございました",
        `スタンプを1個押しました（現在${stampBalance(db, m.id)}個）。会員資格の有効期限は ${formatDate(expiresAt(db, m))} まで延長されました。`,
      );
      grantRewards(db, ctx, m.id);
    }
    return;
  }

  // Moving away from "attended": undo the coupon use and, if nothing else in the group still counts, the stamp.
  app.attendance = a.attendance;
  app.attendedAt = null;
  if (before === "attended") {
    if (app.couponId) {
      const c = getCoupon(db, app.couponId);
      if (c.status === "used") {
        c.status = "issued";
        c.usedAt = null;
      }
    }
    const stillCounts = group.some((x) => x.id !== app.id && x.attendance === "attended" && earnsStamp(x));
    if (!stillCounts && groupStamps(db, groupIds) > 0) {
      addStamp(db, ctx, { memberId: m.id, delta: -1, kind: "attendance_revoked", eventId: app.eventId, applicationId: app.id, note: "出店実績の取消" });
    }
  }
  audit(db, ctx, "出店実績を変更", appLabel(db, app), `${before} → ${a.attendance}`);
});

// ---------------------------------------------------------------- settings & demo

export const updateSettings = mutate<{ patch: Partial<Settings> }>((db, { patch }, ctx) => {
  const changes = (Object.keys(patch) as (keyof Settings)[])
    .filter((k) => patch[k] !== db.settings[k])
    .map((k) => `${k}: ${String(db.settings[k])} → ${String(patch[k])}`);
  if (patch.stampsForReward !== undefined && patch.stampsForReward < 1) throw new DomainError("特典に必要なスタンプ数は1以上にしてください");
  if (patch.validityMonths !== undefined && patch.validityMonths < 1) throw new DomainError("有効期間は1か月以上にしてください");
  Object.assign(db.settings, patch);
  if (changes.length) audit(db, ctx, "設定を変更", "ルール設定", changes.join(" / "));
});

export const setDemoLineUser = mutate<{ userId: string | null }>((db, { userId }) => {
  db.demo.currentLineUserId = userId;
});

export const markNotificationsSeen = mutate<{ memberId: string }>((db, { memberId }, ctx) => {
  db.demo.seen = { ...db.demo.seen, [memberId]: ctx.now };
});
