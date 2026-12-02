"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

export function TombolHapusLog({ id, judul }: { id: string; judul?: string }) {
  const router = useRouter();
  const [sibuk, setSibuk] = useState(false);

  async function hapus() {
    const target = judul?.trim() ? `log "${judul.trim()}"` : "log ini";
    if (!window.confirm(`Hapus ${target}? Catatan yang dihapus tidak dapat dikembalikan.`)) return;
    setSibuk(true);
    const res = await fetch(`/api/log/${id}`, { method: "DELETE" });
    setSibuk(false);
    if (!res.ok) {
      window.alert("Log belum bisa dihapus. Periksa koneksi lalu coba lagi.");
      return;
    }
    router.refresh();
  }

  return (
    <button
      type="button"
      onClick={hapus}
      disabled={sibuk}
      className="text-xs text-stone-500 hover:text-red-700 disabled:opacity-50"
    >
      Hapus
    </button>
  );
}
