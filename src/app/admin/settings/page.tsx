"use client";

import { useState } from "react";
import { updateSettings } from "@/domain/actions";
import { addDays, jstToday } from "@/domain/dates";
import type { Settings } from "@/domain/types";
import { Button, Card, Field, Input, Select, useConfirm } from "@/components/ui";
import { getDB, resetDemo, useDB } from "@/lib/store";
import { useToast } from "@/components/toast";
import { PageHeader, useAdminRun } from "../shared";

export default function SettingsPage() {
  const db = useDB();
  const run = useAdminRun();
  const toast = useToast();
  const confirm = useConfirm();
  const [s, setS] = useState<Settings>(db.settings);
  const set = <K extends keyof Settings>(k: K, v: Settings[K]) => setS({ ...s, [k]: v });
  const bool = (k: "resetStampsOnReward" | "stampOnFreeEntry" | "resetStampsOnRejoin", yes: string, no: string) => (
    <Select value={s[k] ? "1" : "0"} onChange={(e) => set(k, e.target.value === "1")}>
      <option value="1">{yes}</option>
      <option value="0">{no}</option>
    </Select>
  );

  return (
    <>
      <PageHeader title="ルール設定" description="会員制度のルールです。運用中に変更した場合、以後の処理から適用されます（変更は操作履歴に残ります）。" />
      <div className="grid gap-6 lg:grid-cols-2">
        <Card title="会員制度">
          <div className="space-y-5">
            <div className="grid grid-cols-2 gap-x-3 gap-y-4">
              <Field label="入会金（円）">
                <Input type="number" min={0} value={s.joinFee} onChange={(e) => set("joinFee", Number(e.target.value))} />
              </Field>
              <Field label="有効期間（か月）" hint="最終出店日からの期間">
                <Input type="number" min={1} value={s.validityMonths} onChange={(e) => set("validityMonths", Number(e.target.value))} />
              </Field>
              <Field label="特典に必要なスタンプ数">
                <Input type="number" min={1} value={s.stampsForReward} onChange={(e) => set("stampsForReward", Number(e.target.value))} />
              </Field>
              <Field label="期限間近とする日数">
                <Input type="number" min={1} value={s.expiryNoticeDays} onChange={(e) => set("expiryNoticeDays", Number(e.target.value))} />
              </Field>
            </div>
            <Field label="複数日開催のイベントのスタンプ" hint="複数ブースで出店した場合は、どちらの設定でも1個です。">
              <Select value={s.stampUnit} onChange={(e) => set("stampUnit", e.target.value as Settings["stampUnit"])}>
                <option value="event">1イベントにつき1個</option>
                <option value="eventDate">1開催日につき1個</option>
              </Select>
            </Field>
            <Field label="特典発行後のスタンプ">{bool("resetStampsOnReward", "0個に戻す（20個を使用）", "そのまま数え続ける（20個ごとに発行）")}</Field>
            <Field label="無料出店券で出店した回のスタンプ">{bool("stampOnFreeEntry", "付与する", "付与しない")}</Field>
            <Field label="失効後に再入会した場合のスタンプ">{bool("resetStampsOnRejoin", "0個に戻す", "引き継ぐ")}</Field>
            <p className="rounded-xl bg-amber-50 p-3 text-xs leading-relaxed text-amber-900">
              ご提案書の「仕様確認のご質問」に対応する項目です。ご回答に合わせて初期値を設定します。
            </p>
            <Button className="w-full sm:w-auto" onClick={() => run(updateSettings, { patch: { ...s, demoToday: db.settings.demoToday } }, "設定を保存しました")}>
              設定を保存
            </Button>
          </div>
        </Card>

        <Card title="デモ用の操作">
          <div className="space-y-4">
            <Field label="デモ用の日付" hint="日付を進めて、有効期限切れや期限間近の表示を確認できます。">
              <div className="flex gap-2">
                <Input type="date" value={db.settings.demoToday ?? ""} onChange={(e) => run(updateSettings, { patch: { demoToday: e.target.value || null } })} />
                <Button variant="secondary" onClick={() => run(updateSettings, { patch: { demoToday: null } }, "実際の日付に戻しました")}>
                  今日に戻す
                </Button>
              </div>
            </Field>
            <div className="flex flex-wrap gap-2">
              {[30, 180, 365].map((n) => (
                <Button
                  key={n}
                  size="sm"
                  variant="secondary"
                  onClick={() => run(updateSettings, { patch: { demoToday: addDays(db.settings.demoToday ?? jstToday(), n) } }, `${n}日進めました`)}
                >
                  {n}日進める
                </Button>
              ))}
            </div>
            <div className="border-t border-slate-100 pt-4">
              <Button
                variant="danger"
                onClick={async () => {
                  if (await confirm({ title: "デモデータを初期化", message: "会員・申込・設定など、すべてのデモデータが初期状態に戻ります。", confirmLabel: "初期化する", danger: true })) {
                    resetDemo();
                    setS(getDB().settings);
                    toast("デモデータを初期状態に戻しました", "success");
                  }
                }}
              >
                デモデータを初期化
              </Button>
            </div>
          </div>
        </Card>
      </div>
    </>
  );
}
