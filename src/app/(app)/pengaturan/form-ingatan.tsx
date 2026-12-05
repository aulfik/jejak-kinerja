"use client";

import { useEffect, useState } from "react";
import {
  BATAS_BLOK,
  BATAS_BUTIR,
  JENIS,
  LABEL_ALASAN_TINJAU,
  deteksiIngatanPerluDitinjau,
  susunBlokIngatan,
  type Ingatan,
  type JenisIngatan,
  type SaranKodeIngatan,
} from "@/lib/ingatan";
import { inputClass, selectClass } from "@/components/notion/ui";
import { usePenjagaPerubahan } from "@/components/penjaga-perubahan";
import { DialogKonfirmasi } from "@/components/dialog-konfirmasi";
import { cocokTeks } from "@/lib/saring-log";

type UsulanKoreksi = { isi: string; jumlah: number; kunci: string };

const SUMBER: Record<Ingatan["sumber"], string> = { manual: "Anda", usulan_ai: "usulan AI", koreksi: "dari koreksi" };

/** Ingatan asisten (setara USER.md + MEMORY.md). Penanda "#…" adalah usulan koreksi yang ditolak; tidak ditampilkan. */
export function FormIngatan({
  awal,
  tahunBaru,
  hariIni,
  batasTinjauAt = null,
  cekKonten = false,
  saranKode = [],
}: {
  awal: Ingatan[];
  tahunBaru?: number;
  hariIni?: string;
  batasTinjauAt?: string | null;
  cekKonten?: boolean;
  saranKode?: SaranKodeIngatan[];
}) {
  const [daftar, setDaftar] = useState<Ingatan[]>(awal);
  const [jenis, setJenis] = useState<JenisIngatan>("pengguna");
  const [isi, setIsi] = useState("");
  const [berlakuSampai, setBerlakuSampai] = useState("");
  const [galat, setGalat] = useState<string | null>(null);
  const [sibuk, setSibuk] = useState(false);
  const [usulan, setUsulan] = useState<UsulanKoreksi[]>([]);
  const [ubahId, setUbahId] = useState<string | null>(null);
  const [ubahIsi, setUbahIsi] = useState("");
  const [ubahBerlaku, setUbahBerlaku] = useState("");
  const [cari, setCari] = useState("");
  const [hapusTarget, setHapusTarget] = useState<Ingatan | null>(null);
  const [sibukHapus, setSibukHapus] = useState(false);

  usePenjagaPerubahan({
    aktif: isi.trim().length > 0 || ubahId !== null,
    judul: "Ingatan asisten belum disimpan",
    pesan: "Masih ada isian ingatan baru atau suntingan ingatan yang belum disimpan.",
  });

  useEffect(() => {
    fetch("/api/ingatan/usulan")
      .then((r) => (r.ok ? r.json() : { usulan: [] }))
      .then((j) => setUsulan(j.usulan ?? []))
      .catch(() => {});
  }, []);

  const semuaTampil = daftar.filter((i) => !i.isi.startsWith("#"));
  const tampil = semuaTampil.filter((i) => cocokTeks(cari, i.isi));
  const terpakai = susunBlokIngatan(daftar, null, hariIni).length;
  const butirTinjau =
    tahunBaru && hariIni
      ? deteksiIngatanPerluDitinjau(daftar, { tahunBaru, hariIni, batasTinjauAt, cekKonten })
      : [];

  async function minta(url: string, init: RequestInit) {
    setGalat(null);
    const res = await fetch(url, { headers: { "Content-Type": "application/json" }, ...init });
    const json = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(json.galat ?? "Permintaan ingatan gagal. Periksa koneksi lalu coba lagi.");
    return json;
  }

  async function tambah(baru: {
    jenis: JenisIngatan;
    isi: string;
    sumber?: Ingatan["sumber"];
    aktif?: boolean;
    berlaku_sampai?: string | null;
  }) {
    const { ingatan } = await minta("/api/ingatan", { method: "POST", body: JSON.stringify(baru) });
    setDaftar((d) => [ingatan, ...d.filter((x) => x.id !== ingatan.id)]);
  }

  async function kirimBaru() {
    if (isi.trim().length < 3) return;
    setSibuk(true);
    try {
      await tambah({
        jenis,
        isi: isi.trim(),
        ...(berlakuSampai ? { berlaku_sampai: berlakuSampai } : {}),
      });
      setIsi("");
      setBerlakuSampai("");
    } catch (e) {
      setGalat(e instanceof Error ? e.message : "Ingatan belum tersimpan. Periksa koneksi lalu coba lagi.");
    } finally {
      setSibuk(false);
    }
  }

  async function ubah(id: string, data: Partial<Pick<Ingatan, "isi" | "aktif" | "jenis" | "berlaku_sampai">>) {
    try {
      const { ingatan } = await minta(`/api/ingatan/${id}`, { method: "PATCH", body: JSON.stringify(data) });
      setDaftar((d) => d.map((x) => (x.id === id ? ingatan : x)));
      setUbahId(null);
    } catch (e) {
      setGalat(e instanceof Error ? e.message : "Perubahan ingatan belum tersimpan. Coba lagi.");
    }
  }

  async function konfirmasiHapus() {
    if (!hapusTarget) return;
    setSibukHapus(true);
    try {
      await minta(`/api/ingatan/${hapusTarget.id}`, { method: "DELETE" });
      setDaftar((d) => d.filter((x) => x.id !== hapusTarget.id));
      setHapusTarget(null);
    } catch (e) {
      setGalat(e instanceof Error ? e.message : "Ingatan belum bisa dihapus. Periksa koneksi lalu coba lagi.");
      setHapusTarget(null);
    } finally {
      setSibukHapus(false);
    }
  }

  // Terima: simpan isinya + penanda supaya pola yang sama tidak diusulkan lagi. Tolak: penanda saja.
  async function putuskan(u: UsulanKoreksi, terima: boolean) {
    try {
      if (terima) await tambah({ jenis: "pelajaran", isi: u.isi, sumber: "koreksi" });
      await tambah({ jenis: "pelajaran", isi: `#${u.kunci}`.slice(0, BATAS_BUTIR), sumber: "koreksi", aktif: false });
      setUsulan((s) => s.filter((x) => x.kunci !== u.kunci));
    } catch (e) {
      setGalat(e instanceof Error ? e.message : "Usulan ingatan belum bisa diproses. Coba lagi.");
    }
  }

  return (
    <div className="space-y-4 text-[13px]">
      {butirTinjau.length > 0 && tahunBaru && (
        <div id="tinjau-ingatan" className="rounded-md border border-amber-200 bg-amber-50/70 p-3.5 space-y-2.5">
          <div>
            <p className="font-semibold text-amber-950">Tinjau ingatan untuk {tahunBaru}</p>
            <p className="text-[12px] text-amber-900">
              {butirTinjau.length} butir mungkin memakai kode RHK, semester, atau tahun sebelumnya, atau sudah melewati masa berlaku.
            </p>
          </div>
          <ul className="space-y-2">
            {butirTinjau.map(({ ingatan: i, alasan }) => {
              const kedaluwarsa = alasan.includes("kedaluwarsa");
              const saran = saranKode.find((s) => s.ingatanId === i.id);
              return (
                <li key={i.id} className="rounded-md border border-amber-200/80 bg-white p-2.5 space-y-1.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-medium text-slate-900">{i.isi}</span>
                    <div className="flex flex-wrap gap-1">
                      {alasan.map((a) => (
                        <span key={a} className="rounded bg-amber-100 px-1.5 py-0.5 text-[11px] font-medium text-amber-900">
                          {LABEL_ALASAN_TINJAU[a]}
                        </span>
                      ))}
                    </div>
                  </div>
                  {saran && (
                    <p className="text-[12px] text-blue-800">
                      Kecocokan di {tahunBaru}: <strong>{saran.kodeBaru}</strong> ({saran.judulBaru})
                    </p>
                  )}
                  <div className="flex flex-wrap gap-2">
                    {saran && (
                      <button
                        type="button"
                        onClick={() => ubah(i.id, { isi: saran.isiBaru, aktif: true })}
                        className="rounded-md bg-blue-600 px-2.5 py-1 text-[12px] font-medium text-white hover:bg-blue-700"
                      >
                        Ganti {saran.kodeLama} → {saran.kodeBaru}
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => ubah(i.id, { aktif: true, ...(kedaluwarsa ? { berlaku_sampai: null } : {}) })}
                      className="rounded-md bg-amber-700 px-2.5 py-1 text-[12px] font-medium text-white hover:bg-amber-800"
                    >
                      Tetap pakai
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setUbahId(i.id);
                        setUbahIsi(i.isi);
                        setUbahBerlaku(i.berlaku_sampai ?? "");
                      }}
                      className="rounded-md border border-slate-200 bg-white px-2.5 py-1 text-[12px] text-slate-700 hover:bg-slate-50"
                    >
                      Ubah
                    </button>
                    <button
                      type="button"
                      onClick={() => ubah(i.id, { aktif: false })}
                      className="rounded-md px-2.5 py-1 text-[12px] text-slate-700 hover:bg-slate-100"
                    >
                      Nonaktifkan
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        </div>
      )}

      {usulan.length > 0 && (
        <div className="rounded-md border border-violet-200 bg-violet-50/60 p-3">
          <p className="font-medium text-violet-950">Usulan dari koreksi Anda</p>
          <p className="text-[12px] text-violet-800/80">Pola yang Anda ubah berulang kali pada draf AI.</p>
          <ul className="mt-2 space-y-1.5">
            {usulan.map((u) => (
              <li key={u.kunci} className="flex flex-wrap items-center gap-2">
                <span className="flex-1">
                  {u.isi} <span className="text-[11px] text-violet-700">({u.jumlah}×)</span>
                </span>
                <button type="button" onClick={() => putuskan(u, true)} className="rounded-md bg-violet-600 px-2.5 py-0.5 text-[12px] font-medium text-white hover:bg-violet-700">
                  Ingat
                </button>
                <button type="button" onClick={() => putuskan(u, false)} className="rounded-md px-2 py-0.5 text-[12px] text-violet-700 hover:bg-violet-100">
                  Tolak
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className="flex flex-col gap-2 sm:flex-row">
        <select value={jenis} onChange={(e) => setJenis(e.target.value as JenisIngatan)} aria-label="Jenis ingatan" className={`${selectClass} sm:w-48`}>
          {Object.entries(JENIS).map(([k, v]) => (
            <option key={k} value={k}>
              {v}
            </option>
          ))}
        </select>
        <input
          value={isi}
          onChange={(e) => setIsi(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && kirimBaru()}
          maxLength={BATAS_BUTIR}
          placeholder={jenis === "pengguna" ? "Mis. Mengajar Pengantar Statistika kelas A dan B semester ganjil" : "Mis. Rapat prodi dicatat di U-5"}
          aria-label="Isi ingatan baru"
          className={`${inputClass} flex-1`}
        />
        <input
          type="date"
          value={berlakuSampai}
          onChange={(e) => setBerlakuSampai(e.target.value)}
          aria-label="Berlaku sampai (opsional)"
          title="Opsional: tanggal berakhir masa berlaku ingatan"
          className={`${inputClass} sm:w-40`}
        />
        <button
          type="button"
          onClick={kirimBaru}
          disabled={sibuk || isi.trim().length < 3}
          className="rounded-md bg-slate-900 px-3.5 py-1.5 font-medium text-white hover:bg-slate-800 disabled:opacity-50"
        >
          Tambah
        </button>
      </div>
      {galat && <p className="text-red-700">{galat}</p>}

      {semuaTampil.length > 5 && (
        <input
          type="search"
          value={cari}
          onChange={(e) => setCari(e.target.value)}
          placeholder={`Cari di ${semuaTampil.length} ingatan…`}
          aria-label="Cari ingatan"
          className={`${inputClass} h-8 max-w-sm text-[13px]`}
        />
      )}

      {(Object.keys(JENIS) as JenisIngatan[]).map((j) => {
        const isiJenis = tampil.filter((i) => i.jenis === j);
        return (
          <div key={j}>
            <p className="text-[11px] font-medium uppercase tracking-wider text-slate-500">{JENIS[j]}</p>
            {isiJenis.length === 0 ? (
              <p className="mt-1 text-slate-500">{cari.trim() ? "Tidak ada yang cocok." : "Belum ada."}</p>
            ) : (
              <ul className="mt-1 divide-y divide-slate-100 rounded-md border border-slate-200">
                {isiJenis.map((i) => (
                  <li key={i.id} className={`flex flex-wrap items-center gap-2 px-3 py-2 ${i.aktif ? "" : "opacity-50"}`}>
                    {ubahId === i.id ? (
                      <div className="flex flex-1 flex-wrap items-center gap-2">
                        <input
                          value={ubahIsi}
                          onChange={(e) => setUbahIsi(e.target.value)}
                          onKeyDown={(e) => e.key === "Enter" && ubah(i.id, { isi: ubahIsi, berlaku_sampai: ubahBerlaku || null })}
                          maxLength={BATAS_BUTIR}
                          aria-label="Ubah isi ingatan"
                          className={`${inputClass} min-w-[200px] flex-1`}
                          autoFocus
                        />
                        <input
                          type="date"
                          value={ubahBerlaku}
                          onChange={(e) => setUbahBerlaku(e.target.value)}
                          aria-label="Ubah berlaku sampai"
                          className={`${inputClass} w-40`}
                        />
                      </div>
                    ) : (
                      <span className="flex-1">
                        {i.isi}{" "}
                        <span className="text-[11px] text-slate-500">
                          · {SUMBER[i.sumber]}
                          {i.berlaku_sampai ? ` · berlaku s.d. ${i.berlaku_sampai}` : ""}
                        </span>
                        {i.berlaku_sampai && hariIni && i.berlaku_sampai < hariIni && (
                          <span className="ml-1.5 inline-block rounded bg-amber-100 px-1.5 py-0.5 text-[11px] font-medium text-amber-900">
                            Kedaluwarsa
                          </span>
                        )}
                      </span>
                    )}
                    {ubahId === i.id ? (
                      <>
                        <button
                          type="button"
                          onClick={() => ubah(i.id, { isi: ubahIsi, berlaku_sampai: ubahBerlaku || null })}
                          className="text-[12px] text-blue-700 hover:underline"
                        >
                          Simpan
                        </button>
                        <button
                          type="button"
                          onClick={() => setUbahId(null)}
                          className="text-[12px] text-slate-600 hover:underline"
                        >
                          Batal
                        </button>
                      </>
                    ) : (
                      <button
                        type="button"
                        onClick={() => {
                          setUbahId(i.id);
                          setUbahIsi(i.isi);
                          setUbahBerlaku(i.berlaku_sampai ?? "");
                        }}
                        className="text-[12px] text-slate-600 hover:underline"
                      >
                        Ubah
                      </button>
                    )}
                    <button type="button" onClick={() => ubah(i.id, { aktif: !i.aktif })} className="text-[12px] text-slate-600 hover:underline">
                      {i.aktif ? "Nonaktifkan" : "Aktifkan"}
                    </button>
                    <button type="button" onClick={() => setHapusTarget(i)} className="text-[12px] text-red-700 hover:underline">
                      Hapus
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        );
      })}

      <div className="flex flex-wrap items-center justify-between gap-2 text-[12px] text-slate-500">
        <span>
          Terpakai {terpakai} dari ±{BATAS_BLOK} karakter per percakapan; butir lama yang melewati batas tidak dikirim.
        </span>
        <span className="flex gap-3">
          {/* Unduhan berkas, bukan navigasi halaman. */}
          <a href="/api/ingatan?format=md" download className="text-blue-700 hover:underline">
            Unduh (Markdown)
          </a>
          {/* Unduhan berkas, bukan navigasi halaman. */}
          <a href="/api/ingatan?format=json" download className="text-blue-700 hover:underline">
            Unduh (JSON)
          </a>
        </span>
      </div>
      <p className="text-[12px] text-slate-500">
        Tip: di halaman Catat, ketik &ldquo;ingat: …&rdquo; untuk menyimpan langsung. Ingatan hanya dipakai untuk akun
        Anda dan ikut terhapus bila akun dihapus.
      </p>
      <DialogKonfirmasi
        open={Boolean(hapusTarget)}
        onOpenChange={(open) => {
          if (!open) setHapusTarget(null);
        }}
        judul="Hapus ingatan asisten?"
        pesan={hapusTarget ? `Anda akan menghapus ingatan "${hapusTarget.isi}".` : ""}
        labelKonfirmasi="Hapus"
        varianKonfirmasi="red"
        sibuk={sibukHapus}
        onKonfirmasi={konfirmasiHapus}
      />
    </div>
  );
}
