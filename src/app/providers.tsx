"use client";

import type { ReactNode } from "react";
import { ToastProvider } from "@/components/toast";
import { ConfirmProvider } from "@/components/ui";
import { DBProvider } from "@/lib/store";

export function Providers({ children }: { children: ReactNode }) {
  return (
    <ToastProvider>
      <ConfirmProvider>
        <DBProvider>{children}</DBProvider>
      </ConfirmProvider>
    </ToastProvider>
  );
}
