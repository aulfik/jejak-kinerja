"use client";

import { KeyRound, ShieldCheck } from "lucide-react";
import { useState } from "react";
import { LogoJejakKinerja } from "@/components/logo";
import { LABEL_SCOPE_MCP, SCOPE_MCP, type ScopeMcp } from "@/lib/mcp-token";

interface FormOtorisasiMcpProps {
  clientId: string;
  clientName: string;
  redirectUri: string;
  emailPengguna: string;
  scopeAwal: ScopeMcp;
  state: string;
  codeChallenge: string;
  nonce: string;
}

export function FormOtorisasiMcp({
  clientId,
  clientName,
  redirectUri,
  emailPengguna,
  scopeAwal,
  state,
  codeChallenge,
  nonce,
}: FormOtorisasiMcpProps) {
  const [scope, setScope] = useState<ScopeMcp>(scopeAwal);
  const [sibuk, setSibuk] = useState(false);
  const [galat, setGalat] = useState<string | null>(null);

  async function kirimKeputusan(keputusan: "izinkan" | "tolak") {
    if (sibuk) return;
    setSibuk(true);
    setGalat(null);
    try {
      const res = await fetch("/api/mcp/oauth/approve", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          clientId,
          redirectUri,
          scope,
          state: state || undefined,
          codeChallenge,
          codeChallengeMethod: "S256",
          keputusan,
          nonce,
        }),
      });
      const json = (await res.json().catch(() => ({}))) as { redirectUrl?: string; galat?: string };
      if (!res.ok || !json.redirectUrl) {
        setGalat(json.galat ?? "Gagal memproses persetujuan otorisasi.");
        setSibuk(false);
        return;
      }
      window.location.assign(json.redirectUrl);
    } catch {
      setGalat("Gangguan jaringan saat memproses otorisasi.");
      setSibuk(false);
    }
  }

  return (
    <section className="w-full rounded-lg border border-slate-200 bg-white p-6 shadow-xs space-y-5">
      <div className="flex items-center gap-3">
        <LogoJejakKinerja ukuran="md" denganNama={false} />
        <div>
          <h1 className="text-[16px] font-semibold text-slate-900">Hubungkan Klien MCP</h1>
          <p className="text-[12px] text-slate-500">Masuk sebagai {emailPengguna}</p>
        </div>
      </div>

      <div className="rounded-md border border-slate-200 bg-slate-50 p-3.5 space-y-1.5 text-[13px]">
        <p className="text-slate-700">
          Aplikasi <strong>{clientName}</strong> meminta izin terhubung ke akun Jejak Kinerja Anda lewat MCP.
        </p>
        <p className="break-all font-mono text-[11px] text-slate-500">Redirect: {redirectUri}</p>
      </div>

      <fieldset className="space-y-2">
        <legend className="text-[12px] font-medium text-slate-700">Pilih tingkat izin</legend>
        {SCOPE_MCP.map((pilihan) => (
          <label
            key={pilihan}
            className={`flex cursor-pointer items-start gap-2.5 rounded-md border p-3 text-[12px] ${
              scope === pilihan ? "border-blue-600 bg-blue-50/70" : "border-slate-200 bg-white hover:bg-slate-50"
            }`}
          >
            <input
              type="radio"
              name="scope"
              value={pilihan}
              checked={scope === pilihan}
              onChange={() => setScope(pilihan)}
              className="mt-0.5 text-blue-600"
            />
            <div>
              <p className="font-medium text-slate-900">{pilihan === "baca" ? "Hanya baca" : "Baca & tulis"}</p>
              <p className="text-slate-600">{LABEL_SCOPE_MCP[pilihan]}</p>
            </div>
          </label>
        ))}
      </fieldset>

      <div className="flex items-start gap-2 rounded-md border border-emerald-200 bg-emerald-50/70 p-3 text-[12px] text-emerald-900">
        <ShieldCheck className="mt-0.5 size-4 shrink-0 text-emerald-700" aria-hidden="true" />
        <p>
          Asisten AI tetap patuh pada aturan persetujuan manusia dan tidak menyimpan log tanpa konfirmasi Anda. Token
          dapat dicabut kapan saja dari halaman Integrasi.
        </p>
      </div>

      {galat && (
        <p role="alert" className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-[12px] text-red-800">
          {galat}
        </p>
      )}

      <div className="flex items-center justify-end gap-2">
        <button
          type="button"
          disabled={sibuk}
          onClick={() => void kirimKeputusan("tolak")}
          className="inline-flex h-9 items-center rounded-md border border-slate-200 bg-white px-3.5 text-[13px] font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
        >
          Tolak
        </button>
        <button
          type="button"
          disabled={sibuk}
          onClick={() => void kirimKeputusan("izinkan")}
          className="inline-flex h-9 items-center gap-1.5 rounded-md bg-blue-600 px-4 text-[13px] font-medium text-white hover:bg-blue-700 disabled:opacity-50"
        >
          <KeyRound className="size-3.5" aria-hidden="true" />
          <span>{sibuk ? "Memproses..." : "Izinkan akses"}</span>
        </button>
      </div>
    </section>
  );
}
