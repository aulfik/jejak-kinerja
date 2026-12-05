"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { DialogKonfirmasi } from "@/components/dialog-konfirmasi";
import { useToast } from "@/components/toast";

export function TombolHapusLog({ id, judul }: { id: string; judul?: string }) {
  const router = useRouter();
  const { tampilToast } = useToast();
  const [buka, setBuka] = useState(false);
  const [sibuk, setSibuk] = useState(false);

  const target = judul?.trim() ? `log "${judul.trim()}"` : "log ini";

  async function hapus() {
    setSibuk(true);
    try {
      const res = await fetch(`/api/log/${id}`, { method: "DELETE" });
      if (!res.ok) {
        tampilToast("Log belum bisa dihapus. Periksa koneksi lalu coba lagi.", "peringatan");
        return;
      }
      setBuka(false);
      tampilToast("Log kegiatan dihapus.");
      router.refresh();
    } catch {
      tampilToast("Log belum bisa dihapus. Periksa koneksi lalu coba lagi.", "peringatan");
    } finally {
      setSibuk(false);
    }
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setBuka(true)}
        disabled={sibuk}
        className="text-xs text-stone-500 hover:text-red-700 disabled:opacity-50"
      >
        Hapus
      </button>

      <DialogKonfirmasi
        open={buka}
        onOpenChange={setBuka}
        judul="Hapus log kegiatan?"
        pesan={`Anda akan menghapus ${target}. Catatan yang sudah dihapus tidak dapat dikembalikan.`}
        labelKonfirmasi="Hapus"
        varianKonfirmasi="red"
        sibuk={sibuk}
        onKonfirmasi={hapus}
      />
    </>
  );
}
