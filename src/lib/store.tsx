"use client";

/**
 * Demo storage: the whole DB lives in this browser's localStorage, so the demo needs no
 * server. Vendor and admin screens open in two tabs stay in sync through the storage event.
 * In production this is replaced by API calls to the server-side database; the domain
 * functions stay the same.
 */
import { createContext, useCallback, useContext, useSyncExternalStore, type ReactNode } from "react";
import { seed } from "@/domain/seed";
import { DomainError, type Ctx, type DB } from "@/domain/types";
import { useToast } from "@/components/toast";

const KEY = "tmc-demo-db-v1";
let current: DB | null = null;
const listeners = new Set<() => void>();
let storageHooked = false;

function emit() {
  listeners.forEach((l) => l());
}

function load(): DB {
  if (current) return current;
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as DB;
      if (parsed.version === 1) return (current = parsed);
    }
  } catch {
    // Corrupt data: start again from the seed.
  }
  current = seed();
  localStorage.setItem(KEY, JSON.stringify(current));
  return current;
}

/** Latest DB outside React (e.g. right after an action). */
export const getDB = (): DB => load();

export function saveDB(next: DB) {
  current = next;
  localStorage.setItem(KEY, JSON.stringify(next));
  emit();
}

export function resetDemo() {
  saveDB(seed());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  if (!storageHooked) {
    storageHooked = true;
    window.addEventListener("storage", (e) => {
      if (e.key !== KEY) return;
      current = null;
      emit();
    });
  }
  return () => listeners.delete(listener);
}

const DBContext = createContext<DB | null>(null);

export function DBProvider({ children }: { children: ReactNode }) {
  const db = useSyncExternalStore(subscribe, load, () => null);
  if (!db) {
    return <div className="flex min-h-screen items-center justify-center text-sm text-slate-500">読み込み中…</div>;
  }
  return <DBContext.Provider value={db}>{children}</DBContext.Provider>;
}

export function useDB(): DB {
  const db = useContext(DBContext);
  if (!db) throw new Error("useDB must be used inside DBProvider");
  return db;
}

type Action<A> = (db: DB, args: A, ctx: Ctx) => DB;

/** Runs a domain action as `actor`, saves the result, and shows errors as toasts. */
export function useRun(actor: string) {
  const toast = useToast();
  return useCallback(
    <A,>(action: Action<A>, args: A, success?: string): boolean => {
      try {
        saveDB(action(load(), args, { actor, now: new Date().toISOString() }));
        if (success) toast(success, "success");
        return true;
      } catch (e) {
        if (e instanceof DomainError) {
          toast(e.message, "error");
          return false;
        }
        throw e;
      }
    },
    [actor, toast],
  );
}

export function downloadText(filename: string, text: string, type = "text/csv;charset=utf-8") {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}
