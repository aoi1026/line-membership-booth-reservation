import { describe, expect, it } from "vitest";
import * as A from "./actions";
import { addMonths } from "./dates";
import { availableCoupons, expiresAt, memberStatus, stampBalance } from "./rules";
import { emptyDB, seed } from "./seed";
import { DomainError, type Ctx, type DB, type ISODate } from "./types";

/** Small world: one venue, one 2-day event and one 1-day event, one member. */
function world(opts: Partial<DB["settings"]> = {}) {
  let db = emptyDB();
  Object.assign(db.settings, opts);
  const at = (date: ISODate): Ctx => {
    db.settings.demoToday = date;
    return { actor: "test", now: `${date}T01:00:00.000Z` };
  };
  let ctx = at("2026-01-01");
  db = A.saveVenue(db, { name: "会場", address: "" }, ctx);
  const booths = [
    { name: "一般", fee: 3000, capacity: 10 },
    { name: "飲食", fee: 5000, capacity: 5 },
  ];
  const mk = (name: string, dates: ISODate[]) => {
    db = A.saveEvent(db, { input: { name, venueId: db.venues[0].id, dates: dates.map((date) => ({ date })), boothTypes: booths, applyDeadline: "2026-12-31", published: true, description: "" } }, ctx);
    return db.events.at(-1)!;
  };
  const twoDay = mk("2日開催", ["2026-03-07", "2026-03-08"]);
  const oneDay = mk("1日開催", ["2026-04-05"]);
  db = A.registerMember(db, { name: "山田 花子", kana: "ヤマダ ハナコ", shopName: "", phone: "090-1111-2222", lineUserId: "U1", joinFeePaid: true }, ctx);
  const memberId = db.members[0].id;

  const api = {
    get db() {
      return db;
    },
    set db(v: DB) {
      db = v;
    },
    at: (date: ISODate) => (ctx = at(date)),
    member: () => db.members.find((m) => m.id === memberId)!,
    memberId,
    twoDay,
    oneDay,
    /** Apply (before the date), accept, and optionally mark attended on the day. */
    run(ev: typeof twoDay, dayIdx: number, opts: { qty?: number; couponId?: string | null; attend?: boolean } = {}) {
      const date = ev.dates[dayIdx].date;
      ctx = at("2026-02-01");
      db = A.submitApplication(db, { memberId, eventId: ev.id, eventDateId: ev.dates[dayIdx].id, items: [{ boothTypeId: ev.boothTypes[0].id, qty: opts.qty ?? 1 }], couponId: opts.couponId ?? null }, ctx);
      const id = db.applications.at(-1)!.id;
      db = A.setApplicationStatus(db, { applicationId: id, status: "accepted" }, ctx);
      if (opts.attend !== false) {
        ctx = at(date);
        db = A.setAttendance(db, { applicationId: id, attendance: "attended" }, ctx);
      }
      return id;
    },
    ctx: () => ctx,
  };
  return api;
}

describe("dates", () => {
  it("clamps to the end of the month", () => {
    expect(addMonths("2028-02-29", 12)).toBe("2029-02-28");
    expect(addMonths("2026-01-31", 1)).toBe("2026-02-28");
    expect(addMonths("2026-12-14", 12)).toBe("2027-12-14");
  });
});

describe("membership expiry", () => {
  it("runs one year from joining when the member has not attended yet", () => {
    const w = world();
    expect(expiresAt(w.db, w.member())).toBe("2027-01-01");
  });

  it("is extended to one year after the actual attendance date, not the application date", () => {
    const w = world();
    const id = w.run(w.oneDay, 0, { attend: false });
    expect(expiresAt(w.db, w.member())).toBe("2027-01-01"); // applying alone changes nothing
    w.at("2026-04-05");
    w.db = A.setAttendance(w.db, { applicationId: id, attendance: "attended" }, w.ctx());
    expect(expiresAt(w.db, w.member())).toBe("2027-04-05");
  });

  it("expires after a year without attending, and an expired member cannot apply", () => {
    const w = world();
    w.at("2027-01-02");
    expect(memberStatus(w.db, w.member())).toBe("expired");
    expect(() =>
      A.submitApplication(w.db, { memberId: w.memberId, eventId: w.oneDay.id, eventDateId: w.oneDay.dates[0].id, items: [{ boothTypeId: w.oneDay.boothTypes[0].id, qty: 1 }], couponId: null }, w.ctx()),
    ).toThrow(DomainError);
  });

  it("flags members within the notice window as expiring", () => {
    const w = world();
    w.at("2026-12-05");
    expect(memberStatus(w.db, w.member())).toBe("expiring");
  });

  it("re-joining starts a new period, needs the fee again and resets stamps", () => {
    const w = world();
    w.run(w.oneDay, 0);
    expect(stampBalance(w.db, w.memberId)).toBe(1);
    w.at("2027-05-01");
    w.db = A.rejoin(w.db, { memberId: w.memberId }, w.ctx());
    expect(memberStatus(w.db, w.member())).toBe("pending");
    expect(stampBalance(w.db, w.memberId)).toBe(0);
    expect(expiresAt(w.db, w.member())).toBe("2028-05-01");
  });

  it("a manual override only extends the expiry", () => {
    const w = world();
    w.db = A.setExpiryOverride(w.db, { memberId: w.memberId, date: "2027-06-30", note: "特例" }, w.ctx());
    expect(expiresAt(w.db, w.member())).toBe("2027-06-30");
    w.db = A.setExpiryOverride(w.db, { memberId: w.memberId, date: "2026-02-01", note: "誤入力" }, w.ctx());
    expect(expiresAt(w.db, w.member())).toBe("2027-01-01");
  });
});

describe("stamps", () => {
  it("are given for attendance, not for applying", () => {
    const w = world();
    w.run(w.oneDay, 0, { attend: false });
    expect(stampBalance(w.db, w.memberId)).toBe(0);
  });

  it("give one stamp per event even with several booths", () => {
    const w = world();
    w.run(w.oneDay, 0, { qty: 3 });
    expect(stampBalance(w.db, w.memberId)).toBe(1);
  });

  it("give one stamp for a 2-day event attended on both days", () => {
    const w = world();
    w.run(w.twoDay, 0);
    w.run(w.twoDay, 1);
    expect(stampBalance(w.db, w.memberId)).toBe(1);
  });

  it("give one stamp per date when the setting says so", () => {
    const w = world({ stampUnit: "eventDate" });
    w.run(w.twoDay, 0);
    w.run(w.twoDay, 1);
    expect(stampBalance(w.db, w.memberId)).toBe(2);
  });

  it("are taken back when attendance is undone, unless another day of the event still counts", () => {
    const w = world();
    const d1 = w.run(w.twoDay, 0);
    const d2 = w.run(w.twoDay, 1);
    w.db = A.setAttendance(w.db, { applicationId: d1, attendance: "absent" }, w.ctx());
    expect(stampBalance(w.db, w.memberId)).toBe(1);
    w.db = A.setAttendance(w.db, { applicationId: d2, attendance: "absent" }, w.ctx());
    expect(stampBalance(w.db, w.memberId)).toBe(0);
    w.db = A.setAttendance(w.db, { applicationId: d2, attendance: "attended" }, w.ctx());
    expect(stampBalance(w.db, w.memberId)).toBe(1);
  });

  it("cannot be recorded before the event date", () => {
    const w = world();
    const id = w.run(w.oneDay, 0, { attend: false });
    w.at("2026-04-04");
    expect(() => A.setAttendance(w.db, { applicationId: id, attendance: "attended" }, w.ctx())).toThrow(DomainError);
  });
});

describe("free-entry coupon", () => {
  it("is issued at 20 stamps and the balance goes back to 0", () => {
    const w = world();
    w.db = A.adjustStamps(w.db, { memberId: w.memberId, delta: 19, note: "移行" }, w.ctx());
    expect(availableCoupons(w.db, w.memberId)).toHaveLength(0);
    w.run(w.oneDay, 0);
    expect(availableCoupons(w.db, w.memberId)).toHaveLength(1);
    expect(stampBalance(w.db, w.memberId)).toBe(0);
    expect(w.db.notifications[0].title).toContain("スタンプ20個達成");
  });

  it("keeps counting up when the balance is not reset, one coupon per 20", () => {
    const w = world({ resetStampsOnReward: false });
    w.db = A.adjustStamps(w.db, { memberId: w.memberId, delta: 39, note: "移行" }, w.ctx());
    expect(availableCoupons(w.db, w.memberId)).toHaveLength(1);
    w.run(w.oneDay, 0);
    expect(stampBalance(w.db, w.memberId)).toBe(40);
    expect(availableCoupons(w.db, w.memberId)).toHaveLength(2);
  });

  it("makes one booth free, is marked used on attendance, and earns no stamp by default", () => {
    const w = world();
    w.db = A.issueManualCoupon(w.db, { memberId: w.memberId, note: "テスト" }, w.ctx());
    const couponId = w.db.coupons[0].id;
    const id = w.run(w.oneDay, 0, { qty: 2, couponId });
    const app = w.db.applications.find((a) => a.id === id)!;
    expect(app.subtotal).toBe(6000);
    expect(app.amount).toBe(3000);
    expect(w.db.coupons[0].status).toBe("used");
    expect(stampBalance(w.db, w.memberId)).toBe(0);
    expect(expiresAt(w.db, w.member())).toBe("2027-04-05"); // still extends membership
  });

  it("goes back to the member when the application is cancelled", () => {
    const w = world();
    w.db = A.issueManualCoupon(w.db, { memberId: w.memberId, note: "テスト" }, w.ctx());
    const id = w.run(w.oneDay, 0, { couponId: w.db.coupons[0].id, attend: false });
    expect(availableCoupons(w.db, w.memberId)).toHaveLength(0);
    w.db = A.cancelApplicationByVendor(w.db, { applicationId: id, memberId: w.memberId }, w.ctx());
    expect(availableCoupons(w.db, w.memberId)).toHaveLength(1);
  });
});

describe("applications", () => {
  it("reject a second application for the same date", () => {
    const w = world();
    w.run(w.oneDay, 0, { attend: false });
    expect(() =>
      A.submitApplication(w.db, { memberId: w.memberId, eventId: w.oneDay.id, eventDateId: w.oneDay.dates[0].id, items: [{ boothTypeId: w.oneDay.boothTypes[0].id, qty: 1 }], couponId: null }, w.ctx()),
    ).toThrow(DomainError);
  });

  it("every change leaves an audit log entry", () => {
    const w = world();
    const before = w.db.audit.length;
    w.run(w.oneDay, 0);
    expect(w.db.audit.length - before).toBe(3); // applied, accepted, attended
  });
});

describe("demo seed", () => {
  it("builds consistent data", () => {
    const db = seed("2026-12-14");
    const byName = (n: string) => db.members.find((m) => m.name === n)!;
    expect(stampBalance(db, byName("山田 花子").id)).toBe(19);
    expect(stampBalance(db, byName("佐藤 健一").id)).toBe(8); // 2-day event counted once
    expect(memberStatus(db, byName("田中 由美"))).toBe("expired");
    expect(memberStatus(db, byName("高橋 誠"))).toBe("expiring");
    expect(memberStatus(db, byName("伊藤 翔"))).toBe("pending");
    expect(db.settings.demoToday).toBeNull();
  });
});
