/** Calendar date in JST, "YYYY-MM-DD". */
export type ISODate = string;
/** Timestamp, ISO 8601. */
export type ISODateTime = string;

export interface Settings {
  /** Stamps needed for one free-entry coupon (paper card: 20). */
  stampsForReward: number;
  /** What earns one stamp: one per event, or one per event date (multi-day events). */
  stampUnit: "event" | "eventDate";
  /** Subtract the reward threshold from the balance when a coupon is issued. */
  resetStampsOnReward: boolean;
  /** Whether attending with a free-entry coupon also earns a stamp. */
  stampOnFreeEntry: boolean;
  /** Whether re-joining after expiry clears the stamp balance. */
  resetStampsOnRejoin: boolean;
  joinFee: number;
  /** Membership is valid for this many months after the last attendance (or joining). */
  validityMonths: number;
  /** Members expiring within this many days are flagged and can be notified. */
  expiryNoticeDays: number;
  /** Demo only: pretend today is this date. null = real date (JST). */
  demoToday: ISODate | null;
}

export interface Member {
  id: string;
  memberNo: string;
  name: string;
  kana: string;
  shopName: string;
  phone: string;
  lineUserId: string | null;
  lineDisplayName: string | null;
  /** Start of the current membership period (reset on re-join). */
  joinedAt: ISODate;
  joinFeePaidAt: ISODate | null;
  /** Last attendance carried over from the paper card, used until a newer attendance exists. */
  migratedLastAttendedAt: ISODate | null;
  /** Manual expiry set by staff. The effective expiry is the later of this and the computed one. */
  expiryOverride: ISODate | null;
  note: string;
  createdAt: ISODateTime;
}

export interface Venue {
  id: string;
  name: string;
  address: string;
}

export interface BoothType {
  id: string;
  name: string;
  fee: number;
  capacity: number;
}

export interface EventDate {
  id: string;
  date: ISODate;
}

export interface MarketEvent {
  id: string;
  name: string;
  venueId: string;
  dates: EventDate[];
  boothTypes: BoothType[];
  applyDeadline: ISODate;
  published: boolean;
  description: string;
}

export type ApplicationStatus = "submitted" | "accepted" | "waitlisted" | "rejected" | "cancelled";
export type PaymentStatus = "unpaid" | "paid" | "free";
export type AttendanceStatus = "pending" | "attended" | "absent";

export interface ApplicationItem {
  boothTypeId: string;
  qty: number;
}

export interface Application {
  id: string;
  appNo: string;
  memberId: string;
  eventId: string;
  eventDateId: string;
  items: ApplicationItem[];
  /** Total fee before the coupon discount. */
  subtotal: number;
  /** Amount to pay after the coupon discount. */
  amount: number;
  couponId: string | null;
  status: ApplicationStatus;
  payment: { status: PaymentStatus; paidAt: ISODate | null; method: string | null };
  attendance: AttendanceStatus;
  attendedAt: ISODateTime | null;
  note: string;
  createdAt: ISODateTime;
}

export type StampKind =
  | "attendance"
  | "attendance_revoked"
  | "reward_issued"
  | "manual"
  | "migration"
  | "rejoin_reset";

export interface StampEntry {
  id: string;
  memberId: string;
  delta: number;
  kind: StampKind;
  eventId: string | null;
  applicationId: string | null;
  note: string;
  at: ISODateTime;
  actor: string;
}

export type CouponStatus = "issued" | "used" | "void";

export interface Coupon {
  id: string;
  code: string;
  memberId: string;
  issuedAt: ISODate;
  status: CouponStatus;
  /** Application the coupon is attached to (reserved), if any. */
  applicationId: string | null;
  usedAt: ISODate | null;
  /** "reward" = issued automatically for reaching the stamp threshold. */
  source: "reward" | "manual";
  note: string;
}

export interface AuditLog {
  id: string;
  at: ISODateTime;
  actor: string;
  action: string;
  target: string;
  detail: string;
}

export interface LineNotification {
  id: string;
  memberId: string;
  at: ISODateTime;
  title: string;
  body: string;
}

export interface DB {
  version: number;
  settings: Settings;
  members: Member[];
  venues: Venue[];
  events: MarketEvent[];
  applications: Application[];
  stamps: StampEntry[];
  coupons: Coupon[];
  audit: AuditLog[];
  notifications: LineNotification[];
  seq: { member: number; application: number; coupon: number; id: number };
  /** Demo only: which LINE account the vendor screen is "logged in" as. */
  demo: {
    currentLineUserId: string | null;
    lineAccounts: { userId: string; displayName: string }[];
    /** When each member last opened their notifications (for the unread badge). */
    seen?: Record<string, ISODateTime>;
  };
}

export interface Ctx {
  actor: string;
  now: ISODateTime;
}

export class DomainError extends Error {}
