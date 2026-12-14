"use client";

import { ChevronLeft, IdCard, UserPlus } from "lucide-react";
import { useState } from "react";
import { linkLineAccount, registerMember } from "@/domain/actions";
import { yen } from "@/domain/dates";
import { Button, Checkbox, Field, Input } from "@/components/ui";
import { useDB, useRun } from "@/lib/store";

export function Onboarding({ lineUser }: { lineUser: { userId: string; displayName: string } }) {
  const db = useDB();
  const run = useRun(`出店者（${lineUser.displayName}）`);
  const [mode, setMode] = useState<"choose" | "new" | "link">("choose");
  const [form, setForm] = useState({ name: "", kana: "", shopName: "", phone: "" });
  const [agree, setAgree] = useState(false);
  const [link, setLink] = useState({ memberNo: "", phone: "" });
  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement>) => setForm({ ...form, [k]: e.target.value });

  const back = (
    <button type="button" onClick={() => setMode("choose")} className="-ml-2 mb-1 inline-flex h-10 items-center gap-0.5 rounded-lg pl-1 pr-2 text-sm font-bold text-emerald-700 active:bg-emerald-50">
      <ChevronLeft size={18} aria-hidden />
      戻る
    </button>
  );

  if (mode === "choose") {
    return (
      <div className="space-y-4 pt-2">
        <div className="rounded-3xl bg-white p-6 text-center ring-1 ring-slate-200">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-emerald-50 text-[#06C755]">
            <IdCard size={30} aria-hidden />
          </div>
          <p className="mt-4 text-lg font-bold">{lineUser.displayName} さん、ようこそ</p>
          <p className="phrase mt-2 text-sm leading-relaxed text-slate-600">LINEで会員証の表示や出店申込ができます。はじめに会員登録をお願いします。</p>
        </div>
        <Button variant="line" size="lg" className="w-full" onClick={() => setMode("new")}>
          <UserPlus size={20} aria-hidden />
          新しく会員登録する
        </Button>
        <Button variant="secondary" size="lg" className="w-full" onClick={() => setMode("link")}>
          <IdCard size={20} aria-hidden />
          紙の会員証をお持ちの方
        </Button>
        <dl className="grid grid-cols-3 gap-2 pt-2 text-center">
          {[
            ["入会金", yen(db.settings.joinFee)],
            ["有効期限", "最終出店から1年"],
            ["特典", `${db.settings.stampsForReward}回で1回無料`],
          ].map(([k, v]) => (
            <div key={k} className="rounded-2xl bg-white px-2 py-3 ring-1 ring-slate-200">
              <dt className="text-[11px] font-semibold text-slate-500">{k}</dt>
              <dd className="phrase mt-0.5 text-xs font-bold leading-snug">{v}</dd>
            </div>
          ))}
        </dl>
      </div>
    );
  }

  if (mode === "link") {
    return (
      <form
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          run(linkLineAccount, { ...link, lineUserId: lineUser.userId, lineDisplayName: lineUser.displayName }, "会員証とLINEを連携しました");
        }}
      >
        {back}
        <div>
          <h2 className="text-xl font-bold">紙の会員証とLINEを連携</h2>
          <p className="mt-1.5 text-sm leading-relaxed text-slate-600">会員証に記載の会員番号と、ご登録の電話番号を入力してください。スタンプ数と有効期限はそのまま引き継がれます。</p>
        </div>
        <div className="space-y-4 rounded-2xl bg-white p-4 ring-1 ring-slate-200">
          <Field label="会員番号" hint="デモ用：TMC-00006 / 090-7777-8888 で連携できます">
            <Input value={link.memberNo} onChange={(e) => setLink({ ...link, memberNo: e.target.value })} placeholder="TMC-00000" autoCapitalize="characters" autoComplete="off" />
          </Field>
          <Field label="電話番号">
            <Input value={link.phone} onChange={(e) => setLink({ ...link, phone: e.target.value })} type="tel" inputMode="tel" placeholder="090-0000-0000" autoComplete="tel" />
          </Field>
        </div>
        <Button variant="line" size="lg" className="w-full" type="submit" disabled={!link.memberNo || !link.phone}>
          連携する
        </Button>
      </form>
    );
  }

  return (
    <form
      className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        if (agree) run(registerMember, { ...form, lineUserId: lineUser.userId, lineDisplayName: lineUser.displayName }, "会員登録を受け付けました");
      }}
    >
      {back}
      <h2 className="text-xl font-bold">会員登録</h2>
      <div className="space-y-4 rounded-2xl bg-white p-4 ring-1 ring-slate-200">
        <Field label="お名前（必須）">
          <Input value={form.name} onChange={set("name")} placeholder="山田 花子" autoComplete="name" />
        </Field>
        <Field label="フリガナ（必須）">
          <Input value={form.kana} onChange={set("kana")} placeholder="ヤマダ ハナコ" />
        </Field>
        <Field label="屋号・店名">
          <Input value={form.shopName} onChange={set("shopName")} placeholder="花子の手しごと" autoComplete="organization" />
        </Field>
        <Field label="電話番号（必須）">
          <Input value={form.phone} onChange={set("phone")} type="tel" inputMode="tel" placeholder="090-0000-0000" autoComplete="tel" />
        </Field>
      </div>
      <div className="rounded-2xl bg-white p-4 text-[13px] leading-relaxed text-slate-600 ring-1 ring-slate-200">
        <p className="font-bold text-slate-800">会員規約（抜粋）</p>
        <ul className="mt-2 list-disc space-y-1 pl-4">
          <li>入会金は{yen(db.settings.joinFee)}です。ご入金の確認後に会員資格が有効になります。</li>
          <li>出店1回につきスタンプ1個。{db.settings.stampsForReward}個で出店料1回分が無料になります。</li>
          <li>有効期限は最終出店日から1年間です。1年間出店がない場合は失効します。</li>
        </ul>
        <div className="mt-3 border-t border-slate-100 pt-2">
          <Checkbox checked={agree} onChange={setAgree} label="会員規約に同意する" />
        </div>
      </div>
      <Button variant="line" size="lg" className="w-full" type="submit" disabled={!agree}>
        登録する
      </Button>
    </form>
  );
}
