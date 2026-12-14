"use client";

import { Download } from "lucide-react";
import type { ReactNode } from "react";
import { jstToday } from "@/domain/dates";
import { CSV_EXPORTS, type CsvKind } from "@/domain/csv";
import { Button } from "@/components/ui";
import { downloadText, useDB, useRun } from "@/lib/store";

export const ADMIN_ACTOR = "運営スタッフ（デモ）";
export const useAdminRun = () => useRun(ADMIN_ACTOR);

export function CsvButton({ kind, label = "CSV出力" }: { kind: CsvKind; label?: string }) {
  const db = useDB();
  const { label: name, build } = CSV_EXPORTS[kind];
  return (
    <Button variant="secondary" size="sm" onClick={() => downloadText(`${name}_${jstToday()}.csv`, build(db))}>
      <Download size={15} aria-hidden />
      {label}
    </Button>
  );
}

export function PageHeader({ title, description, actions }: { title: string; description?: ReactNode; actions?: ReactNode }) {
  return (
    <div className="mb-5 flex flex-col gap-3 sm:mb-6 sm:flex-row sm:items-end sm:justify-between">
      <div className="min-w-0">
        <h1 className="text-[22px] font-bold leading-tight tracking-tight sm:text-2xl">{title}</h1>
        {description && <div className="mt-1.5 text-sm leading-relaxed text-slate-600">{description}</div>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

/** Shows `phone` below md and `desktop` from md up. */
export function Responsive({ phone, desktop }: { phone: ReactNode; desktop: ReactNode }) {
  return (
    <>
      <div className="md:hidden">{phone}</div>
      <div className="hidden md:block">{desktop}</div>
    </>
  );
}
