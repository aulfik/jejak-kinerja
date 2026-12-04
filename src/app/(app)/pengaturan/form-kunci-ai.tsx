"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Eye, EyeOff, KeyRound, PlugZap, Trash2 } from "lucide-react";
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

type HasilUjiKunci = {
  ok: boolean;
  teks: string;
};

export function FormKunciAi({ awal }: { awal: RingkasanKunciAi }) {
  const router = useRouter();
  const [ringkas, setRingkas] = useState<RingkasanKunciAi>(awal);
  const [penyedia, setPenyedia] = useState<PenyediaKunciAi>(awal.penyedia);
  const [modelAnthropic, setModelAnthropic] = useState(awal.modelAnthropic);
  const [modelOpenai, setModelOpenai] = useState(awal.modelOpenai);
  const [kustomBaseUrl, setKustomBaseUrl] = useState(awal.kustomBaseUrl);
  const [modelKustom, setModelKustom] = useState(awal.modelKustom);
  const [anthropicKey, setAnthropicKey] = useState("");
  const [openaiKey, setOpenaiKey] = useState("");
  const [kustomKey, setKustomKey] = useState("");
  const [lihatAnthropic, setLihatAnthropic] = useState(false);
  const [lihatOpenai, setLihatOpenai] = useState(false);
  const [lihatKustom, setLihatKustom] = useState(false);
  const [sibuk, setSibuk] = useState(false);
  const [menguji, setMenguji] = useState<"anthropic" | "openai" | "openai_kompatibel" | null>(null);
  const [hasilUji, setHasilUji] = useState<Record<string, HasilUjiKunci | undefined>>({});
  const [status, setStatus] = useState<string | null>(null);
  const [galat, setGalat] = useState<string | null>(null);

  const adaPerubahan =
    penyedia !== ringkas.penyedia ||
    modelAnthropic !== ringkas.modelAnthropic ||
    modelOpenai !== ringkas.modelOpenai ||
    kustomBaseUrl !== ringkas.kustomBaseUrl ||
    modelKustom !== ringkas.modelKustom ||
    anthropicKey.trim().length > 0 ||
    openaiKey.trim().length > 0 ||
    kustomKey.trim().length > 0;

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
          kustomBaseUrl: kustomBaseUrl.trim(),
          modelKustom: modelKustom.trim(),
          ...(anthropicKey.trim() ? { anthropicKey: anthropicKey.trim() } : {}),
          ...(openaiKey.trim() ? { openaiKey: openaiKey.trim() } : {}),
          ...(kustomKey.trim() ? { kustomKey: kustomKey.trim() } : {}),
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json.galat ?? "Gagal menyimpan pengaturan kunci API.");
      const baru = json as RingkasanKunciAi;
      setRingkas(baru);
      setPenyedia(baru.penyedia);
      setModelAnthropic(baru.modelAnthropic);
      setModelOpenai(baru.modelOpenai);
      setKustomBaseUrl(baru.kustomBaseUrl);
      setModelKustom(baru.modelKustom);
      setAnthropicKey("");
      setOpenaiKey("");
      setKustomKey("");
      setStatus("Pengaturan kunci API pribadi tersimpan.");
      router.refresh();
    } catch (err) {
      setGalat(err instanceof Error ? err.message : "Gagal menyimpan pengaturan kunci API.");
    } finally {
      setSibuk(false);
    }
  }

  async function hapusKunci(target: "anthropic" | "openai" | "openai_kompatibel") {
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
      if (target === "openai_kompatibel") {
        setKustomKey("");
        setKustomBaseUrl(baru.kustomBaseUrl);
        setModelKustom(baru.modelKustom);
      }
      setHasilUji((prev) => ({ ...prev, [target]: undefined }));
      setStatus(
        target === "anthropic"
          ? "Kunci API Anthropic pribadi dihapus."
          : target === "openai"
            ? "Kunci API OpenAI pribadi dihapus."
            : "Konfigurasi OpenAI-kompatibel pribadi dihapus.",
      );
      router.refresh();
    } catch (err) {
      setGalat(err instanceof Error ? err.message : "Gagal menghapus kunci API.");
    } finally {
      setSibuk(false);
    }
  }

  async function ujiKoneksi(target: "anthropic" | "openai" | "openai_kompatibel") {
    if (menguji) return;
    setMenguji(target);
    setHasilUji((prev) => ({ ...prev, [target]: undefined }));

    try {
      const keyDikirim =
        target === "anthropic"
          ? anthropicKey.trim()
          : target === "openai"
            ? openaiKey.trim()
            : kustomKey.trim();

      const res = await fetch("/api/pengguna/kunci-ai/uji", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          penyedia: target,
          ...(keyDikirim ? { apiKey: keyDikirim } : {}),
          ...(target === "openai_kompatibel" && kustomBaseUrl.trim() ? { baseUrl: kustomBaseUrl.trim() } : {}),
        }),
      });
      const json = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        durasiMs?: number;
        modelTersedia?: string[];
        galat?: string;
      };

      if (!res.ok || !json.ok) {
        setHasilUji((prev) => ({
          ...prev,
          [target]: { ok: false, teks: json.galat ?? "Koneksi gagal. Periksa API key atau Base URL." },
        }));
        return;
      }

      const contoh = json.modelTersedia?.slice(0, 3).join(", ");
      setHasilUji((prev) => ({
        ...prev,
        [target]: {
          ok: true,
          teks: `Terhubung (${json.durasiMs ?? 0} ms)${contoh ? ` · Model: ${contoh}` : ""}`,
        },
      }));
    } catch {
      setHasilUji((prev) => ({
        ...prev,
        [target]: { ok: false, teks: "Gangguan jaringan saat menguji koneksi." },
      }));
    } finally {
      setMenguji(null);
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

          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              variant="white"
              size="xs"
              disabled={sibuk || menguji === "anthropic" || (!anthropicKey.trim() && !ringkas.adaAnthropic)}
              onClick={() => void ujiKoneksi("anthropic")}
            >
              <PlugZap className="size-3.5" aria-hidden="true" />
              <span>{menguji === "anthropic" ? "Menguji..." : "Uji koneksi"}</span>
            </Button>
            {ringkas.adaAnthropic && (
              <Button
                type="button"
                variant="white"
                size="xs"
                disabled={sibuk}
                aria-label="Hapus kunci Anthropic"
                onClick={() => void hapusKunci("anthropic")}
              >
                <Trash2 className="size-3.5" aria-hidden="true" />
                <span>Hapus kunci</span>
              </Button>
            )}
          </div>
          {hasilUji.anthropic && (
            <p className={`text-[11px] ${hasilUji.anthropic.ok ? "text-emerald-700" : "text-red-700"}`}>
              {hasilUji.anthropic.teks}
            </p>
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

          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              variant="white"
              size="xs"
              disabled={sibuk || menguji === "openai" || (!openaiKey.trim() && !ringkas.adaOpenai)}
              onClick={() => void ujiKoneksi("openai")}
            >
              <PlugZap className="size-3.5" aria-hidden="true" />
              <span>{menguji === "openai" ? "Menguji..." : "Uji koneksi"}</span>
            </Button>
            {ringkas.adaOpenai && (
              <Button
                type="button"
                variant="white"
                size="xs"
                disabled={sibuk}
                aria-label="Hapus kunci OpenAI"
                onClick={() => void hapusKunci("openai")}
              >
                <Trash2 className="size-3.5" aria-hidden="true" />
                <span>Hapus kunci</span>
              </Button>
            )}
          </div>
          {hasilUji.openai && (
            <p className={`text-[11px] ${hasilUji.openai.ok ? "text-emerald-700" : "text-red-700"}`}>
              {hasilUji.openai.teks}
            </p>
          )}
        </div>

        {/* Kartu OpenAI-kompatibel (Base URL kustom) */}
        <div className="rounded-lg border border-slate-200 bg-slate-50/40 p-4 space-y-3 md:col-span-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <span className="text-[13px] font-semibold text-slate-900">
                OpenAI-kompatibel (OpenRouter, Gemini, River, dll.)
              </span>
              <p className="text-[11px] text-slate-500">
                Mendukung penyedia pihak ketiga yang menyediakan endpoint chat completions kompatibel OpenAI (wajib HTTPS).
              </p>
            </div>
            {ringkas.adaKustom ? (
              <Tag color="green" className="shrink-0">
                Tersimpan ({ringkas.hintKustom})
              </Tag>
            ) : (
              <Tag color="gray" className="shrink-0">
                Belum diisi
              </Tag>
            )}
          </div>

          <div className="grid gap-3 md:grid-cols-3">
            <label className="block text-[12px] font-medium text-slate-700">
              Base URL
              <input
                type="url"
                value={kustomBaseUrl}
                onChange={(e) => setKustomBaseUrl(e.target.value)}
                placeholder="https://openrouter.ai/api/v1"
                aria-label="Base URL OpenAI-kompatibel"
                className={`${inputClass} mt-1 w-full`}
              />
            </label>

            <label className="block text-[12px] font-medium text-slate-700">
              API Key penyedia kustom
              <div className="mt-1 flex gap-1.5">
                <input
                  type={lihatKustom ? "text" : "password"}
                  autoComplete="off"
                  value={kustomKey}
                  onChange={(e) => setKustomKey(e.target.value)}
                  placeholder={ringkas.adaKustom ? "Isi untuk mengganti kunci tersimpan" : "Kunci API penyedia..."}
                  aria-label="API Key OpenAI-kompatibel"
                  className={`${inputClass} flex-1`}
                />
                <button
                  type="button"
                  onClick={() => setLihatKustom((v) => !v)}
                  aria-label={lihatKustom ? "Sembunyikan kunci kustom" : "Tampilkan kunci kustom"}
                  className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-md border border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                >
                  {lihatKustom ? <EyeOff className="size-3.5" /> : <Eye className="size-3.5" />}
                </button>
              </div>
            </label>

            <label className="block text-[12px] font-medium text-slate-700">
              Nama model
              <input
                type="text"
                maxLength={120}
                value={modelKustom}
                onChange={(e) => setModelKustom(e.target.value)}
                placeholder="Misalnya: google/gemini-2.5-flash"
                aria-label="Nama model OpenAI-kompatibel"
                className={`${inputClass} mt-1 w-full`}
              />
            </label>
          </div>

          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              variant="white"
              size="xs"
              disabled={
                sibuk ||
                menguji === "openai_kompatibel" ||
                (!kustomKey.trim() && !ringkas.adaKustom) ||
                (!kustomBaseUrl.trim() && !ringkas.kustomBaseUrl)
              }
              onClick={() => void ujiKoneksi("openai_kompatibel")}
            >
              <PlugZap className="size-3.5" aria-hidden="true" />
              <span>{menguji === "openai_kompatibel" ? "Menguji..." : "Uji koneksi"}</span>
            </Button>
            {ringkas.adaKustom && (
              <Button
                type="button"
                variant="white"
                size="xs"
                disabled={sibuk}
                onClick={() => void hapusKunci("openai_kompatibel")}
              >
                <Trash2 className="size-3.5" aria-hidden="true" />
                <span>Hapus konfigurasi kustom</span>
              </Button>
            )}
          </div>
          {hasilUji.openai_kompatibel && (
            <p className={`text-[11px] ${hasilUji.openai_kompatibel.ok ? "text-emerald-700" : "text-red-700"}`}>
              {hasilUji.openai_kompatibel.teks}
            </p>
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
