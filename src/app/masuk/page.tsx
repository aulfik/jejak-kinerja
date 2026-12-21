"use client";

import Link from "next/link";
import { useState, Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { LogoJejakKinerja } from "@/components/logo";
import { tujuanNextAman } from "@/lib/mcp-oauth";
import { catat } from "@/lib/analitik";

function FormMasuk() {
  const router = useRouter();
  const params = useSearchParams();
  const nextAman = tujuanNextAman(params.get("next"));

  const [email, setEmail] = useState("");
  const [kode, setKode] = useState("");
  const [tahap, setTahap] = useState<"email" | "kode">("email");
  const [sibuk, setSibuk] = useState(false);
  const [pesan, setPesan] = useState<string | null>(
    params.get("galat") ? "Tautan atau sesi masuk gagal. Minta kode baru di bawah atau masuk dengan Google." : null,
  );

  async function masukGoogle() {
    setPesan(null);
    const res = await fetch("/api/auth/google", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ next: nextAman }),
    }).catch(() => null);
    const json = await res?.json().catch(() => null);
    if (!res?.ok || !json?.url) {
      setPesan(json?.galat ?? "Masuk dengan Google belum tersedia. Gunakan kode email di bawah.");
      return;
    }
    window.location.assign(json.url);
  }

  async function kirimKode(e: React.FormEvent) {
    e.preventDefault();
    setSibuk(true);
    setPesan(null);
    const res = await fetch("/api/auth/otp", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email }),
    }).catch(() => null);
    const json = await res?.json().catch(() => null);
    setSibuk(false);
    if (!res?.ok) {
      setPesan(json?.galat ?? "Kode belum terkirim. Periksa alamat email Anda.");
      return;
    }
    setTahap("kode");
  }

  async function periksaKode(e: React.FormEvent) {
    e.preventDefault();
    setSibuk(true);
    setPesan(null);
    const res = await fetch("/api/auth/verifikasi", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, token: kode }),
    }).catch(() => null);
    const json = await res?.json().catch(() => null);
    setSibuk(false);
    if (!res?.ok) {
      setPesan(json?.galat ?? "Kode salah atau sudah kedaluwarsa.");
      return;
    }
    // Akun baru dibuat otomatis saat pertama kali masuk; server menandainya lewat `baru`.
    if (json?.baru) catat("daftar_berhasil", { metode: "email" });
    router.replace(nextAman);
    router.refresh();
  }

  return (
    <div className="w-full max-w-sm space-y-6">
      <div className="space-y-2 text-center">
        <Link href="/selamat-datang" className="inline-flex flex-col items-center gap-2 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500/40">
          <LogoJejakKinerja ukuran="lg" denganNama={false} />
          <h1 className="text-2xl font-bold tracking-tight text-slate-800">Jejak Kinerja</h1>
        </Link>
        <p className="text-[14px] leading-relaxed text-slate-500">
          Ceritakan kegiatan Anda, kami susun log harian dan realisasi SKP yang siap disalin.
        </p>
      </div>

      <button
        type="button"
        onClick={masukGoogle}
        className="flex w-full items-center justify-center gap-3 rounded-md border border-slate-200 bg-white px-4 py-2.5 text-[14px] font-medium text-slate-700 shadow-xs hover:bg-slate-50 transition-colors"
      >
        <svg viewBox="0 0 24 24" className="size-4" aria-hidden="true">
          <path fill="#4285F4" d="M22.6 12.2c0-.8-.1-1.5-.2-2.2H12v4.2h5.9a5 5 0 0 1-2.2 3.3v2.7h3.6c2.1-1.9 3.3-4.8 3.3-8z" />
          <path fill="#34A853" d="M12 23c3 0 5.5-1 7.3-2.7l-3.6-2.7c-1 .7-2.2 1.1-3.7 1.1-2.9 0-5.3-1.9-6.2-4.5H2.1v2.8A11 11 0 0 0 12 23z" />
          <path fill="#FBBC05" d="M5.8 14.2a6.6 6.6 0 0 1 0-4.3V7.1H2.1a11 11 0 0 0 0 9.9l3.7-2.8z" />
          <path fill="#EA4335" d="M12 5.4c1.6 0 3.1.6 4.2 1.7l3.2-3.2A11 11 0 0 0 2.1 7.1l3.7 2.8C6.7 7.3 9.1 5.4 12 5.4z" />
        </svg>
        Masuk dengan Google
      </button>

      <div className="flex items-center gap-3 text-[13px] text-slate-500">
        <span className="h-px flex-1 bg-slate-200" />
        atau dengan kode email
        <span className="h-px flex-1 bg-slate-200" />
      </div>

      {tahap === "email" ? (
        <form onSubmit={kirimKode} className="space-y-3">
          <label className="block text-[13px] font-medium text-slate-700" htmlFor="email">
            Alamat email
          </label>
          <input
            id="email"
            type="email"
            required
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="nama@instansi.go.id"
            className="w-full rounded-md border border-slate-200 bg-white px-3 py-2 text-[14px] outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20"
          />
          <button
            type="submit"
            disabled={sibuk}
            className="w-full rounded-md bg-blue-600 px-4 py-2 text-[14px] font-medium text-white hover:bg-blue-700 transition-colors disabled:opacity-60"
          >
            {sibuk ? "Mengirim…" : "Kirim kode"}
          </button>
          <p className="text-center text-[12px] leading-relaxed text-slate-600">
            Belum pernah mendaftar? Akun baru dibuat otomatis saat pertama kali masuk dengan email atau Google — tanpa kata sandi, langsung mendapat 100 kredit gratis.
          </p>
        </form>
      ) : (
        <form onSubmit={periksaKode} className="space-y-3">
          <p className="text-[13px] text-slate-600">
            Kode 6 angka sudah dikirim ke <strong>{email}</strong>.
          </p>
          <label className="block text-[13px] font-medium text-slate-700" htmlFor="kode-otp">
            Kode dari email
          </label>
          <input
            id="kode-otp"
            inputMode="numeric"
            autoComplete="one-time-code"
            required
            maxLength={6}
            value={kode}
            onChange={(e) => setKode(e.target.value.replace(/\D/g, ""))}
            placeholder="123456"
            className="w-full rounded-md border border-slate-200 bg-white px-3 py-2 text-center text-xl tracking-[0.4em] outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20"
          />
          <button
            type="submit"
            disabled={sibuk || kode.length < 6}
            className="w-full rounded-md bg-blue-600 px-4 py-2 text-[14px] font-medium text-white hover:bg-blue-700 transition-colors disabled:opacity-60"
          >
            {sibuk ? "Memeriksa…" : "Masuk"}
          </button>
          <button
            type="button"
            onClick={() => setTahap("email")}
            className="w-full text-[13px] text-slate-500 hover:text-slate-700 underline"
          >
            Ganti email
          </button>
        </form>
      )}

      {pesan && (
        <p role="alert" className="rounded-md bg-amber-50 px-3.5 py-2.5 text-[13px] text-amber-900 border border-amber-200">
          {pesan}
        </p>
      )}

      <div className="text-center">
        <Link href="/demo" className="text-[13px] font-medium text-blue-700 hover:underline">
          Lihat demo interaktif tanpa login →
        </Link>
      </div>

      <div className="flex flex-wrap items-center justify-center gap-3 text-[12px] text-slate-500">
        <Link href="/privasi" className="hover:text-slate-600 underline">
          Kebijakan Privasi
        </Link>
        <span>·</span>
        <Link href="/syarat" className="hover:text-slate-600 underline">
          Syarat Layanan
        </Link>
        <span>·</span>
        <Link href="/kontak" className="hover:text-slate-600 underline">
          Kontak &amp; Bantuan
        </Link>
      </div>

      <p className="text-center text-[12px] text-slate-500">
        Jejak Kinerja tidak berafiliasi dengan BKN, KemenPANRB, atau Kemdiktisaintek.
      </p>
    </div>
  );
}

export default function HalamanMasuk() {
  return (
    <main className="flex min-h-dvh items-center justify-center bg-slate-50/70 px-4 py-12">
      <Suspense>
        <FormMasuk />
      </Suspense>
    </main>
  );
}
