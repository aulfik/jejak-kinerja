"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { PanelChat, type RiwayatChat } from "@/components/panel-chat";
import type { IsiLog, UsulanLog } from "@/lib/usulan-log";
import { UsulanIngatan } from "@/components/usulan-ingatan";
import { DialogKonfirmasi } from "@/components/dialog-konfirmasi";

const LABEL: Partial<Record<keyof IsiLog, string>> = {
  tanggal: "Tanggal",
  rhkCode: "RHK",
  namaAktivitas: "Aktivitas",
  deskripsi: "Deskripsi",
  kuantitas: "Jumlah",
  satuan: "Satuan",
  dokumenPendukung: "Bukti",
  isHoliday: "Libur",
};

const tampil = (v: unknown) =>
  Array.isArray(v) ? v.join("; ") || "–" : v === null || v === undefined || v === "" ? "–" : String(v);

/** Kolom chat di halaman Log Harian: AI mengusulkan perubahan log tersimpan, pengguna menerapkannya. */
export function ChatLog(props: { mulai: string; akhir: string; labelRentang: string }) {
  async function kirim(pesan: string, riwayat: RiwayatChat[]) {
    const res = await fetch("/api/log/revisi", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ pesan, riwayat, mulai: props.mulai, akhir: props.akhir }),
    });
    const json = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(json.galat ?? "Gagal menyusun usulan.");
    const pertanyaan: string[] = json.pertanyaan ?? [];
    const ditolak: string[] = json.ditolak ?? [];
    return {
      balasan: json.balasan,
      tambahan: (
        <div className="space-y-2">
          {json.usulan.length > 0 && <DaftarUsulan usulan={json.usulan} />}
          {pertanyaan.length > 0 && (
            <ol className="list-decimal space-y-0.5 rounded-md border border-blue-200 bg-blue-50 py-2 pl-8 pr-3 text-[12px] text-blue-950">
              {pertanyaan.map((p, i) => (
                <li key={i}>{p}</li>
              ))}
            </ol>
          )}
          {ditolak.length > 0 && (
            <p className="text-[12px] text-amber-800">Tidak bisa diusulkan: {ditolak.join(" ")}</p>
          )}
          <UsulanIngatan usulan={json.usulanIngatan} />
        </div>
      ),
    };
  }

  return (
    <PanelChat
      judul="Perbaiki log lewat chat"
      keterangan={`AI mengusulkan koreksi untuk log ${props.labelRentang}. Tidak ada yang tersimpan sebelum Anda menekan Terapkan.`}
      placeholder="Mis. log rapat prodi tanggal 3 pindahkan ke U-5 dan tambahkan bukti notula"
      contoh={[
        "Perbaiki deskripsi yang belum memakai bahasa hasil",
        "Log mana yang belum punya bukti?",
      ]}
      sibukTeks="AI sedang menyusun usulan…"
      onKirim={kirim}
    />
  );
}

export function DaftarUsulan({ usulan }: { usulan: UsulanLog[] }) {
  const router = useRouter();
  const [status, setStatus] = useState<Record<string, "sibuk" | "diterapkan" | "diabaikan" | string>>({});
  const [konfirmasiHapus, setKonfirmasiHapus] = useState<UsulanLog | null>(null);

  async function terapkan(u: UsulanLog): Promise<boolean> {
    setStatus((s) => ({ ...s, [u.logId]: "sibuk" }));
    try {
      const res =
        u.aksi === "hapus"
          ? await fetch(`/api/log/${u.logId}`, { method: "DELETE" })
          : await fetch(`/api/log/${u.logId}`, {
              method: "PUT",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                tanggal: u.sesudah!.tanggal,
                rhkId: u.sesudah!.rhkId,
                namaAktivitas: u.sesudah!.namaAktivitas,
                deskripsi: u.sesudah!.deskripsi,
                kuantitas: u.sesudah!.kuantitas,
                satuan: u.sesudah!.satuan,
                dokumenPendukung: u.sesudah!.dokumenPendukung,
                isHoliday: u.sesudah!.isHoliday,
              }),
            });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json.galat ?? "Gagal menerapkan.");
      setStatus((s) => ({ ...s, [u.logId]: "diterapkan" }));
      return true;
    } catch (e) {
      setStatus((s) => ({ ...s, [u.logId]: e instanceof Error ? e.message : "Gagal menerapkan." }));
      return false;
    }
  }

  async function terapkanSatu(u: UsulanLog) {
    if (u.aksi === "hapus") {
      setKonfirmasiHapus(u);
      return;
    }
    if (await terapkan(u)) router.refresh();
  }

  async function konfirmasiTerapkanHapus() {
    if (!konfirmasiHapus) return;
    const target = konfirmasiHapus;
    const ok = await terapkan(target);
    setKonfirmasiHapus(null);
    if (ok) router.refresh();
  }

  async function terapkanSemua() {
    const sisa = usulan.filter((u) => !status[u.logId] && u.aksi === "ubah");
    for (const u of sisa) await terapkan(u);
    router.refresh();
  }

  const menunggu = usulan.filter((u) => !status[u.logId] && u.aksi === "ubah").length;

  return (
    <div className="space-y-2">
      {usulan.map((u) => {
        const st = status[u.logId];
        const selesai = st === "diterapkan" || st === "diabaikan";
        return (
          <div
            key={u.logId}
            className={`rounded-md border bg-white p-3 text-[12px] ${selesai ? "border-slate-200 opacity-60" : u.aksi === "hapus" ? "border-red-200" : "border-slate-200"}`}
          >
            <p className="font-medium text-slate-800">
              {u.aksi === "hapus" ? "Hapus: " : ""}
              {u.sebelum.tanggal} · {u.sebelum.rhkCode ?? "LIBUR"} · {u.sebelum.namaAktivitas}
            </p>
            <p className="text-slate-500">{u.alasan}</p>
            {u.aksi === "ubah" && u.sesudah && (
              <dl className="mt-1.5 space-y-1">
                {u.berubah.map((k) => (
                  <div key={k} className="grid grid-cols-[5.5rem_1fr] gap-2">
                    <dt className="text-slate-500">{LABEL[k] ?? k}</dt>
                    <dd>
                      <del className="bg-red-50 text-red-800">{tampil(u.sebelum[k])}</del>{" "}
                      <ins className="bg-emerald-50 text-emerald-800 no-underline">{tampil(u.sesudah![k])}</ins>
                    </dd>
                  </div>
                ))}
              </dl>
            )}
            <div className="mt-2 flex flex-wrap items-center gap-2">
              {!selesai && (
                <>
                  <button
                    type="button"
                    onClick={() => terapkanSatu(u)}
                    disabled={st === "sibuk"}
                    className={`rounded-md px-2.5 py-1 font-medium text-white disabled:opacity-50 ${u.aksi === "hapus" ? "bg-red-600 hover:bg-red-700" : "bg-blue-600 hover:bg-blue-700"}`}
                  >
                    {st === "sibuk" ? "Menerapkan…" : u.aksi === "hapus" ? "Hapus log" : "Terapkan"}
                  </button>
                  <button
                    type="button"
                    onClick={() => setStatus((s) => ({ ...s, [u.logId]: "diabaikan" }))}
                    className="rounded-md px-2.5 py-1 text-slate-600 hover:bg-slate-100"
                  >
                    Abaikan
                  </button>
                </>
              )}
              {st === "diterapkan" && <span className="text-emerald-700">Diterapkan</span>}
              {st === "diabaikan" && <span className="text-slate-500">Diabaikan</span>}
              {st && !["sibuk", "diterapkan", "diabaikan"].includes(st) && (
                <span className="text-red-700">{st}</span>
              )}
            </div>
          </div>
        );
      })}
      {menunggu > 1 && (
        <button
          type="button"
          onClick={terapkanSemua}
          className="rounded-md border border-blue-300 bg-white px-2.5 py-1 text-[12px] font-medium text-blue-700 hover:bg-blue-50"
        >
          Terapkan semua perubahan ({menunggu})
        </button>
      )}
      <DialogKonfirmasi
        open={Boolean(konfirmasiHapus)}
        onOpenChange={(open) => {
          if (!open) setKonfirmasiHapus(null);
        }}
        judul="Hapus log kegiatan?"
        pesan={
          konfirmasiHapus
            ? `Hapus log "${konfirmasiHapus.sebelum.namaAktivitas}" (${konfirmasiHapus.sebelum.tanggal})? Catatan yang dihapus tidak dapat dikembalikan.`
            : ""
        }
        labelKonfirmasi="Hapus"
        varianKonfirmasi="red"
        sibuk={Boolean(konfirmasiHapus && status[konfirmasiHapus.logId] === "sibuk")}
        onKonfirmasi={konfirmasiTerapkanHapus}
      />
    </div>
  );
}
