"use client";

import { useState } from "react";

type Usulan = { jenis: "pengguna" | "pelajaran"; isi: string };

/** Usulan ingatan dari AI di bawah balasan chat. Tidak ada yang tersimpan sebelum pengguna menekan Ingat. */
export function UsulanIngatan({ usulan }: { usulan: Usulan[] | undefined }) {
  const [status, setStatus] = useState<Record<string, "sibuk" | "tersimpan" | "diabaikan" | string>>({});
  if (!usulan?.length) return null;

  async function simpan(u: Usulan) {
    setStatus((s) => ({ ...s, [u.isi]: "sibuk" }));
    const res = await fetch("/api/ingatan", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ jenis: u.jenis, isi: u.isi, sumber: "usulan_ai" }),
    }).catch(() => null);
    const json = await res?.json().catch(() => ({}));
    setStatus((s) => ({ ...s, [u.isi]: res?.ok ? "tersimpan" : (json?.galat ?? "Gagal menyimpan.") }));
  }

  return (
    <div className="rounded-lg border border-violet-200 bg-violet-50/60 p-3 text-[13px] text-violet-950">
      <p className="font-medium">Simpan ke ingatan?</p>
      <p className="text-[12px] text-violet-800/80">Asisten akan memakainya di percakapan berikutnya. Bisa diubah di Pengaturan.</p>
      <ul className="mt-2 space-y-1.5">
        {usulan.map((u) => {
          const st = status[u.isi];
          return (
            <li key={u.isi} className="flex flex-wrap items-center gap-2">
              <span className="flex-1">{u.isi}</span>
              {!st || st === "sibuk" ? (
                <>
                  <button
                    type="button"
                    disabled={st === "sibuk"}
                    onClick={() => simpan(u)}
                    className="rounded-md bg-violet-600 px-2.5 py-0.5 text-[12px] font-medium text-white hover:bg-violet-700 disabled:opacity-50"
                  >
                    {st === "sibuk" ? "Menyimpan…" : "Ingat"}
                  </button>
                  <button
                    type="button"
                    onClick={() => setStatus((s) => ({ ...s, [u.isi]: "diabaikan" }))}
                    className="rounded-md px-2 py-0.5 text-[12px] text-violet-700 hover:bg-violet-100"
                  >
                    Abaikan
                  </button>
                </>
              ) : (
                <span className={`text-[12px] ${st === "tersimpan" ? "text-emerald-700" : st === "diabaikan" ? "text-slate-500" : "text-red-700"}`}>
                  {st === "tersimpan" ? "Diingat" : st === "diabaikan" ? "Diabaikan" : st}
                </span>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
