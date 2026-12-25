"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowDown, ArrowUp, CheckCircle2, Play, Plus, Star, Trash2, XCircle } from "lucide-react";
import { inputClass, Tag } from "@/components/notion/ui";
import {
  BASE_URL_BAWAAN,
  JENIS_PENYEDIA_ADMIN,
  LABEL_JENIS_PENYEDIA,
  MODEL_BAWAAN_PENYEDIA,
  type EntriPenyediaAdmin,
  type JenisPenyediaAdmin,
  type KonfigAiGlobal,
  type ModePenyediaGlobal,
} from "@/lib/ai-penyedia";

interface DrafForm {
  id?: string;
  peran: "utama" | "cadangan";
  label: string;
  penyedia: JenisPenyediaAdmin;
  baseUrl: string;
  apiKey: string;
  modelLog: string;
  modelBerat: string;
  reasoningEffort: "" | "low" | "high";
  aktif: boolean;
}

function formKosong(peran: "utama" | "cadangan"): DrafForm {
  return {
    peran,
    label: peran === "utama" ? "River Utama" : "Cadangan",
    penyedia: "river",
    baseUrl: "",
    apiKey: "",
    modelLog: "",
    modelBerat: "",
    reasoningEffort: "",
    aktif: true,
  };
}

function waktuSingkat(iso?: string | null): string {
  if (!iso) return "";
  return new Date(iso).toLocaleString("id-ID", {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Asia/Jakarta",
  });
}

export function FormPenyediaAi({
  daftarAwal,
  konfigAwal,
  envProvider,
  modeProduksi,
}: {
  daftarAwal: EntriPenyediaAdmin[];
  konfigAwal: KonfigAiGlobal;
  envProvider: string;
  modeProduksi: boolean;
}) {
  const router = useRouter();
  const [daftar, setDaftar] = useState<EntriPenyediaAdmin[]>(daftarAwal);
  const [konfig, setKonfig] = useState<KonfigAiGlobal>(konfigAwal);
  const [form, setForm] = useState<DrafForm | null>(null);
  const [sibukId, setSibukId] = useState<string | null>(null);
  const [statusPesan, setStatusPesan] = useState<{ jenis: "sukses" | "galat"; teks: string } | null>(null);
  const [hasilUjiForm, setHasilUjiForm] = useState<{
    ok: boolean;
    durasiMs: number;
    modelTersedia: string[];
    galat?: string;
  } | null>(null);
  const [modelTersediaList, setModelTersediaList] = useState<{ id: string; model: string[] } | null>(null);

  async function muatUlang() {
    const res = await fetch("/api/admin/penyedia-ai", { cache: "no-store" });
    const json = await res.json().catch(() => null);
    if (res.ok && json) {
      setDaftar(json.daftar ?? []);
      if (json.konfig) setKonfig(json.konfig);
    }
    router.refresh();
  }

  async function simpanKonfigGlobal(baru: KonfigAiGlobal) {
    setSibukId("global");
    setStatusPesan(null);
    const sebelumnya = konfig;
    setKonfig(baru);
    try {
      const res = await fetch("/api/admin/penyedia-ai", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ aksi: "konfig_global", konfig: baru }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json.galat ?? "Gagal menyimpan mode penyedia.");
      setStatusPesan({ jenis: "sukses", teks: "Mode penyedia dan failover diperbarui." });
      router.refresh();
    } catch (e) {
      setKonfig(sebelumnya);
      setStatusPesan({ jenis: "galat", teks: e instanceof Error ? e.message : "Gagal menyimpan." });
    } finally {
      setSibukId(null);
    }
  }

  async function jalankanAksi(
    kunciSibuk: string,
    payload: Record<string, unknown>,
    pesanSukses: string,
  ) {
    setSibukId(kunciSibuk);
    setStatusPesan(null);
    try {
      const res = await fetch("/api/admin/penyedia-ai", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json.galat ?? "Operasi gagal.");
      await muatUlang();
      setStatusPesan({ jenis: "sukses", teks: pesanSukses });
    } catch (e) {
      setStatusPesan({ jenis: "galat", teks: e instanceof Error ? e.message : "Operasi gagal." });
    } finally {
      setSibukId(null);
    }
  }

  async function hapusEntri(entri: EntriPenyediaAdmin) {
    if (!window.confirm(`Hapus konfigurasi "${entri.label}"?`)) return;
    setSibukId(entri.id);
    setStatusPesan(null);
    try {
      const res = await fetch(`/api/admin/penyedia-ai?id=${encodeURIComponent(entri.id)}`, {
        method: "DELETE",
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json.galat ?? "Gagal menghapus entri.");
      await muatUlang();
      setStatusPesan({ jenis: "sukses", teks: `Entri "${entri.label}" dihapus.` });
    } catch (e) {
      setStatusPesan({ jenis: "galat", teks: e instanceof Error ? e.message : "Gagal menghapus." });
    } finally {
      setSibukId(null);
    }
  }

  async function ujiEntriTersimpan(entri: EntriPenyediaAdmin) {
    setSibukId(`uji-${entri.id}`);
    setStatusPesan(null);
    setModelTersediaList(null);
    try {
      const res = await fetch("/api/admin/penyedia-ai/uji", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: entri.id }),
      });
      const json = await res.json().catch(() => ({}));
      await muatUlang();
      if (!res.ok || !json.ok) {
        setStatusPesan({
          jenis: "galat",
          teks: `Uji koneksi "${entri.label}" gagal: ${json.galat ?? "Tidak dapat terhubung."}`,
        });
      } else {
        setModelTersediaList({ id: entri.id, model: json.modelTersedia ?? [] });
        setStatusPesan({
          jenis: "sukses",
          teks: `Koneksi "${entri.label}" berhasil (${json.durasiMs} ms, ${(json.modelTersedia ?? []).length} model terbaca).`,
        });
      }
    } catch (e) {
      setStatusPesan({ jenis: "galat", teks: e instanceof Error ? e.message : "Gagal menguji koneksi." });
    } finally {
      setSibukId(null);
    }
  }

  async function ujiForm() {
    if (!form) return;
    setSibukId("uji-form");
    setHasilUjiForm(null);
    setStatusPesan(null);
    try {
      const res = await fetch("/api/admin/penyedia-ai/uji", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: form.id,
          penyedia: form.penyedia,
          baseUrl: form.baseUrl.trim() || null,
          apiKey: form.apiKey.trim() || undefined,
        }),
      });
      const json = await res.json().catch(() => ({}));
      setHasilUjiForm({
        ok: Boolean(json.ok),
        durasiMs: json.durasiMs ?? 0,
        modelTersedia: json.modelTersedia ?? [],
        galat: json.galat,
      });
    } catch (e) {
      setHasilUjiForm({
        ok: false,
        durasiMs: 0,
        modelTersedia: [],
        galat: e instanceof Error ? e.message : "Gagal menguji koneksi.",
      });
    } finally {
      setSibukId(null);
    }
  }

  async function simpanForm(e: React.FormEvent) {
    e.preventDefault();
    if (!form) return;
    setSibukId("simpan-form");
    setStatusPesan(null);
    try {
      const method = form.id ? "PATCH" : "POST";
      const res = await fetch("/api/admin/penyedia-ai", {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...(form.id ? { id: form.id } : {}),
          peran: form.peran,
          label: form.label.trim(),
          penyedia: form.penyedia,
          baseUrl: form.baseUrl.trim() || null,
          ...(form.apiKey.trim() ? { apiKey: form.apiKey.trim() } : {}),
          modelLog: form.modelLog.trim() || null,
          modelBerat: form.modelBerat.trim() || null,
          reasoningEffort: form.reasoningEffort || null,
          aktif: form.aktif,
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json.galat ?? "Gagal menyimpan penyedia AI.");
      setForm(null);
      setHasilUjiForm(null);
      await muatUlang();
      setStatusPesan({ jenis: "sukses", teks: "Konfigurasi penyedia AI tersimpan." });
    } catch (e) {
      setStatusPesan({ jenis: "galat", teks: e instanceof Error ? e.message : "Gagal menyimpan." });
    } finally {
      setSibukId(null);
    }
  }

  const cadanganIds = daftar.filter((d) => d.peran === "cadangan").map((d) => d.id);

  return (
    <div className="space-y-4 text-[13px]">
      <div className="grid gap-3 rounded-md border border-slate-200 bg-slate-50/70 p-3.5 sm:grid-cols-2">
        <label className="block">
          <span className="text-[12px] font-medium text-slate-600">Prioritas Penyedia AI Aktif</span>
          <select
            value={konfig.penyediaAktif ?? ""}
            disabled={sibukId === "global"}
            onChange={(e) => {
              const v = e.target.value as ModePenyediaGlobal | "";
              void simpanKonfigGlobal({ ...konfig, penyediaAktif: v || null });
            }}
            className={inputClass}
          >
            <option value="">Ikuti urutan Utama (bawaan env: {envProvider})</option>
            <option value="river">River AI (OpenAI-kompatibel)</option>
            <option value="anthropic">Anthropic (Claude)</option>
            <option value="openai_kompatibel">OpenAI / OpenAI-kompatibel</option>
            {!modeProduksi && <option value="palsu">Simulasi tanpa jaringan (lokal saja)</option>}
          </select>
        </label>

        <div className="flex items-center justify-between gap-3 rounded-md border border-slate-200 bg-white px-3 py-2">
          <div>
            <p className="font-medium text-slate-800">Failover Otomatis ke Cadangan</p>
            <p className="text-[12px] text-slate-500">
              Pindah ke cadangan bila penyedia utama timeout, 401/403, 429, atau 5xx.
            </p>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={konfig.failoverAktif}
            disabled={sibukId === "global"}
            onClick={() => void simpanKonfigGlobal({ ...konfig, failoverAktif: !konfig.failoverAktif })}
            className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors ${
              konfig.failoverAktif ? "bg-blue-600" : "bg-slate-300"
            }`}
          >
            <span
              className={`inline-block size-4 transform rounded-full bg-white transition-transform ${
                konfig.failoverAktif ? "translate-x-6" : "translate-x-1"
              }`}
            />
          </button>
        </div>
      </div>

      {daftar.length === 0 ? (
        <div className="rounded-md border border-dashed border-slate-300 bg-slate-50/50 p-4 text-slate-600">
          <p className="font-medium text-slate-800">Belum ada penyedia AI tersimpan di database.</p>
          <p className="mt-1 text-[12px]">
            Saat kosong, sistem otomatis memakai environment variable server (<code className="rounded bg-slate-100 px-1">AI_PROVIDER={envProvider}</code>).
            Tambahkan entri Utama dan Cadangan agar pengelolaan API Key, Base URL, dan failover bisa diatur langsung dari sini.
          </p>
        </div>
      ) : (
        <ul className="space-y-2.5">
          {daftar.map((entri) => {
            const idxCadangan = cadanganIds.indexOf(entri.id);
            const isPertamaCadangan = idxCadangan === 0;
            const isTerakhirCadangan = idxCadangan === cadanganIds.length - 1;
            const sedangSibuk = sibukId === entri.id || sibukId === `uji-${entri.id}`;

            return (
              <li
                key={entri.id}
                className={`rounded-md border p-3.5 transition-colors ${
                  entri.aktif ? "border-slate-200 bg-white" : "border-slate-200 bg-slate-50/70 opacity-75"
                }`}
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-semibold text-slate-900">{entri.label}</span>
                      <Tag color={entri.peran === "utama" ? "blue" : "gray"}>
                        {entri.peran === "utama" ? "Utama" : `Cadangan ${idxCadangan + 1}`}
                      </Tag>
                      <Tag color="gray">{LABEL_JENIS_PENYEDIA[entri.penyedia]}</Tag>
                      {!entri.aktif && <Tag color="yellow">Nonaktif</Tag>}
                      {entri.statusTerakhir === "sukses" && (
                        <Tag color="green">Tersambung {waktuSingkat(entri.terakhirDiujiAt)}</Tag>
                      )}
                      {entri.statusTerakhir === "gagal" && (
                        <Tag color="red">Gagal {waktuSingkat(entri.terakhirDiujiAt)}</Tag>
                      )}
                    </div>

                    <div className="flex flex-wrap gap-x-4 gap-y-1 text-[12px] text-slate-600">
                      <span>
                        Kunci: <code className="rounded bg-slate-100 px-1 text-slate-800">{entri.apiKeyHint}</code>
                      </span>
                      <span>
                        URL: <code className="rounded bg-slate-100 px-1 text-slate-800">{entri.baseUrl || BASE_URL_BAWAAN[entri.penyedia]}</code>
                      </span>
                      <span>
                        Model Log: <span className="font-medium text-slate-800">{entri.modelLog || MODEL_BAWAAN_PENYEDIA[entri.penyedia].log}</span>
                      </span>
                      <span>
                        Model Berat: <span className="font-medium text-slate-800">{entri.modelBerat || MODEL_BAWAAN_PENYEDIA[entri.penyedia].berat}</span>
                      </span>
                      {entri.reasoningEffort && (
                        <span>
                          Reasoning: <span className="font-medium text-slate-800">{entri.reasoningEffort}</span>
                        </span>
                      )}
                    </div>

                    {entri.statusTerakhir === "gagal" && entri.galatTerakhir && (
                      <p className="text-[12px] text-red-700">Galat terakhir: {entri.galatTerakhir}</p>
                    )}

                    {modelTersediaList?.id === entri.id && modelTersediaList.model.length > 0 && (
                      <p className="text-[11px] text-slate-500">
                        Model terbaca: {modelTersediaList.model.slice(0, 6).join(", ")}
                        {modelTersediaList.model.length > 6 ? ` (+${modelTersediaList.model.length - 6} lainnya)` : ""}
                      </p>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5 text-[12px]">
                    <button
                      type="button"
                      disabled={sedangSibuk}
                      onClick={() => void ujiEntriTersimpan(entri)}
                      className="inline-flex items-center gap-1 rounded border border-slate-200 px-2.5 py-1 text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                    >
                      <Play className="size-3" />
                      {sibukId === `uji-${entri.id}` ? "Menguji…" : "Uji Koneksi"}
                    </button>

                    <button
                      type="button"
                      disabled={sedangSibuk}
                      onClick={() => {
                        setHasilUjiForm(null);
                        setForm({
                          id: entri.id,
                          peran: entri.peran,
                          label: entri.label,
                          penyedia: entri.penyedia,
                          baseUrl: entri.baseUrl ?? "",
                          apiKey: "",
                          modelLog: entri.modelLog ?? "",
                          modelBerat: entri.modelBerat ?? "",
                          reasoningEffort: entri.reasoningEffort ?? "",
                          aktif: entri.aktif,
                        });
                      }}
                      className="rounded border border-slate-200 px-2.5 py-1 text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                    >
                      Ubah
                    </button>

                    {entri.peran === "cadangan" && (
                      <>
                        <button
                          type="button"
                          disabled={sedangSibuk}
                          onClick={() =>
                            void jalankanAksi(
                              entri.id,
                              { aksi: "jadikan_utama", id: entri.id },
                              `"${entri.label}" dijadikan penyedia utama.`,
                            )
                          }
                          title="Jadikan Utama"
                          className="inline-flex items-center gap-1 rounded border border-blue-200 bg-blue-50 px-2.5 py-1 text-blue-800 hover:bg-blue-100 disabled:opacity-50"
                        >
                          <Star className="size-3" />
                          Utama
                        </button>
                        {!isPertamaCadangan && (
                          <button
                            type="button"
                            disabled={sedangSibuk}
                            onClick={() =>
                              void jalankanAksi(
                                entri.id,
                                { aksi: "geser", id: entri.id, arah: "naik" },
                                `Prioritas "${entri.label}" dinaikkan.`,
                              )
                            }
                            aria-label={`Naikkan prioritas ${entri.label}`}
                            className="rounded border border-slate-200 p-1 text-slate-600 hover:bg-slate-50 disabled:opacity-50"
                          >
                            <ArrowUp className="size-3.5" />
                          </button>
                        )}
                        {!isTerakhirCadangan && (
                          <button
                            type="button"
                            disabled={sedangSibuk}
                            onClick={() =>
                              void jalankanAksi(
                                entri.id,
                                { aksi: "geser", id: entri.id, arah: "turun" },
                                `Prioritas "${entri.label}" diturunkan.`,
                              )
                            }
                            aria-label={`Turunkan prioritas ${entri.label}`}
                            className="rounded border border-slate-200 p-1 text-slate-600 hover:bg-slate-50 disabled:opacity-50"
                          >
                            <ArrowDown className="size-3.5" />
                          </button>
                        )}
                      </>
                    )}

                    <button
                      type="button"
                      disabled={sedangSibuk}
                      onClick={() =>
                        void jalankanAksi(
                          entri.id,
                          { aksi: "status_aktif", id: entri.id, aktif: !entri.aktif },
                          `"${entri.label}" ${!entri.aktif ? "diaktifkan" : "dinonaktifkan"}.`,
                        )
                      }
                      className="rounded border border-slate-200 px-2.5 py-1 text-slate-600 hover:bg-slate-50 disabled:opacity-50"
                    >
                      {entri.aktif ? "Nonaktifkan" : "Aktifkan"}
                    </button>

                    <button
                      type="button"
                      disabled={sedangSibuk}
                      onClick={() => void hapusEntri(entri)}
                      aria-label={`Hapus ${entri.label}`}
                      className="rounded border border-red-200 p-1 text-red-700 hover:bg-red-50 disabled:opacity-50"
                    >
                      <Trash2 className="size-3.5" />
                    </button>
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      )}

      {!form && (
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => {
              setHasilUjiForm(null);
              setForm(formKosong(daftar.length === 0 ? "utama" : "cadangan"));
            }}
            className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 py-1.5 font-medium text-slate-800 hover:bg-slate-50"
          >
            <Plus className="size-3.5" />
            {daftar.length === 0 ? "Tambah Penyedia Utama" : "Tambah Penyedia / Cadangan"}
          </button>
        </div>
      )}

      {form && (
        <form onSubmit={simpanForm} className="space-y-3 rounded-md border border-blue-200 bg-blue-50/30 p-4">
          <div className="flex items-center justify-between">
            <h3 className="text-[14px] font-semibold text-slate-900">
              {form.id ? "Ubah Konfigurasi Penyedia AI" : "Tambah Konfigurasi Penyedia AI"}
            </h3>
            <button
              type="button"
              onClick={() => {
                setForm(null);
                setHasilUjiForm(null);
              }}
              className="text-[12px] text-slate-500 hover:text-slate-800"
            >
              Tutup
            </button>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <label className="block">
              <span className="text-[12px] font-medium text-slate-600">Label</span>
              <input
                required
                maxLength={80}
                value={form.label}
                onChange={(e) => setForm({ ...form, label: e.target.value })}
                placeholder="Mis. River Utama atau Anthropic Cadangan"
                className={inputClass}
              />
            </label>

            <label className="block">
              <span className="text-[12px] font-medium text-slate-600">Peran</span>
              <select
                value={form.peran}
                onChange={(e) => setForm({ ...form, peran: e.target.value as "utama" | "cadangan" })}
                className={inputClass}
              >
                <option value="utama">Utama (prioritas pertama)</option>
                <option value="cadangan">Cadangan (failover)</option>
              </select>
            </label>

            <label className="block">
              <span className="text-[12px] font-medium text-slate-600">Jenis Penyedia</span>
              <select
                value={form.penyedia}
                onChange={(e) => setForm({ ...form, penyedia: e.target.value as JenisPenyediaAdmin })}
                className={inputClass}
              >
                {JENIS_PENYEDIA_ADMIN.map((j) => (
                  <option key={j} value={j}>
                    {LABEL_JENIS_PENYEDIA[j]}
                  </option>
                ))}
              </select>
            </label>

            <label className="block">
              <span className="text-[12px] font-medium text-slate-600">Base URL (opsional)</span>
              <input
                type="url"
                maxLength={300}
                value={form.baseUrl}
                onChange={(e) => setForm({ ...form, baseUrl: e.target.value })}
                placeholder={BASE_URL_BAWAAN[form.penyedia]}
                className={inputClass}
              />
            </label>

            <label className="block sm:col-span-2">
              <span className="text-[12px] font-medium text-slate-600">
                API Key {form.id ? "(kosongkan jika tidak ingin mengganti kunci)" : "(wajib)"}
              </span>
              <input
                type="password"
                autoComplete="off"
                required={!form.id}
                value={form.apiKey}
                onChange={(e) => setForm({ ...form, apiKey: e.target.value })}
                placeholder={form.id ? "Biarkan kosong untuk memakai kunci tersimpan" : "Masukkan kunci API penyedia"}
                className={inputClass}
              />
            </label>

            <label className="block">
              <span className="text-[12px] font-medium text-slate-600">Model Log Harian (opsional)</span>
              <input
                maxLength={120}
                value={form.modelLog}
                onChange={(e) => setForm({ ...form, modelLog: e.target.value })}
                placeholder={MODEL_BAWAAN_PENYEDIA[form.penyedia].log}
                className={inputClass}
              />
            </label>

            <label className="block">
              <span className="text-[12px] font-medium text-slate-600">Model Berat — Impor &amp; Realisasi (opsional)</span>
              <input
                maxLength={120}
                value={form.modelBerat}
                onChange={(e) => setForm({ ...form, modelBerat: e.target.value })}
                placeholder={MODEL_BAWAAN_PENYEDIA[form.penyedia].berat}
                className={inputClass}
              />
            </label>

            <label className="block">
              <span className="text-[12px] font-medium text-slate-600">Reasoning Effort (opsional)</span>
              <select
                value={form.reasoningEffort}
                onChange={(e) => setForm({ ...form, reasoningEffort: e.target.value as "" | "low" | "high" })}
                className={inputClass}
              >
                <option value="">Bawaan fitur</option>
                <option value="low">low</option>
                <option value="high">high</option>
              </select>
            </label>

            <label className="flex items-center gap-2 pt-5 text-slate-700">
              <input
                type="checkbox"
                checked={form.aktif}
                onChange={(e) => setForm({ ...form, aktif: e.target.checked })}
                className="size-4 rounded border-slate-300"
              />
              <span>Aktifkan entri ini</span>
            </label>
          </div>

          {hasilUjiForm && (
            <div
              className={`rounded-md border p-3 text-[12px] ${
                hasilUjiForm.ok
                  ? "border-emerald-200 bg-emerald-50 text-emerald-900"
                  : "border-red-200 bg-red-50 text-red-900"
              }`}
            >
              <div className="flex items-center gap-1.5 font-medium">
                {hasilUjiForm.ok ? <CheckCircle2 className="size-4" /> : <XCircle className="size-4" />}
                <span>
                  {hasilUjiForm.ok
                    ? `Koneksi berhasil (${hasilUjiForm.durasiMs} ms)`
                    : `Uji koneksi gagal: ${hasilUjiForm.galat}`}
                </span>
              </div>
              {hasilUjiForm.ok && hasilUjiForm.modelTersedia.length > 0 && (
                <div className="mt-2 space-y-1">
                  <p className="text-[11px] text-emerald-800">Klik model untuk mengisi Model Log / Model Berat:</p>
                  <div className="flex flex-wrap gap-1">
                    {hasilUjiForm.modelTersedia.slice(0, 12).map((m) => (
                      <button
                        key={m}
                        type="button"
                        onClick={() =>
                          setForm((f) =>
                            f
                              ? {
                                  ...f,
                                  modelLog: f.modelLog || m,
                                  modelBerat: m,
                                }
                              : f,
                          )
                        }
                        className="rounded border border-emerald-300 bg-white px-2 py-0.5 text-[11px] text-emerald-900 hover:bg-emerald-100"
                      >
                        {m}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          <div className="grid grid-cols-2 gap-2 sm:flex sm:items-center">
            <button
              type="submit"
              disabled={sibukId === "simpan-form"}
              className="col-span-2 rounded-md bg-slate-900 px-3.5 py-1.5 font-medium text-white hover:bg-slate-800 disabled:opacity-50 sm:col-span-1"
            >
              {sibukId === "simpan-form" ? "Menyimpan…" : "Simpan Penyedia"}
            </button>
            <button
              type="button"
              disabled={sibukId === "uji-form"}
              onClick={() => void ujiForm()}
              className="inline-flex items-center justify-center gap-1 rounded-md border border-slate-300 bg-white px-3 py-1.5 text-slate-700 hover:bg-slate-50 disabled:opacity-50"
            >
              <Play className="size-3.5" />
              {sibukId === "uji-form" ? "Menguji…" : "Uji Koneksi"}
            </button>
            <button
              type="button"
              onClick={() => {
                setForm(null);
                setHasilUjiForm(null);
              }}
              className="inline-flex items-center justify-center rounded-md border border-slate-200 bg-white px-3 py-1.5 text-slate-600 hover:bg-slate-50"
            >
              Batal
            </button>
          </div>
        </form>
      )}

      {statusPesan && (
        <p
          role={statusPesan.jenis === "galat" ? "alert" : "status"}
          className={statusPesan.jenis === "galat" ? "text-red-700" : "text-emerald-700"}
        >
          {statusPesan.teks}
        </p>
      )}

      <p className="text-[12px] text-slate-500">
        API Key dienkripsi AES-256-GCM sebelum disimpan dan tidak pernah dikirim utuh kembali ke browser.
      </p>
    </div>
  );
}
