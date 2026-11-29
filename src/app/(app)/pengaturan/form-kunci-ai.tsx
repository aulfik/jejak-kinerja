"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Eye, EyeOff, KeyRound, Trash2 } from "lucide-react";
import { Button, Tag, inputClass, selectClass } from "@/components/notion/ui";
import { usePenjagaPerubahan } from "@/components/penjaga-perubahan";
import {
  LABEL_PENYEDIA_KUNCI_AI,
  PENYEDIA_KUNCI_AI,
  PILIHAN_MODEL_ANTHROPIC,
  PILIHAN_MODEL_OPENAI,
  type PenyediaKunciAi,
  type RingkasanKunciAi,
} from "@/lib/kunci-ai";

export function FormKunciAi({ awal }: { awal: RingkasanKunciAi }) {
  const router = useRouter();
  const [ringkas, setRingkas] = useState<RingkasanKunciAi>(awal);
  const [penyedia, setPenyedia] = useState<PenyediaKunciAi>(awal.penyedia);
  const [modelAnthropic, setModelAnthropic] = useState(awal.modelAnthropic);
  const [modelOpenai, setModelOpenai] = useState(awal.modelOpenai);
  const [anthropicKey, setAnthropicKey] = useState("");
  const [openaiKey, setOpenaiKey] = useState("");
  const [lihatAnthropic, setLihatAnthropic] = useState(false);
  const [lihatOpenai, setLihatOpenai] = useState(false);
  const [sibuk, setSibuk] = useState(false);
  const [status, setStatus] = useState<string | null>(null);
  const [galat, setGalat] = useState<string | null>(null);

  const adaPerubahan =
    penyedia !== ringkas.penyedia ||
    modelAnthropic !== ringkas.modelAnthropic ||
    modelOpenai !== ringkas.modelOpenai ||
    anthropicKey.trim().length > 0 ||
    openaiKey.trim().length > 0;

  usePenjagaPerubahan({
    aktif: adaPerubahan,
    judul: "Pengaturan kunci AI belum disimpan",
    pesan: "Perubahan penyedia AI, model, atau API key pribadi belum disimpan.",
  });

  async function simpan(e: React.FormEvent) {
    e.preventDefault();
    setSibuk(true);
    setStatus(null);
    setGalat(null);
    try {
      const res = await fetch("/api/pengguna/kunci-ai", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          penyedia,
          modelAnthropic,
          modelOpenai,
          ...(anthropicKey.trim() ? { anthropicKey: anthropicKey.trim() } : {}),
          ...(openaiKey.trim() ? { openaiKey: openaiKey.trim() } : {}),
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json.galat ?? "Gagal menyimpan pengaturan kunci API.");
      const baru = json as RingkasanKunciAi;
      setRingkas(baru);
      setPenyedia(baru.penyedia);
      setModelAnthropic(baru.modelAnthropic);
      setModelOpenai(baru.modelOpenai);
      setAnthropicKey("");
      setOpenaiKey("");
      setStatus("Pengaturan kunci API pribadi tersimpan.");
      router.refresh();
    } catch (err) {
      setGalat(err instanceof Error ? err.message : "Gagal menyimpan pengaturan kunci API.");
    } finally {
      setSibuk(false);
    }
  }

  async function hapusKunci(target: "anthropic" | "openai") {
    setSibuk(true);
    setStatus(null);
    setGalat(null);
    try {
      const res = await fetch(`/api/pengguna/kunci-ai?target=${target}`, { method: "DELETE" });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json.galat ?? "Gagal menghapus kunci API.");
      const baru = json as RingkasanKunciAi;
      setRingkas(baru);
      setPenyedia(baru.penyedia);
      if (target === "anthropic") setAnthropicKey("");
      if (target === "openai") setOpenaiKey("");
      setStatus(
        target === "anthropic"
          ? "Kunci API Anthropic pribadi dihapus."
          : "Kunci API OpenAI pribadi dihapus.",
      );
      router.refresh();
    } catch (err) {
      setGalat(err instanceof Error ? err.message : "Gagal menghapus kunci API.");
    } finally {
      setSibuk(false);
    }
  }

  return (
    <form onSubmit={simpan} className="space-y-4">
      <fieldset className="space-y-2">
        <legend className="text-[12px] font-medium text-slate-700">Penyedia AI aktif</legend>
        <div role="radiogroup" aria-label="Penyedia AI aktif" className="flex flex-wrap gap-2">
          {PENYEDIA_KUNCI_AI.map((p) => {
            const aktif = penyedia === p;
            return (
              <button
                key={p}
                type="button"
                role="radio"
                aria-checked={aktif}
                onClick={() => setPenyedia(p)}
                className={`inline-flex items-center gap-1.5 rounded-md border px-3 py-1.5 text-[13px] transition-colors ${
                  aktif
                    ? "border-blue-600 bg-blue-50 font-medium text-blue-800"
                    : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                }`}
              >
                <KeyRound className="size-3.5" aria-hidden="true" />
                <span>{LABEL_PENYEDIA_KUNCI_AI[p]}</span>
              </button>
            );
          })}
        </div>
      </fieldset>

      <div className="grid gap-4 md:grid-cols-2">
        {/* Kartu Anthropic */}
        <div className="rounded-lg border border-slate-200 bg-slate-50/40 p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-[13px] font-semibold text-slate-900">Anthropic (Claude)</span>
            {ringkas.adaAnthropic ? (
              <Tag color="green" className="shrink-0">
                Tersimpan ({ringkas.hintAnthropic})
              </Tag>
            ) : (
              <Tag color="gray" className="shrink-0">
                Belum diisi
              </Tag>
            )}
          </div>

          <label className="block text-[12px] font-medium text-slate-700">
            API Key Anthropic
            <div className="mt-1 flex gap-1.5">
              <input
                type={lihatAnthropic ? "text" : "password"}
                autoComplete="off"
                value={anthropicKey}
                onChange={(e) => setAnthropicKey(e.target.value)}
                placeholder={ringkas.adaAnthropic ? "Isi untuk mengganti kunci tersimpan" : "sk-ant-api03-..."}
                aria-label="API Key Anthropic"
                className={`${inputClass} flex-1`}
              />
              <button
                type="button"
                onClick={() => setLihatAnthropic((v) => !v)}
                aria-label={lihatAnthropic ? "Sembunyikan kunci Anthropic" : "Tampilkan kunci Anthropic"}
                className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-md border border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
              >
                {lihatAnthropic ? <EyeOff className="size-3.5" /> : <Eye className="size-3.5" />}
              </button>
            </div>
          </label>

          <label className="block text-[12px] font-medium text-slate-700">
            Model Anthropic
            <select
              aria-label="Model Anthropic"
              value={modelAnthropic}
              onChange={(e) => setModelAnthropic(e.target.value)}
              className={`${selectClass} mt-1 block w-full`}
            >
              {PILIHAN_MODEL_ANTHROPIC.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.label}
                </option>
              ))}
            </select>
          </label>

          {ringkas.adaAnthropic && (
            <Button
              type="button"
              variant="white"
              size="xs"
              disabled={sibuk}
              onClick={() => hapusKunci("anthropic")}
            >
              <Trash2 className="size-3.5" aria-hidden="true" />
              <span>Hapus kunci Anthropic</span>
            </Button>
          )}
        </div>

        {/* Kartu OpenAI */}
        <div className="rounded-lg border border-slate-200 bg-slate-50/40 p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-[13px] font-semibold text-slate-900">OpenAI (GPT)</span>
            {ringkas.adaOpenai ? (
              <Tag color="green" className="shrink-0">
                Tersimpan ({ringkas.hintOpenai})
              </Tag>
            ) : (
              <Tag color="gray" className="shrink-0">
                Belum diisi
              </Tag>
            )}
          </div>

          <label className="block text-[12px] font-medium text-slate-700">
            API Key OpenAI
            <div className="mt-1 flex gap-1.5">
              <input
                type={lihatOpenai ? "text" : "password"}
                autoComplete="off"
                value={openaiKey}
                onChange={(e) => setOpenaiKey(e.target.value)}
                placeholder={ringkas.adaOpenai ? "Isi untuk mengganti kunci tersimpan" : "sk-proj-..."}
                aria-label="API Key OpenAI"
                className={`${inputClass} flex-1`}
              />
              <button
                type="button"
                onClick={() => setLihatOpenai((v) => !v)}
                aria-label={lihatOpenai ? "Sembunyikan kunci OpenAI" : "Tampilkan kunci OpenAI"}
                className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-md border border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
              >
                {lihatOpenai ? <EyeOff className="size-3.5" /> : <Eye className="size-3.5" />}
              </button>
            </div>
          </label>

          <label className="block text-[12px] font-medium text-slate-700">
            Model OpenAI
            <select
              aria-label="Model OpenAI"
              value={modelOpenai}
              onChange={(e) => setModelOpenai(e.target.value)}
              className={`${selectClass} mt-1 block w-full`}
            >
              {PILIHAN_MODEL_OPENAI.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.label}
                </option>
              ))}
            </select>
          </label>

          {ringkas.adaOpenai && (
            <Button
              type="button"
              variant="white"
              size="xs"
              disabled={sibuk}
              onClick={() => hapusKunci("openai")}
            >
              <Trash2 className="size-3.5" aria-hidden="true" />
              <span>Hapus kunci OpenAI</span>
            </Button>
          )}
        </div>
      </div>

      {status && (
        <p role="status" className="rounded-md border border-green-200 bg-green-50 px-3.5 py-2.5 text-[13px] text-green-900">
          {status}
        </p>
      )}
      {galat && (
        <p role="alert" className="rounded-md border border-red-200 bg-red-50 px-3.5 py-2.5 text-[13px] text-red-900">
          {galat}
        </p>
      )}

      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-[12px] text-slate-600">
          Kunci dienkripsi AES-256-GCM di server dan tidak pernah dikirim balik utuh ke browser. Memakai kunci sendiri
          tidak memotong kredit layanan.
        </p>
        <Button type="submit" variant="blue" size="sm" disabled={sibuk}>
          {sibuk ? "Menyimpan…" : "Simpan pengaturan AI"}
        </Button>
      </div>
    </form>
  );
}
