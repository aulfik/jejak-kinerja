"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { MessageSquare, ChevronDown, Loader2, Send } from "lucide-react";
import { IndikatorAi } from "@/components/indikator-ai";

export type RiwayatChat = { role: "user" | "assistant"; content: string };
export type JawabanChat = { balasan: string; tambahan?: ReactNode };

type Pesan = { id: string; role: "user" | "assistant"; content: string; tambahan?: ReactNode };

// Jumlah pesan terakhir yang ikut dikirim sebagai konteks (batas server 10).
const RIWAYAT_MAKS = 8;

/**
 * Kolom chat untuk memperbaiki draf AI di setiap tahap (Rencana SKP, Log Harian, Realisasi).
 * Panel ini hanya mengurus percakapan; apa yang terjadi dengan jawaban ditentukan pemanggil lewat onKirim.
 */
export function PanelChat(props: {
  judul: string;
  keterangan?: string;
  placeholder: string;
  contoh?: string[];
  sibukTeks?: string;
  terbukaAwal?: boolean;
  ringkas?: boolean;
  onKirim: (pesan: string, riwayat: RiwayatChat[]) => Promise<JawabanChat>;
}) {
  const [terbuka, setTerbuka] = useState(props.terbukaAwal ?? false);
  const [pesan, setPesan] = useState<Pesan[]>([]);
  const [teks, setTeks] = useState("");
  const [sibuk, setSibuk] = useState(false);
  const [galat, setGalat] = useState<string | null>(null);
  const daftar = useRef<HTMLDivElement>(null);

  useEffect(() => {
    daftar.current?.scrollTo({ top: daftar.current.scrollHeight, behavior: "smooth" });
  }, [pesan.length, sibuk]);

  async function kirim(isi: string) {
    const bersih = isi.trim();
    if (!bersih || sibuk) return;
    setGalat(null);
    setSibuk(true);
    setTeks("");
    const riwayat = pesan.slice(-RIWAYAT_MAKS).map(({ role, content }) => ({ role, content }));
    setPesan((p) => [...p, { id: `u-${Date.now()}`, role: "user", content: bersih }]);
    try {
      const jawab = await props.onKirim(bersih, riwayat);
      setPesan((p) => [
        ...p,
        { id: `a-${Date.now()}`, role: "assistant", content: jawab.balasan, tambahan: jawab.tambahan },
      ]);
    } catch (e) {
      setGalat(e instanceof Error ? e.message : "Gagal mengirim pesan.");
      setTeks(bersih);
    } finally {
      setSibuk(false);
    }
  }

  return (
    <section className="rounded-lg border border-blue-200 bg-blue-50/30">
      <button
        type="button"
        onClick={() => setTerbuka((t) => !t)}
        aria-expanded={terbuka}
        className="flex w-full items-center gap-2 px-3.5 py-2.5 text-left"
      >
        <MessageSquare className="size-4 shrink-0 text-blue-600" />
        <span className="flex-1">
          <span className="block text-[13px] font-semibold text-slate-800">{props.judul}</span>
          {props.keterangan && !props.ringkas && (
            <span className="block text-[12px] text-slate-500">{props.keterangan}</span>
          )}
        </span>
        <ChevronDown className={`size-4 text-slate-500 transition-transform ${terbuka ? "rotate-180" : ""}`} />
      </button>

      {terbuka && (
        <div className="jk-fade-in space-y-2.5 border-t border-blue-100 px-3.5 pb-3.5 pt-3">
          {pesan.length === 0 && props.contoh && props.contoh.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {props.contoh.map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => kirim(c)}
                  disabled={sibuk}
                  className="rounded-md border border-slate-200 bg-white px-2.5 py-1 text-left text-[12px] text-slate-700 hover:border-slate-300 hover:bg-slate-50 disabled:opacity-50"
                >
                  {c}
                </button>
              ))}
            </div>
          )}

          {pesan.length > 0 && (
            <div ref={daftar} className="max-h-[28rem] space-y-2.5 overflow-y-auto pr-1">
              {pesan.map((m) =>
                m.role === "user" ? (
                  <div key={m.id} className="flex justify-end">
                    <p className="max-w-[85%] whitespace-pre-wrap rounded-2xl rounded-br-xs bg-blue-600 px-3.5 py-2 text-[13px] text-white">
                      {m.content}
                    </p>
                  </div>
                ) : (
                  <div key={m.id} className="max-w-[95%] space-y-2">
                    <p className="whitespace-pre-wrap rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-[13px] text-slate-800">
                      {m.content}
                    </p>
                    {m.tambahan}
                  </div>
                ),
              )}
              {sibuk && <IndikatorAi ringkas teks={props.sibukTeks ?? "AI sedang memproses…"} />}
            </div>
          )}
          {pesan.length === 0 && sibuk && (
            <IndikatorAi ringkas teks={props.sibukTeks ?? "AI sedang memproses…"} />
          )}

          {galat && (
            <p role="alert" className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-[12px] text-red-900">
              {galat}
            </p>
          )}

          <form
            onSubmit={(e) => {
              e.preventDefault();
              kirim(teks);
            }}
            className="flex items-end gap-2"
          >
            <textarea
              value={teks}
              onChange={(e) => setTeks(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
                  e.preventDefault();
                  kirim(teks);
                }
              }}
              rows={2}
              maxLength={4000}
              placeholder={props.placeholder}
              aria-label={props.judul}
              className="min-h-[56px] max-h-[50vh] flex-1 resize-y overflow-y-auto rounded-lg border border-slate-200 bg-white px-3 py-2 text-[13px] outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20"
            />
            <button
              type="submit"
              disabled={sibuk || !teks.trim()}
              aria-label="Kirim"
              className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-blue-600 px-3 text-[13px] font-medium text-white hover:bg-blue-700 disabled:opacity-50"
            >
              {sibuk ? <Loader2 className="size-3.5 motion-safe:animate-spin" aria-hidden="true" /> : <Send className="size-3.5" />}
              <span className="hidden sm:inline">Kirim</span>
            </button>
          </form>
          <p className="text-[11px] text-slate-500">
            Enter untuk kirim, Shift+Enter untuk baris baru. Perubahan dari chat baru berlaku setelah Anda menyimpan atau menerapkannya.
          </p>
        </div>
      )}
    </section>
  );
}
