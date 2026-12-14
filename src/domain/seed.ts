/**
 * Demo data, built by replaying the real actions with the demo clock moved around, so every
 * stamp, expiry and coupon is exactly what the rules would produce. Dates are relative to
 * "today" so the demo always looks current.
 */
import * as A from "./actions";
import { addDays, jstToday } from "./dates";
import type { Ctx, DB, ISODate, Settings } from "./types";

export const DEFAULT_SETTINGS: Settings = {
  stampsForReward: 20,
  stampUnit: "event",
  resetStampsOnReward: true,
  stampOnFreeEntry: false,
  resetStampsOnRejoin: true,
  joinFee: 1000,
  validityMonths: 12,
  expiryNoticeDays: 30,
  demoToday: null,
};

export const DEMO_LINE_ACCOUNTS = [
  { userId: "U-hanako", displayName: "はなこ🌸" },
  { userId: "U-kenichi", displayName: "Kenichi Sato" },
  { userId: "U-misaki", displayName: "みさき" },
  { userId: "U-makoto", displayName: "たかはし木工" },
  { userId: "U-yumi", displayName: "ゆみ" },
  { userId: "U-sho", displayName: "しょう" },
  { userId: "U-new", displayName: "新しいLINEユーザー" },
];

export function emptyDB(): DB {
  return {
    version: 1,
    settings: { ...DEFAULT_SETTINGS },
    members: [],
    venues: [],
    events: [],
    applications: [],
    stamps: [],
    coupons: [],
    audit: [],
    notifications: [],
    seq: { member: 0, application: 0, coupon: 0, id: 0 },
    demo: { currentLineUserId: "U-hanako", lineAccounts: DEMO_LINE_ACCOUNTS },
  };
}

export function seed(T: ISODate = jstToday()): DB {
  let db = emptyDB();
  const d = (n: number) => addDays(T, n);
  const at = (date: ISODate): Ctx => {
    db.settings.demoToday = date;
    return { actor: "初期データ", now: `${date}T01:00:00.000Z` };
  };
  const last = <K extends "members" | "events" | "applications" | "venues">(k: K) => db[k].at(-1)! as DB[K][number];

  // Venues
  let ctx = at(d(-700));
  for (const [name, address] of [
    ["中央公園 芝生広場", "〇〇市中央1-1"],
    ["駅前ふれあい広場", "〇〇市駅前町2-3"],
    ["みなと倉庫ホール", "〇〇市港町5-8"],
  ]) db = A.saveVenue(db, { name, address }, ctx);
  const [v1, v2, v3] = db.venues.map((v) => v.id);

  const booths = [
    { name: "一般ブース（2m×2m）", fee: 3000, capacity: 30 },
    { name: "飲食ブース", fee: 5000, capacity: 8 },
    { name: "子ども店主ブース", fee: 1000, capacity: 10 },
  ];
  const event = (name: string, venueId: string, dates: ISODate[], deadline: ISODate, description: string) => {
    db = A.saveEvent(
      db,
      { input: { name, venueId, dates: dates.map((date) => ({ date })), boothTypes: booths, applyDeadline: deadline, published: true, description } },
      ctx,
    );
    return last("events");
  };

  // Members (paper-card members moved in with their current stamps and last attendance)
  const member = (args: A.RegisterArgs) => {
    db = A.registerMember(db, args, ctx);
    return last("members");
  };
  ctx = at(d(-600));
  const hanako = member({ name: "山田 花子", kana: "ヤマダ ハナコ", shopName: "花子の手しごと", phone: "090-1111-2222", lineUserId: "U-hanako", lineDisplayName: "はなこ🌸", joinFeePaid: true, migratedStamps: 18, migratedLastAttendedAt: d(-60) });
  const kenichi = member({ name: "佐藤 健一", kana: "サトウ ケンイチ", shopName: "雑貨のさとう", phone: "080-2222-3333", lineUserId: "U-kenichi", lineDisplayName: "Kenichi Sato", joinFeePaid: true, migratedStamps: 6, migratedLastAttendedAt: d(-90) });
  const misaki = member({ name: "鈴木 美咲", kana: "スズキ ミサキ", shopName: "古着屋ミサキ", phone: "070-3333-4444", lineUserId: "U-misaki", lineDisplayName: "みさき", joinFeePaid: true, migratedStamps: 23, migratedLastAttendedAt: d(-45) });
  const makoto = member({ name: "高橋 誠", kana: "タカハシ マコト", shopName: "たかはし木工", phone: "090-4444-5555", lineUserId: "U-makoto", lineDisplayName: "たかはし木工", joinFeePaid: true, migratedStamps: 5, migratedLastAttendedAt: d(-345) });
  member({ name: "田中 由美", kana: "タナカ ユミ", shopName: "ゆみのパン", phone: "080-5555-6666", lineUserId: "U-yumi", lineDisplayName: "ゆみ", joinFeePaid: true, migratedStamps: 12, migratedLastAttendedAt: d(-400) });
  member({ name: "渡辺 さくら", kana: "ワタナベ サクラ", shopName: "さくら堂", phone: "090-7777-8888", joinFeePaid: true, migratedStamps: 9, migratedLastAttendedAt: d(-120), note: "紙の会員証のみ（LINE未連携）" });
  const others = [
    member({ name: "中村 大輔", kana: "ナカムラ ダイスケ", shopName: "コーヒースタンド中村", phone: "080-1212-3434", joinFeePaid: true, migratedStamps: 14, migratedLastAttendedAt: d(-30) }),
    member({ name: "小林 あや", kana: "コバヤシ アヤ", shopName: "あやの雑貨店", phone: "070-5656-7878", joinFeePaid: true, migratedStamps: 3, migratedLastAttendedAt: d(-75) }),
    member({ name: "加藤 隆", kana: "カトウ タカシ", shopName: "加藤農園", phone: "090-9090-1010", joinFeePaid: true, migratedStamps: 11, migratedLastAttendedAt: d(-20) }),
    member({ name: "吉田 舞", kana: "ヨシダ マイ", shopName: "まいのアクセサリー", phone: "080-3030-4040", joinFeePaid: true, migratedStamps: 1, migratedLastAttendedAt: d(-200) }),
  ];

  // Past events: apply → accept → pay → attend, on their real dates
  ctx = at(d(-50));
  const winter = event("冬のてづくりマルシェ", v1, [d(-28)], d(-35), "手づくり雑貨・食品のマルシェです。");
  const flea = event("ふれあいフリーマーケット", v2, [d(-14), d(-13)], d(-21), "2日間開催のフリーマーケットです。");
  const today = event("駅前朝市マルシェ", v2, [T], d(-3), "毎月恒例の朝市です。");
  const yearEnd = event("年末マルシェ", v3, [d(6), d(7)], d(2), "屋内開催の年末マルシェです。飲食ブースあり。");
  const newYear = event("新春フリーマーケット", v2, [d(27)], d(20), "新春恒例のフリーマーケットです。");
  event("春のてづくりマルシェ", v1, [d(62), d(63)], d(50), "春の2日間開催。");

  const apply = (memberId: string, ev: typeof winter, dayIdx: number, items: { b: number; qty: number }[], couponId: string | null = null) => {
    db = A.submitApplication(db, { memberId, eventId: ev.id, eventDateId: ev.dates[dayIdx].id, items: items.map(({ b, qty }) => ({ boothTypeId: ev.boothTypes[b].id, qty })), couponId }, ctx);
    return last("applications").id;
  };
  const accept = (id: string) => (db = A.setApplicationStatus(db, { applicationId: id, status: "accepted" }, ctx));
  const pay = (id: string) => (db = A.setPayment(db, { applicationId: id, paid: true, method: "振込" }, ctx));
  const attend = (id: string) => (db = A.setAttendance(db, { applicationId: id, attendance: "attended" }, ctx));

  ctx = at(d(-40));
  const w1 = apply(hanako.id, winter, 0, [{ b: 0, qty: 1 }]);
  const w2 = apply(others[0].id, winter, 0, [{ b: 1, qty: 1 }]);
  const w3 = apply(kenichi.id, winter, 0, [{ b: 0, qty: 2 }]);
  [w1, w2, w3].forEach((id) => (accept(id), pay(id)));
  ctx = at(d(-28));
  [w1, w2, w3].forEach(attend);

  ctx = at(d(-25));
  const f1 = apply(kenichi.id, flea, 0, [{ b: 0, qty: 1 }]);
  const f2 = apply(kenichi.id, flea, 1, [{ b: 0, qty: 1 }]);
  const f3 = apply(others[2].id, flea, 0, [{ b: 0, qty: 1 }]);
  const f4 = apply(misaki.id, flea, 1, [{ b: 0, qty: 1 }]);
  [f1, f2, f3, f4].forEach((id) => (accept(id), pay(id)));
  ctx = at(d(-14));
  attend(f1);
  attend(f3);
  ctx = at(d(-13));
  attend(f2); // Same event, second day: no extra stamp (one per event).
  db = A.setAttendance(db, { applicationId: f4, attendance: "absent" }, ctx);

  // Today's event: ready for the check-in demo (山田さんは今日出店すると20個目)
  ctx = at(d(-10));
  const t1 = apply(hanako.id, today, 0, [{ b: 0, qty: 1 }]);
  const t2 = apply(makoto.id, today, 0, [{ b: 0, qty: 2 }]);
  const t3 = apply(others[1].id, today, 0, [{ b: 2, qty: 1 }]);
  const t4 = apply(others[2].id, today, 0, [{ b: 1, qty: 1 }]);
  [t1, t2, t3, t4].forEach((id) => (accept(id), pay(id)));

  // Upcoming events in various states
  ctx = at(d(-3));
  const misakiCoupon = db.coupons.find((c) => c.memberId === misaki.id && c.status === "issued")!.id;
  const y1 = apply(misaki.id, yearEnd, 0, [{ b: 0, qty: 1 }], misakiCoupon);
  accept(y1);
  const y2 = apply(others[0].id, yearEnd, 0, [{ b: 1, qty: 1 }]);
  accept(y2);
  pay(y2);
  const y3 = apply(others[0].id, yearEnd, 1, [{ b: 1, qty: 1 }]);
  accept(y3);
  // A brand-new member who signed up on LINE and has not paid the joining fee yet
  ctx = at(d(-2));
  member({ name: "伊藤 翔", kana: "イトウ ショウ", shopName: "SHO COFFEE", phone: "080-8080-9090", lineUserId: "U-sho", lineDisplayName: "しょう" });

  ctx = at(d(-1));
  apply(kenichi.id, yearEnd, 1, [{ b: 0, qty: 1 }]);
  apply(others[3].id, yearEnd, 0, [{ b: 0, qty: 1 }, { b: 2, qty: 1 }]);
  apply(others[1].id, newYear, 0, [{ b: 0, qty: 1 }]);

  db.settings.demoToday = null;
  db.demo.currentLineUserId = "U-hanako";
  // Seeded history counts as already read, so the unread badge only reflects what happens in the demo.
  db.demo.seen = Object.fromEntries(db.members.map((m) => [m.id, `${d(-1)}T15:00:00.000Z`])); // 00:00 JST today
  return db;
}
