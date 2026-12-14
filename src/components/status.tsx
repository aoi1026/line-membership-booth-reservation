"use client";

import { APP_STATUS_LABEL, ATTENDANCE_LABEL, MEMBER_STATUS_LABEL, PAYMENT_LABEL, type MemberStatus } from "@/domain/rules";
import type { Application } from "@/domain/types";
import { Badge, type Tone } from "./ui";

const MEMBER_TONE: Record<MemberStatus, Tone> = { pending: "amber", active: "green", expiring: "amber", expired: "red" };
const APP_TONE: Record<Application["status"], Tone> = { submitted: "blue", accepted: "green", waitlisted: "violet", rejected: "red", cancelled: "gray" };
const PAY_TONE: Record<Application["payment"]["status"], Tone> = { unpaid: "amber", paid: "green", free: "violet" };
const ATT_TONE: Record<Application["attendance"], Tone> = { pending: "gray", attended: "green", absent: "red" };

export const MemberStatusBadge = ({ status }: { status: MemberStatus }) => <Badge tone={MEMBER_TONE[status]}>{MEMBER_STATUS_LABEL[status]}</Badge>;
export const AppStatusBadge = ({ status }: { status: Application["status"] }) => <Badge tone={APP_TONE[status]}>{APP_STATUS_LABEL[status]}</Badge>;
export const PaymentBadge = ({ status }: { status: Application["payment"]["status"] }) => <Badge tone={PAY_TONE[status]}>{PAYMENT_LABEL[status]}</Badge>;
export const AttendanceBadge = ({ status }: { status: Application["attendance"] }) => <Badge tone={ATT_TONE[status]}>{ATTENDANCE_LABEL[status]}</Badge>;
