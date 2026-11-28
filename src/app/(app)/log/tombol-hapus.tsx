"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

export function TombolHapusLog({ id }: { id: string }) {
  const router = useRouter();
  const [sibuk, setSibuk] = useState(false);

  async function hapus() {
    if (!window.confirm("Hapus log ini?")) return;
    setSibuk(true);
    const res = await fetch(`/api/log/${id}`, { method: "DELETE" });
    setSibuk(false);
    if (!res.ok) {
      window.alert("Gagal menghapus log.");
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
