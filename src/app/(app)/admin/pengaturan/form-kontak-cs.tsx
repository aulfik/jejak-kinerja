"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { inputClass } from "@/components/notion/ui";
import { bersihkanHandleTelegram, bersihkanNomorWa, tautanTelegram, tautanWa } from "@/lib/kontak";

export function FormKontakCs({
  awalDb,
  fallbackEnv,
}: {
  awalDb: { telegram: string | null; wa: string | null };
  fallbackEnv: { telegram: string | null; wa: string | null };
}) {
  const router = useRouter();
  const [telegram, setTelegram] = useState(awalDb.telegram ?? "");
  const [wa, setWa] = useState(awalDb.wa ?? "");
  const [status, setStatus] = useState<"diam" | "sibuk" | "tersimpan" | string>("diam");

  const telegramBersih = bersihkanHandleTelegram(telegram);
  const waBersih = bersihkanNomorWa(wa);
  const linkTelegram = tautanTelegram(telegramBersih ?? fallbackEnv.telegram);
  const linkWa = tautanWa(waBersih ?? fallbackEnv.wa);

  async function simpan(nilaiTg: string, nilaiWa: string) {
    setStatus("sibuk");
    try {
      const res = await fetch("/api/admin/kontak-cs", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          telegram: nilaiTg.trim() || null,
          wa: nilaiWa.trim() || null,
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json.galat ?? "Gagal menyimpan kontak CS.");
      setTelegram(json.tersimpan?.telegram ?? "");
      setWa(json.tersimpan?.wa ?? "");
      setStatus("tersimpan");
      router.refresh();
    } catch (e) {
      setStatus(e instanceof Error ? e.message : "Gagal menyimpan kontak CS.");
    }
  }

  return (
    <div className="space-y-4 text-[13px]">
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="block">
          <span className="text-[12px] font-medium text-slate-600">Username CS Telegram</span>
          <input
            value={telegram}
            onChange={(e) => {
              setTelegram(e.target.value);
              setStatus("diam");
            }}
            maxLength={120}
            placeholder={fallbackEnv.telegram ? `@${fallbackEnv.telegram} (dari env)` : "Mis. cs_jejakkinerja atau @cs_jejakkinerja"}
            className={inputClass}
          />
          <span className="mt-1 block text-[11px] text-slate-500">
            {linkTelegram ? (
              <>
                Pratinjau:{" "}
                <a href={linkTelegram} target="_blank" rel="noopener noreferrer" className="text-blue-700 hover:underline">
                  {linkTelegram}
                </a>
                {!telegramBersih && fallbackEnv.telegram ? " (mengikuti env)" : ""}
              </>
            ) : (
              "Kosong (tautan CS Telegram tidak ditampilkan)"
            )}
          </span>
        </label>

        <label className="block">
          <span className="text-[12px] font-medium text-slate-600">Nomor WhatsApp Bisnis CS</span>
          <input
            value={wa}
            onChange={(e) => {
              setWa(e.target.value);
              setStatus("diam");
            }}
            maxLength={40}
            placeholder={fallbackEnv.wa ? `${fallbackEnv.wa} (dari env)` : "Mis. 6281234567890"}
            className={inputClass}
          />
          <span className="mt-1 block text-[11px] text-slate-500">
            {linkWa ? (
              <>
                Pratinjau:{" "}
                <a href={linkWa} target="_blank" rel="noopener noreferrer" className="text-blue-700 hover:underline">
                  {linkWa}
                </a>
                {!waBersih && fallbackEnv.wa ? " (mengikuti env)" : ""}
              </>
            ) : (
              "Kosong (tautan WhatsApp CS tidak ditampilkan)"
            )}
          </span>
        </label>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => void simpan(telegram, wa)}
          disabled={status === "sibuk"}
          className="rounded-md bg-slate-900 px-3.5 py-1.5 font-medium text-white hover:bg-slate-800 disabled:opacity-50"
        >
          {status === "sibuk" ? "Menyimpan…" : "Simpan Kontak CS"}
        </button>
        <button
          type="button"
          onClick={() => void simpan("", "")}
          disabled={status === "sibuk"}
          className="rounded-md border border-slate-200 px-3 py-1.5 text-slate-600 hover:bg-slate-50 disabled:opacity-50"
        >
          Kosongkan / Ikuti Env
        </button>
        {status === "tersimpan" && (
          <span role="status" className="text-emerald-700">
            Kontak CS tersimpan dan halaman publik diperbarui.
          </span>
        )}
        {!["diam", "sibuk", "tersimpan"].includes(status) && (
          <span role="alert" className="text-red-700">
            {status}
          </span>
        )}
      </div>
    </div>
  );
}
