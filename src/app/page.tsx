"use client";

import { LayoutDashboard, RotateCcw, Smartphone } from "lucide-react";
import Link from "next/link";
import { Button, useConfirm } from "@/components/ui";
import { useToast } from "@/components/toast";
import { resetDemo } from "@/lib/store";

const SCENARIOS = [
  {
    title: "当日受付でスタンプ20個を達成する",
    steps: [
      "出店者画面（山田 花子さん）で、会員証のスタンプが19個であることを確認",
      "管理画面の「当日受付」で、本日の「駅前朝市マルシェ」の山田さんを「出店済み」にする",
      "出店者画面に戻ると、スタンプ20個達成で無料出店券が届き、有効期限も1年延長されています",
    ],
  },
  {
    title: "申込から出店確定まで",
    steps: [
      "出店者画面の「申込む」から、年末マルシェなどに申し込む（無料出店券も選べます）",
      "管理画面の「出店申込」で受付・入金確認をする",
      "出店者画面の「申込状況」と「お知らせ」に反映されます",
    ],
  },
  {
    title: "新規登録と紙の会員証からの移行",
    steps: [
      "出店者画面の上部で「新しいLINEユーザー」に切り替え",
      "新規会員登録、または紙の会員証の連携（会員番号 TMC-00006 / 電話 090-7777-8888）を試す",
      "失効した会員の表示は「ゆみ」、期限間近は「たかはし木工」で確認できます",
    ],
  },
];

export default function Home() {
  const toast = useToast();
  const confirm = useConfirm();
  return (
    <main className="mx-auto max-w-4xl px-5 pb-[calc(40px+env(safe-area-inset-bottom))] pt-[calc(32px+env(safe-area-inset-top))] sm:px-6 sm:py-16">
      <p className="text-sm font-medium text-emerald-700">デモ版</p>
      <h1 className="mt-1 text-[26px] font-bold leading-tight tracking-tight sm:text-4xl">マルシェ会員・出店予約システム</h1>
      <p className="mt-4 max-w-2xl text-[15px] leading-relaxed text-slate-600 sm:text-base">
        出店者はLINEから会員証の表示・出店申込を行い、運営は管理画面で会員・申込・入金・出店実績・特典を一元管理します。
        会員ルール（出店実績にもとづくスタンプ付与と有効期限の延長、20個で無料出店券）は自動で処理されます。
      </p>

      <div className="mt-8 grid gap-4 sm:grid-cols-2">
        <Link href="/liff" className="group rounded-3xl bg-white p-5 ring-1 ring-slate-200 transition hover:ring-2 hover:ring-[#06C755] active:bg-slate-50 sm:p-6">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#06C755] text-white">
            <Smartphone size={22} />
          </div>
          <h2 className="mt-4 text-lg font-semibold">出店者画面（LINE）</h2>
          <p className="mt-1 text-sm leading-relaxed text-slate-600">LINEのリッチメニューから開く画面です。会員証・出店申込・申込状況・履歴・お知らせ。</p>
        </Link>
        <Link href="/admin" className="group rounded-3xl bg-white p-5 ring-1 ring-slate-200 transition hover:ring-2 hover:ring-slate-900 active:bg-slate-50 sm:p-6">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-slate-900 text-white">
            <LayoutDashboard size={22} />
          </div>
          <h2 className="mt-4 text-lg font-semibold">運営者向け管理画面</h2>
          <p className="mt-1 text-sm leading-relaxed text-slate-600">会員・イベント・申込・入金・当日受付・特典・CSV出力・操作履歴・ルール設定。</p>
        </Link>
      </div>

      <h2 className="mt-12 text-lg font-semibold">お試しいただきたい操作</h2>
      <p className="mt-1 text-sm text-slate-600">出店者画面と管理画面を別々のタブで開くと、操作がすぐに反映される様子をご覧いただけます。</p>
      <div className="mt-4 grid gap-4 md:grid-cols-3">
        {SCENARIOS.map((s) => (
          <div key={s.title} className="rounded-3xl bg-white p-5 ring-1 ring-slate-200">
            <h3 className="font-semibold">{s.title}</h3>
            <ol className="mt-3 list-decimal space-y-2 pl-5 text-sm leading-relaxed text-slate-600 marker:font-bold marker:text-slate-400">
              {s.steps.map((step) => (
                <li key={step}>{step}</li>
              ))}
            </ol>
          </div>
        ))}
      </div>

      <div className="mt-10 flex flex-col gap-4 rounded-3xl bg-white p-5 text-sm leading-relaxed text-slate-600 ring-1 ring-slate-200 sm:flex-row sm:items-center">
        <p className="min-w-0 flex-1">
          このデモのデータはお使いのブラウザ内にのみ保存され、外部には送信されません。LINEログインは模擬的に切り替えられるようにしています。
        </p>
        <Button
          variant="secondary"
          onClick={async () => {
            if (await confirm({ title: "デモデータを初期化", message: "会員・申込・設定など、すべてのデモデータが初期状態に戻ります。", confirmLabel: "初期化する", danger: true })) {
              resetDemo();
              toast("デモデータを初期状態に戻しました", "success");
            }
          }}
        >
          <RotateCcw size={16} />
          デモデータを初期化
        </Button>
      </div>
    </main>
  );
}
