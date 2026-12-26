"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { useRouter } from "next/navigation";
import { KreditHabis } from "@/components/kredit-habis";
import { usePenjagaPerubahan } from "@/components/penjaga-perubahan";
import { tautanTelegram, tautanWa } from "@/lib/kontak";
import type { DrafLog, EntriLog } from "@/lib/ai/log";
import { PageHeader, Callout, Tag, inputClass, selectClass } from "@/components/notion/ui";
import { Check, FileText, Loader2, Mic, Paperclip, ShieldAlert, ShieldCheck, Square, Trash2, X } from "lucide-react";
import { DialogKonfirmasi } from "@/components/dialog-konfirmasi";
import { IndikatorAi } from "@/components/indikator-ai";
import { useToast } from "@/components/toast";
import { rapikanDrafLog } from "@/lib/draf-log";
import { UsulanIngatan } from "@/components/usulan-ingatan";
import { DaftarUsulan } from "../log/chat-log";
import { HARI_REVISI_CATAT, niatUbahLog } from "@/lib/niat-chat";
import {
  evaluasiRisikoLampiran,
  formatRingkasLampiran,
  MAKS_BERKAS_CATAT,
  MAKS_UKURAN_BERKAS_CATAT,
} from "@/lib/lampiran-catat";
import { mundurHari } from "@/lib/periode";
import { ambilContohCatat } from "@/lib/contoh-catat";

const subscribeStorageChat = (cb: () => void) => {
  window.addEventListener("storage", cb);
  return () => window.removeEventListener("storage", cb);
};
const bacaTinggiChatTersimpan = (): number | null => {
  try {
    const tersimpan = window.localStorage.getItem(KUNCI_TINGGI_CHAT);
    if (!tersimpan) return null;
    const angka = Number(tersimpan);
    return Number.isFinite(angka) && angka > 0 ? jepitTinggi(angka) : null;
  } catch {
    return null;
  }
};
function buatIdPesanSementara(awalan: "u" | "a" | "r"): string {
  return `${awalan}-${Date.now()}`;
}
import type { RumpunPeran } from "@/lib/peran-pengguna";
import { deteksiDataSensitif, formatRingkasRedaksi } from "@/lib/privasi";
import { catat } from "@/lib/analitik";
import { tahunDari } from "@/lib/tahun";
import type { UsulanLog } from "@/lib/usulan-log";

export type PesanChat = {
  id: string;
  role: "user" | "assistant";
  content: string;
  draf: (DrafLog & { tersimpan?: Record<number, string> }) | null;
  /** Hasil router "ubah log" (skill revisi-log); hanya di layar, tidak disimpan di riwayat. */
  revisi?: { usulan: UsulanLog[]; pertanyaan: string[]; ditolak: string[]; usulanIngatan?: DrafLog["usulanIngatan"] };
};

type RhkPilihan = { id: string; code: string; shortTitle: string; defaultSatuan: string | null };

interface SpeechRecognitionResultAlternativeLike {
  transcript: string;
}

interface SpeechRecognitionResultLike {
  isFinal: boolean;
  length: number;
  0?: SpeechRecognitionResultAlternativeLike;
}

interface SpeechRecognitionEventLike {
  resultIndex: number;
  results: ArrayLike<SpeechRecognitionResultLike>;
}

interface SpeechRecognitionLike {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: { error?: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}


/** RHK per tahun Rencana SKP; tahun tanpa daftar = Rencana SKP belum ada → log "menunggu RHK". */
type RhkPerTahun = Record<number, RhkPilihan[]>;

const KUNCI_TINGGI_CHAT = "jk:catat:tinggi-input";
const TINGGI_INPUT_MIN = 48;
const TINGGI_INPUT_DEFAULT = 68;
const TINGGI_INPUT_MAKS_BAWAAN = 480;

const subscribeResizeChat = (cb: () => void) => {
  window.addEventListener("resize", cb);
  return () => window.removeEventListener("resize", cb);
};

function batasTinggiMaks(): number {
  return Math.max(200, Math.round((typeof window !== "undefined" ? window.innerHeight : 800) * 0.6));
}

function jepitTinggi(n: number): number {
  return Math.round(Math.max(TINGGI_INPUT_MIN, Math.min(batasTinggiMaks(), n)));
}

export function Chat(props: {
  awal: PesanChat[];
  rhkPerTahun: RhkPerTahun;
  /** Tanggal hari ini dari server (ikut penimpa tanggal uji). */
  hariIni: string;
  waAdmin: string | null;
  telegramAdmin?: string | null;
  /** Saldo kredit saat halaman dimuat; diperbarui lewat router.refresh() setelah setiap langkah AI. */
  kredit?: number | null;
  isianAwal?: string;
  rumpunPeran?: RumpunPeran;
  namaAsisten?: string;
  driveTerhubung?: boolean;
}) {
  const daftarContoh = ambilContohCatat(props.rumpunPeran ?? "netral");
  const [pesan, setPesan] = useState<PesanChat[]>(props.awal);
  const [teks, setTeks] = useState(props.isianAwal ?? "");
  const [lampiran, setLampiran] = useState<{ file: File; pratinjauUrl: string | null }[]>([]);
  const [simpanDrive, setSimpanDrive] = useState(Boolean(props.driveTerhubung));
  const [seretAktif, setSeretAktif] = useState(false);
  const [sibuk, setSibuk] = useState(false);
  const [merekamSuara, setMerekamSuara] = useState(false);
  const [mentranskrip, setMentranskrip] = useState(false);
  const [tahapProses, setTahapProses] = useState<string | null>(null);
  const [galat, setGalat] = useState<string | null>(null);
  const [kreditHabis, setKreditHabis] = useState<string | null>(null);
  const [dibuangSesi, setDibuangSesi] = useState<Record<string, boolean>>({});
  const [konfirmasiBersihkan, setKonfirmasiBersihkan] = useState(false);
  const [sedangBersihkan, setSedangBersihkan] = useState(false);
  const tinggiTersimpan = useSyncExternalStore(subscribeStorageChat, bacaTinggiChatTersimpan, () => null);
  const tinggiMaksAria = useSyncExternalStore(subscribeResizeChat, batasTinggiMaks, () => TINGGI_INPUT_MAKS_BAWAAN);
  const [tinggiLokal, setTinggiLokal] = useState<number | null | undefined>(undefined);
  const tinggiInput = tinggiLokal !== undefined ? tinggiLokal : tinggiTersimpan;
  const [kreditLokal, setKreditLokal] = useState<{ untukProp: number | null | undefined; nilai: number } | null>(null);
  const kreditTampil =
    kreditLokal && kreditLokal.untukProp === props.kredit ? kreditLokal.nilai : (props.kredit ?? null);
  const router = useRouter();
  const { tampilToast } = useToast();
  const akhir = useRef<HTMLDivElement>(null);
  const inputFileRef = useRef<HTMLInputElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const seretTinggiRef = useRef<{ awalY: number; awalTinggi: number } | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const speechRef = useRef<SpeechRecognitionLike | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const lampiranRef = useRef(lampiran);
  useEffect(() => {
    lampiranRef.current = lampiran;
  }, [lampiran]);
  const [pesanAwalIds, setPesanAwalIds] = useState<Set<string>>(() => new Set(props.awal.map((m) => m.id)));

  const adaDrafSesiBelumDisetujui = pesan.some((m) => {
    if (pesanAwalIds.has(m.id) || !m.draf?.entri?.length) return false;
    return m.draf.entri.some((_, i) => !m.draf?.tersimpan?.[i] && !dibuangSesi[`${m.id}:${i}`]);
  });
  const teksDiubah = teks.trim().length > 0 && teks.trim() !== (props.isianAwal ?? "").trim();
  const temuanTeks = deteksiDataSensitif(teks);
  const peringatanLampiran = evaluasiRisikoLampiran(
    lampiran.map((l) => ({
      nama: l.file.name,
      adalahGambar: l.file.type.startsWith("image/") || /\.(jpe?g|png|webp)$/i.test(l.file.name),
    })),
  );
  const adaRisikoTinggiPrivasi =
    temuanTeks.adaKredensial || peringatanLampiran.some((item) => item.tingkat === "tinggi");

  usePenjagaPerubahan({
    aktif: sibuk || teksDiubah || lampiran.length > 0 || adaDrafSesiBelumDisetujui,
    judul: sibuk ? "AI sedang menyusun draf" : "Catatan belum dikirim atau disetujui",
    pesan: sibuk
      ? "Permintaan Catat Kegiatan masih diproses oleh AI. Jika Anda meninggalkan halaman sekarang, balasannya belum tersimpan."
      : adaDrafSesiBelumDisetujui
        ? "Masih ada kartu draf log hasil AI pada sesi ini yang belum Anda tekan Setujui."
        : "Teks cerita kegiatan atau lampiran di kotak pesan belum dikirim.",
    labelTetap: "Lanjutkan mencatat",
  });

  function simpanTinggi(nilai: number | null) {
    const rapi = nilai == null ? null : jepitTinggi(nilai);
    setTinggiLokal(rapi);
    try {
      if (rapi == null) window.localStorage.removeItem(KUNCI_TINGGI_CHAT);
      else window.localStorage.setItem(KUNCI_TINGGI_CHAT, String(rapi));
    } catch {
      // Abaikan bila localStorage tidak tersedia.
    }
  }

  function mulaiSeretTinggi(e: React.PointerEvent<HTMLDivElement>) {
    e.preventDefault();
    e.currentTarget.setPointerCapture?.(e.pointerId);
    const tinggiSekarang = textareaRef.current?.getBoundingClientRect().height || tinggiInput || 68;
    seretTinggiRef.current = { awalY: e.clientY, awalTinggi: tinggiSekarang };
  }

  function gerakSeretTinggi(e: React.PointerEvent<HTMLDivElement>) {
    if (!seretTinggiRef.current) return;
    const delta = seretTinggiRef.current.awalY - e.clientY;
    setTinggiLokal(jepitTinggi(seretTinggiRef.current.awalTinggi + delta));
  }

  function selesaiSeretTinggi() {
    if (!seretTinggiRef.current) return;
    seretTinggiRef.current = null;
    const tinggiAktual = textareaRef.current?.getBoundingClientRect().height;
    const nilaiAkhir = tinggiAktual && tinggiAktual > 0 ? tinggiAktual : tinggiInput;
    if (nilaiAkhir != null) simpanTinggi(nilaiAkhir);
  }

  function ketikSeretTinggi(e: React.KeyboardEvent<HTMLDivElement>) {
    if (e.key === "ArrowUp" || e.key === "ArrowDown") {
      e.preventDefault();
      const dasar = textareaRef.current?.getBoundingClientRect().height || tinggiInput || 68;
      simpanTinggi(dasar + (e.key === "ArrowUp" ? 24 : -24));
    } else if (e.key === "Home" || e.key === "Escape") {
      e.preventDefault();
      simpanTinggi(null);
    }
  }

  useEffect(() => {
    akhir.current?.scrollIntoView({ behavior: "smooth" });
  }, [pesan.length, sibuk]);

  useEffect(() => {
    return () => {
      lampiranRef.current.forEach((l) => {
        if (l.pratinjauUrl) URL.revokeObjectURL(l.pratinjauUrl);
      });
      speechRef.current?.stop();
      if (recorderRef.current && recorderRef.current.state !== "inactive") {
        recorderRef.current.stop();
      }
    };
  }, []);

  function tempelTeksSuara(potongan: string) {
    const bersih = potongan.trim();
    if (!bersih) return;
    setTeks((lama) => {
      const rapih = lama.trimEnd();
      return rapih ? `${rapih} ${bersih}` : bersih;
    });
  }

  async function unggahAudioTranskrip(blob: Blob) {
    setMentranskrip(true);
    setGalat(null);
    try {
      const form = new FormData();
      const tipe = blob.type || "audio/webm";
      const ext = tipe.includes("ogg") ? "ogg" : tipe.includes("mp4") ? "m4a" : "webm";
      form.append("audio", blob, `rekaman.${ext}`);
      const res = await fetch("/api/catat/transkrip", { method: "POST", body: form });
      const json = (await res.json().catch(() => ({}))) as { teks?: string; galat?: string };
      if (!res.ok || !json.teks) {
        setGalat(json.galat ?? "Gagal mengubah suara menjadi teks.");
        return;
      }
      tempelTeksSuara(json.teks);
      tampilToast("Rekaman suara berhasil ditranskrip.");
    } catch {
      setGalat("Gangguan jaringan saat mentranskrip rekaman suara.");
    } finally {
      setMentranskrip(false);
    }
  }

  async function toggleRekamSuara() {
    if (merekamSuara) {
      if (speechRef.current) {
        speechRef.current.stop();
        speechRef.current = null;
      }
      if (recorderRef.current && recorderRef.current.state !== "inactive") {
        recorderRef.current.stop();
      }
      setMerekamSuara(false);
      return;
    }

    setGalat(null);
    const w = window as unknown as {
      SpeechRecognition?: new () => SpeechRecognitionLike;
      webkitSpeechRecognition?: new () => SpeechRecognitionLike;
    };
    const SpeechCtor = w.SpeechRecognition ?? w.webkitSpeechRecognition;

    if (SpeechCtor) {
      try {
        const rec = new SpeechCtor();
        rec.lang = "id-ID";
        rec.continuous = true;
        rec.interimResults = false;
        rec.onresult = (ev) => {
          const bagian: string[] = [];
          for (let i = ev.resultIndex; i < ev.results.length; i++) {
            const item = ev.results[i];
            if (item?.isFinal && item[0]?.transcript) {
              bagian.push(item[0].transcript);
            }
          }
          if (bagian.length) tempelTeksSuara(bagian.join(" "));
        };
        rec.onerror = (ev) => {
          setMerekamSuara(false);
          speechRef.current = null;
          if (ev.error && ev.error !== "aborted" && ev.error !== "no-speech") {
            setGalat("Dikte suara terhenti atau izin mikrofon ditolak.");
          }
        };
        rec.onend = () => {
          setMerekamSuara(false);
          speechRef.current = null;
        };
        speechRef.current = rec;
        rec.start();
        setMerekamSuara(true);
        return;
      } catch {
        speechRef.current = null;
      }
    }

    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") {
      setGalat("Browser ini tidak mendukung perekaman suara atau dikte langsung.");
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const rec = new MediaRecorder(stream);
      chunksRef.current = [];
      rec.ondataavailable = (e) => {
        if (e.data.size > 0) chunksRef.current.push(e.data);
      };
      rec.onstop = () => {
        stream.getTracks().forEach((t) => t.stop());
        const blob = new Blob(chunksRef.current, { type: rec.mimeType || "audio/webm" });
        chunksRef.current = [];
        recorderRef.current = null;
        setMerekamSuara(false);
        if (blob.size > 0) void unggahAudioTranskrip(blob);
      };
      recorderRef.current = rec;
      rec.start();
      setMerekamSuara(true);
    } catch {
      setGalat("Izin mikrofon ditolak atau tidak tersedia pada perangkat ini.");
    }
  }

  function tambahLampiran(files: FileList | File[]) {
    const masuk = Array.from(files);
    if (!masuk.length) return;
    setGalat(null);
    const diterima: { file: File; pratinjauUrl: string | null }[] = [];
    for (const f of masuk) {
      const jenisSah = ["application/pdf", "image/jpeg", "image/png", "image/webp"].includes(f.type);
      const namaSah = /\.(pdf|jpe?g|png|webp)$/i.test(f.name);
      if (!jenisSah && !namaSah) {
        setGalat(`Format ${f.name} tidak didukung. Gunakan PDF, JPG, PNG, atau WebP.`);
        continue;
      }
      if (f.size > MAKS_UKURAN_BERKAS_CATAT) {
        setGalat(`Ukuran ${f.name} melebihi batas 4 MB.`);
        continue;
      }
      const pratinjauUrl = f.type.startsWith("image/") ? URL.createObjectURL(f) : null;
      diterima.push({ file: f, pratinjauUrl });
    }
    if (!diterima.length) return;
    setLampiran((lama) => {
      const sisa = MAKS_BERKAS_CATAT - lama.length;
      if (sisa <= 0) {
        diterima.forEach((d) => d.pratinjauUrl && URL.revokeObjectURL(d.pratinjauUrl));
        setGalat(`Maksimal ${MAKS_BERKAS_CATAT} lampiran per pesan.`);
        return lama;
      }
      const tambah = diterima.slice(0, sisa);
      diterima.slice(sisa).forEach((d) => d.pratinjauUrl && URL.revokeObjectURL(d.pratinjauUrl));
      if (diterima.length > sisa) setGalat(`Maksimal ${MAKS_BERKAS_CATAT} lampiran per pesan.`);
      return [...lama, ...tambah];
    });
  }

  function hapusLampiran(indeks: number) {
    setLampiran((lama) => {
      const target = lama[indeks];
      if (target?.pratinjauUrl) URL.revokeObjectURL(target.pratinjauUrl);
      return lama.filter((_, i) => i !== indeks);
    });
  }

  async function bacaStreamCatat(
    res: Response,
    onTahap: (pesanTahap: string) => void,
  ): Promise<{
    ok: boolean;
    status: number;
    pesanId?: string;
    draf?: DrafLog;
    kreditSaldo?: number;
    pesanTersimpan?: string;
    peringatanPrivasi?: string[];
    galat?: string;
    dibatalkan?: boolean;
    kreditHabis?: boolean;
  }> {
    if (!res.body) return { ok: false, status: 500, galat: "Stream respons kosong." };
    const reader = res.body.getReader();
    const decoder = new TextDecoder();
    let buffer = "";
    let hasilAkhir: {
      ok: boolean;
      status: number;
      pesanId?: string;
      draf?: DrafLog;
      kreditSaldo?: number;
      pesanTersimpan?: string;
      peringatanPrivasi?: string[];
      galat?: string;
      dibatalkan?: boolean;
      kreditHabis?: boolean;
    } | null = null;

    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });

      const frames = buffer.split("\n\n");
      buffer = frames.pop() ?? "";
      for (const frame of frames) {
        let namaEvent = "message";
        const dataBaris: string[] = [];
        for (const line of frame.split("\n")) {
          if (line.startsWith("event:")) namaEvent = line.slice(6).trim();
          else if (line.startsWith("data:")) dataBaris.push(line.slice(5).trim());
        }
        if (!dataBaris.length) continue;
        const payload = JSON.parse(dataBaris.join("\n")) as Record<string, unknown>;
        if (namaEvent === "tahap" && typeof payload.pesan === "string") {
          onTahap(payload.pesan);
        } else if (namaEvent === "hasil") {
          hasilAkhir = {
            ok: true,
            status: 200,
            pesanId: payload.pesanId as string | undefined,
            draf: payload.draf as DrafLog,
            kreditSaldo: typeof payload.kreditSaldo === "number" ? payload.kreditSaldo : undefined,
            pesanTersimpan: typeof payload.pesanTersimpan === "string" ? payload.pesanTersimpan : undefined,
            peringatanPrivasi: Array.isArray(payload.peringatanPrivasi)
              ? payload.peringatanPrivasi.filter((x): x is string => typeof x === "string")
              : undefined,
          };
        } else if (namaEvent === "galat") {
          hasilAkhir = {
            ok: false,
            status: Number(payload.status ?? 502),
            galat: String(payload.galat ?? "Gagal menyusun draf."),
            dibatalkan: Boolean(payload.dibatalkan),
            kreditHabis: Boolean(payload.kreditHabis),
          };
        }
      }
    }

    return hasilAkhir ?? { ok: false, status: 502, galat: "Koneksi penyusunan draf terputus." };
  }

  function batalkanCatat() {
    abortRef.current?.abort();
  }

  async function kirim(isi: string) {
    const bersih = isi.trim();
    const lampiranSaatIni = lampiran;
    if ((!bersih && lampiranSaatIni.length === 0) || sibuk) return;
    setGalat(null);
    setKreditHabis(null);
    setTahapProses("Menyiapkan permintaan…");
    setSibuk(true);
    setTeks("");
    setLampiran([]);
    const ringkas = formatRingkasLampiran(lampiranSaatIni.map((l) => l.file.name));
    const kontenTampil = [bersih, ringkas].filter(Boolean).join("\n");
    const sementara: PesanChat = { id: buatIdPesanSementara("u"), role: "user", content: kontenTampil, draf: null };
    setPesan((p) => [...p, sementara]);
    const controller = new AbortController();
    abortRef.current = controller;
    try {
      if (lampiranSaatIni.length === 0 && niatUbahLog(bersih)) {
        await kirimRevisi(bersih);
        return;
      }
      let res: Response;
      if (lampiranSaatIni.length > 0) {
        const form = new FormData();
        form.set("pesan", bersih);
        for (const item of lampiranSaatIni) form.append("files", item.file);
        res = await fetch("/api/catat?stream=1", {
          method: "POST",
          headers: { Accept: "text/event-stream" },
          body: form,
          signal: controller.signal,
        });
      } else {
        res = await fetch("/api/catat?stream=1", {
          method: "POST",
          headers: { "Content-Type": "application/json", Accept: "text/event-stream" },
          body: JSON.stringify({ pesan: bersih }),
          signal: controller.signal,
        });
      }

      const ct = (res.headers.get("content-type") ?? "").toLowerCase();
      let pesanIdHasil: string | undefined;
      let drafHasil: DrafLog;
      let kreditSaldoHasil: number | undefined;
      let pesanTersimpanHasil: string | undefined;
      let peringatanPrivasiHasil: string[] | undefined;

      if (ct.includes("text/event-stream")) {
        const streamed = await bacaStreamCatat(res, (p) => setTahapProses(p));
        if (!streamed.ok) {
          if (streamed.dibatalkan) {
            setPesan((p) => p.filter((m) => m.id !== sementara.id));
            setTeks(bersih);
            setLampiran(lampiranSaatIni);
            tampilToast("Penyusunan draf dibatalkan.");
            return;
          }
          if (streamed.status === 402 && streamed.kreditHabis) {
            setKreditHabis(streamed.galat ?? "Kredit tidak mencukupi.");
            setTeks(bersih);
            setLampiran(lampiranSaatIni);
            return;
          }
          throw new Error(streamed.galat ?? "Gagal menyusun draf.");
        }
        pesanIdHasil = streamed.pesanId;
        drafHasil = streamed.draf!;
        kreditSaldoHasil = streamed.kreditSaldo;
        pesanTersimpanHasil = streamed.pesanTersimpan;
        peringatanPrivasiHasil = streamed.peringatanPrivasi;
      } else {
        const json = await res.json();
        if (res.status === 402 && json.kreditHabis) {
          setKreditHabis(json.galat);
          setTeks(bersih);
          setLampiran(lampiranSaatIni);
          return;
        }
        if (!res.ok) throw new Error(json.galat ?? "Gagal menyusun draf.");
        pesanIdHasil = json.pesanId;
        drafHasil = json.draf;
        if (typeof json.kreditSaldo === "number") kreditSaldoHasil = json.kreditSaldo;
        if (typeof json.pesanTersimpan === "string") pesanTersimpanHasil = json.pesanTersimpan;
        if (Array.isArray(json.peringatanPrivasi)) {
          peringatanPrivasiHasil = json.peringatanPrivasi.filter((x: unknown): x is string => typeof x === "string");
        }
      }
      if (typeof kreditSaldoHasil === "number") {
        setKreditLokal({ untukProp: props.kredit, nilai: kreditSaldoHasil });
      }
      if (peringatanPrivasiHasil?.length) {
        tampilToast(peringatanPrivasiHasil[0], "peringatan");
      }

      if (lampiranSaatIni.length > 0 && props.driveTerhubung && simpanDrive) {
        try {
          const entriPertama = drafHasil.entri?.find((x) => !x.isHoliday && x.rhkCode);
          const tahunEntri = entriPertama ? tahunDari(entriPertama.tanggal) : tahunDari(props.hariIni);
          const rhkCocok = entriPertama?.rhkCode
            ? (props.rhkPerTahun[tahunEntri] ?? []).find((r) => r.code === entriPertama.rhkCode)
            : undefined;
          const formDrive = new FormData();
          for (const item of lampiranSaatIni) formDrive.append("files", item.file);
          if (rhkCocok?.id) formDrive.set("rhkId", rhkCocok.id);
          formDrive.set("tahun", String(tahunEntri));

          const resDrive = await fetch("/api/integrasi/drive/unggah", { method: "POST", body: formDrive });
          const jsonDrive = await resDrive.json().catch(() => ({}));
          if (!resDrive.ok) {
            tampilToast(jsonDrive.galat ?? "Draf siap, tetapi unggah ke Google Drive gagal.", "peringatan");
          } else if (Array.isArray(jsonDrive.berkas) && jsonDrive.berkas.length > 0) {
            const tautanDrive = (jsonDrive.berkas as { url: string }[]).map((b) => b.url).filter(Boolean);
            if (tautanDrive.length > 0 && drafHasil.entri?.length) {
              drafHasil = {
                ...drafHasil,
                entri: drafHasil.entri.map((e) =>
                  e.isHoliday
                    ? e
                    : { ...e, dokumenPendukung: [...new Set([...e.dokumenPendukung, ...tautanDrive])] },
                ),
              };
            }
            tampilToast(`${tautanDrive.length} lampiran diunggah ke Google Drive.`);
          }
        } catch {
          tampilToast("Draf siap, tetapi unggah ke Google Drive gagal.", "peringatan");
        }
      }

      lampiranSaatIni.forEach((l) => {
        if (l.pratinjauUrl) URL.revokeObjectURL(l.pratinjauUrl);
      });
      setPesan((p) => {
        const diperbarui =
          pesanTersimpanHasil && pesanTersimpanHasil !== kontenTampil
            ? p.map((m) => (m.id === sementara.id ? { ...m, content: pesanTersimpanHasil } : m))
            : p;
        return [
          ...diperbarui,
          { id: pesanIdHasil ?? `a-${Date.now()}`, role: "assistant", content: drafHasil.balasan, draf: drafHasil },
        ];
      });
    } catch (err) {
      if (controller.signal.aborted || (err instanceof DOMException && err.name === "AbortError")) {
        setPesan((p) => p.filter((m) => m.id !== sementara.id));
        setTeks(bersih);
        setLampiran(lampiranSaatIni);
        tampilToast("Penyusunan draf dibatalkan.");
        return;
      }
      setGalat(err instanceof Error ? err.message : "Gagal menyusun draf.");
      setTeks(bersih);
      setLampiran(lampiranSaatIni);
    } finally {
      abortRef.current = null;
      setTahapProses(null);
      setSibuk(false);
      router.refresh();
    }
  }

  // Router: "ubah log …" → usulan perbaikan log tersimpan 30 hari terakhir.
  async function kirimRevisi(isi: string) {
    const akhir = props.hariIni;
    const res = await fetch("/api/log/revisi", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ pesan: isi, riwayat: [], mulai: mundurHari(akhir, HARI_REVISI_CATAT), akhir }),
    });
    const json = await res.json().catch(() => ({}));
    if (res.status === 402 && json.kreditHabis) {
      setKreditHabis(json.galat);
      setTeks(isi);
      return;
    }
    if (!res.ok) throw new Error(json.galat ?? "Gagal menyusun usulan perbaikan.");
    setPesan((p) => [
      ...p,
      {
        id: `r-${Date.now()}`,
        role: "assistant",
        content: json.balasan,
        draf: null,
        revisi: { usulan: json.usulan ?? [], pertanyaan: json.pertanyaan ?? [], ditolak: json.ditolak ?? [], usulanIngatan: json.usulanIngatan },
      },
    ]);
  }

  // Klik pilihan jawaban: tambahkan "2. berita acara sidang" ke kotak pesan.
  function jawab(nomor: number, pilihan: string) {
    setTeks((t) => {
      const baris = t.split("\n").filter((b) => b.trim() && !b.startsWith(`${nomor}. `));
      return [...baris, `${nomor}. ${pilihan}`].sort((x, y) => parseInt(x) - parseInt(y)).join("\n");
    });
  }

  function tandaiTersimpan(pesanId: string, indeks: number, logId: string) {
    setPesan((p) =>
      p.map((m) =>
        m.id === pesanId && m.draf
          ? { ...m, draf: { ...m.draf, tersimpan: { ...(m.draf.tersimpan ?? {}), [indeks]: logId } } }
          : m,
      ),
    );
    tampilToast("Log kegiatan disimpan.");
  }

  function tandaiDibuang(pesanId: string, indeks: number) {
    setDibuangSesi((prev) => ({ ...prev, [`${pesanId}:${indeks}`]: true }));
  }

  async function bersihkanObrolan() {
    setSedangBersihkan(true);
    setGalat(null);
    try {
      const res = await fetch("/api/catat", { method: "DELETE" });
      const json = (await res.json().catch(() => ({}))) as { galat?: string };
      if (!res.ok) throw new Error(json.galat ?? "Gagal membersihkan riwayat obrolan.");
      setPesanAwalIds(new Set());
      setPesan([]);
      setDibuangSesi({});
      setKreditHabis(null);
      setKonfirmasiBersihkan(false);
      tampilToast("Riwayat obrolan dibersihkan.");
      router.refresh();
    } catch (e) {
      setGalat(e instanceof Error ? e.message : "Gagal membersihkan riwayat obrolan.");
      setKonfirmasiBersihkan(false);
    } finally {
      setSedangBersihkan(false);
    }
  }

  return (
    <section className="flex min-h-[calc(100dvh-8rem)] w-full min-w-0 flex-col">
      <PageHeader
        icon="✨"
        title="Catat Kegiatan"
        description={
          <>
            Ceritakan kegiatan harian Anda seperti mengetik pesan biasa. AI akan membantu menyusun entri log yang sesuai dengan RHK.
            {kreditTampil != null && (
              <span className="mt-1 block text-xs font-medium text-slate-600">
                Saldo {kreditTampil.toLocaleString("id-ID")} kredit · satu catatan biasanya 1–3 kredit
              </span>
            )}
          </>
        }
        actions={(() => {
          const sapaan = "Halo CS Jejak Kinerja, saya butuh bantuan:";
          const linkTg = tautanTelegram(props.telegramAdmin, sapaan);
          const linkWa = tautanWa(props.waAdmin, sapaan);
          const adaPesan = pesan.length > 0;
          if (!adaPesan && !linkTg && !linkWa) return undefined;
          return (
            <div className="flex flex-wrap items-center gap-2">
              {adaPesan && (
                <button
                  type="button"
                  disabled={sibuk || sedangBersihkan}
                  onClick={() => setKonfirmasiBersihkan(true)}
                  className="inline-flex h-8 items-center gap-1.5 rounded-md border border-slate-200 bg-white px-3 text-[13px] font-medium text-slate-700 transition-colors hover:bg-slate-50 disabled:opacity-50"
                >
                  <Trash2 className="size-3.5 text-slate-500" aria-hidden="true" />
                  <span>Bersihkan obrolan</span>
                </button>
              )}
              {linkTg && (
                <a
                  href={linkTg}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex h-8 items-center rounded-md border border-slate-200 bg-white px-3 text-[13px] text-slate-700 hover:bg-slate-50 transition-colors"
                >
                  CS Telegram
                </a>
              )}
              {linkWa && (
                <a
                  href={linkWa}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex h-8 items-center rounded-md border border-slate-200 bg-white px-3 text-[13px] text-slate-700 hover:bg-slate-50 transition-colors"
                >
                  CS WhatsApp
                </a>
              )}
            </div>
          );
        })()}
      />

      {!props.rhkPerTahun[tahunDari(props.hariIni)]?.length && (
        <Callout icon="🗂️" tone="blue">
          <p className="text-[13px] text-slate-700">
            Rencana SKP {tahunDari(props.hariIni)} belum dimasukkan. Kegiatan {tahunDari(props.hariIni)} tetap bisa dicatat
            dan disimpan sebagai <strong>menunggu RHK</strong>; pilih RHK-nya setelah Rencana SKP{" "}
            {tahunDari(props.hariIni)} dimasukkan.
          </p>
        </Callout>
      )}

      <div className="min-w-0 flex-1 space-y-4 py-4">
        {pesan.length === 0 && (
          <div className="space-y-3 rounded-lg border border-slate-200 bg-slate-50/50 p-5">
            <p className="text-[13px] text-slate-700">
              Ceritakan kegiatan Anda seperti mengetik pesan biasa. Sebutkan buktinya bila ada
              (nota dinas, presensi, notula, sertifikat). Contoh, klik untuk mencoba:
            </p>
            <div className="flex flex-col gap-2">
              {daftarContoh.map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setTeks(c)}
                  className="rounded-md border border-slate-200 bg-white px-3 py-2 text-left text-[13px] text-slate-700 hover:bg-slate-50 hover:border-slate-300 transition-colors"
                >
                  {c}
                </button>
              ))}
            </div>
          </div>
        )}

        {pesan.map((m, i) => {
          const pesanBaru = !pesanAwalIds.has(m.id);
          return m.role === "user" ? (
            <div key={m.id} className={`flex justify-end ${pesanBaru ? "jk-fade-up" : ""}`}>
              <p className="max-w-[85%] whitespace-pre-wrap rounded-2xl rounded-br-xs bg-blue-600 px-4 py-2.5 text-white text-[14px]">
                {m.content}
              </p>
            </div>
          ) : (
            <div key={m.id} className={pesanBaru ? "jk-fade-up" : undefined}>
              <BalasanAsisten
                pesan={m}
                namaAsisten={props.namaAsisten ?? "Jejak"}
                rhkPerTahun={props.rhkPerTahun}
                onTersimpan={tandaiTersimpan}
                onBuang={tandaiDibuang}
                onJawab={i === pesan.length - 1 && !sibuk ? jawab : undefined}
              />
            </div>
          );
        })}

        {sibuk && (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-blue-100 bg-blue-50/50 px-3 py-2">
            <IndikatorAi teks={tahapProses ?? `${props.namaAsisten ?? "Jejak"} sedang menyusun draf log…`} />
            <button
              type="button"
              onClick={batalkanCatat}
              className="inline-flex h-7 items-center rounded border border-slate-300 bg-white px-2.5 text-[12px] font-medium text-slate-700 hover:bg-slate-50"
            >
              Batalkan
            </button>
          </div>
        )}
        <div ref={akhir} />
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          kirim(teks);
        }}
        onDragOver={(e) => {
          if (e.dataTransfer?.types.includes("Files")) {
            e.preventDefault();
            setSeretAktif(true);
          }
        }}
        onDragLeave={() => setSeretAktif(false)}
        onDrop={(e) => {
          e.preventDefault();
          setSeretAktif(false);
          if (e.dataTransfer?.files?.length) tambahLampiran(e.dataTransfer.files);
        }}
        className={`sticky bottom-0 space-y-2 border-t border-slate-200/80 bg-white/95 py-3 backdrop-blur ${
          seretAktif ? "ring-2 ring-blue-500/40 rounded-lg px-2" : ""
        }`}
      >
        <div
          role="separator"
          aria-orientation="horizontal"
          aria-label="Ubah tinggi kolom chat"
          aria-valuemin={TINGGI_INPUT_MIN}
          aria-valuemax={tinggiMaksAria}
          aria-valuenow={Math.round(tinggiInput ?? TINGGI_INPUT_DEFAULT)}
          tabIndex={0}
          title="Seret ke atas atau bawah untuk mengubah tinggi kolom chat (klik ganda untuk reset)"
          onPointerDown={mulaiSeretTinggi}
          onPointerMove={gerakSeretTinggi}
          onPointerUp={selesaiSeretTinggi}
          onPointerCancel={selesaiSeretTinggi}
          onDoubleClick={() => simpanTinggi(null)}
          onKeyDown={ketikSeretTinggi}
          className="group -mt-2 flex h-3 w-full cursor-ns-resize touch-none select-none items-center justify-center focus:outline-none"
        >
          <span className="h-1 w-10 rounded-full bg-slate-300 transition-colors group-hover:bg-blue-500 group-focus-visible:bg-blue-500" />
        </div>
        {kreditHabis && <KreditHabis pesan={kreditHabis} waAdmin={props.waAdmin} telegramAdmin={props.telegramAdmin ?? null} />}
        {galat && (
          <p role="alert" className="rounded-md bg-red-50 px-3 py-2 text-[13px] text-red-900 border border-red-200">
            {galat}
          </p>
        )}
        {lampiran.length > 0 && (
          <div className="flex flex-wrap gap-2">
            {lampiran.map((item, idx) => (
              <div
                key={`${item.file.name}-${idx}`}
                className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-[12px] text-slate-700"
              >
                {item.pratinjauUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={item.pratinjauUrl} alt="" className="size-8 rounded object-cover" />
                ) : (
                  <FileText className="size-4 text-blue-600 shrink-0" aria-hidden="true" />
                )}
                <div className="min-w-0 max-w-[180px]">
                  <p className="truncate font-medium text-slate-800">{item.file.name}</p>
                  <p className="text-[11px] text-slate-500">{Math.max(1, Math.round(item.file.size / 1024))} KB</p>
                </div>
                <button
                  type="button"
                  onClick={() => hapusLampiran(idx)}
                  aria-label={`Hapus lampiran ${item.file.name}`}
                  className="rounded p-0.5 text-slate-400 hover:bg-slate-200 hover:text-slate-700"
                >
                  <X className="size-3.5" />
                </button>
              </div>
            ))}
          </div>
        )}
        {lampiran.length > 0 && props.driveTerhubung && (
          <label className="flex items-center gap-2 text-[12px] text-slate-600 select-none">
            <input
              type="checkbox"
              checked={simpanDrive}
              onChange={(e) => setSimpanDrive(e.target.checked)}
              className="size-3.5 rounded border-slate-300 text-blue-600 focus:ring-blue-500/30"
            />
            <span>Simpan juga lampiran ke Google Drive (otomatis menjadi tautan bukti dukung)</span>
          </label>
        )}
        {(temuanTeks.total > 0 || peringatanLampiran.length > 0) && (
          <div
            role="status"
            aria-label="Peringatan perlindungan data pribadi"
            className={`flex items-start gap-2 rounded-md border px-3 py-2 text-[12px] leading-relaxed ${
              adaRisikoTinggiPrivasi
                ? "border-red-200 bg-red-50/80 text-red-950"
                : "border-amber-200 bg-amber-50/80 text-amber-950"
            }`}
          >
            {adaRisikoTinggiPrivasi ? (
              <ShieldAlert className="mt-0.5 size-4 shrink-0 text-red-700" aria-hidden="true" />
            ) : (
              <ShieldCheck className="mt-0.5 size-4 shrink-0 text-amber-700" aria-hidden="true" />
            )}
            <div className="space-y-1">
              {temuanTeks.total > 0 && (
                <p>
                  {temuanTeks.adaKredensial
                    ? `Terdeteksi kredensial sensitif (${formatRingkasRedaksi(temuanTeks)}). Nilai ini otomatis disamarkan sebelum dikirim ke AI dan tidak disimpan utuh di riwayat chat. Sebaiknya hapus sebelum mengirim.`
                    : `Terdeteksi data pribadi (${formatRingkasRedaksi(temuanTeks)}). Otomatis disamarkan sebelum dikirim ke penyedia AI (UU 27/2022 PDP).`}
                </p>
              )}
              {peringatanLampiran.map((item) => (
                <p key={item.pesan}>{item.pesan}</p>
              ))}
            </div>
          </div>
        )}
        <input
          ref={inputFileRef}
          type="file"
          multiple
          accept="application/pdf,image/jpeg,image/png,image/webp"
          aria-label="Unggah dokumen PDF atau gambar"
          className="hidden"
          onChange={(e) => {
            if (e.target.files?.length) tambahLampiran(e.target.files);
            e.target.value = "";
          }}
        />
        <div className="flex min-w-0 items-end gap-2">
          <button
            type="button"
            disabled={sibuk}
            onClick={() => inputFileRef.current?.click()}
            aria-label="Lampirkan dokumen PDF atau gambar"
            title="Lampirkan PDF atau foto bukti/surat tugas (maks. 3 berkas, 4 MB/berkas)"
            className="flex size-10 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 transition-colors disabled:opacity-50"
          >
            <Paperclip className="size-4" />
          </button>
          <button
            type="button"
            disabled={sibuk || mentranskrip}
            onClick={() => void toggleRekamSuara()}
            aria-label={merekamSuara ? "Hentikan rekaman suara" : "Rekam suara untuk cerita kegiatan"}
            aria-pressed={merekamSuara}
            title={
              merekamSuara
                ? "Klik untuk menghentikan rekaman suara"
                : "Dikte atau rekam suara menjadi teks cerita"
            }
            className={`flex size-10 shrink-0 items-center justify-center rounded-lg border transition-colors disabled:opacity-50 ${
              merekamSuara
                ? "border-red-300 bg-red-50 text-red-700 hover:bg-red-100"
                : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
            }`}
          >
            {mentranskrip ? (
              <Loader2 className="size-4 motion-safe:animate-spin" aria-hidden="true" />
            ) : merekamSuara ? (
              <Square className="size-3.5 fill-current" aria-hidden="true" />
            ) : (
              <Mic className="size-4" aria-hidden="true" />
            )}
          </button>
          <textarea
            ref={textareaRef}
            value={teks}
            onChange={(e) => setTeks(e.target.value)}
            onPointerUp={(e) => {
              const styleHeight = parseFloat(e.currentTarget.style.height);
              if (Number.isFinite(styleHeight) && styleHeight > 0 && styleHeight !== tinggiInput) {
                simpanTinggi(styleHeight);
              }
            }}
            onPaste={(e) => {
              const files = Array.from(e.clipboardData?.files ?? []);
              if (files.length > 0) {
                e.preventDefault();
                tambahLampiran(files);
              }
            }}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                kirim(teks);
              }
            }}
            rows={2}
            style={tinggiInput != null ? { height: `${tinggiInput}px` } : undefined}
            placeholder="Ceritakan kegiatan Anda atau lampirkan surat tugas/foto…"
            aria-label="Cerita kegiatan"
            className="min-h-[48px] max-h-[60vh] min-w-0 flex-1 resize-y overflow-y-auto rounded-lg border border-slate-200 bg-white px-3.5 py-2.5 text-[14px] outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20"
          />
          <button
            type="submit"
            disabled={sibuk || (!teks.trim() && lampiran.length === 0)}
            className="inline-flex h-10 shrink-0 items-center gap-1.5 rounded-lg bg-blue-600 px-4 font-medium text-[14px] text-white hover:bg-blue-700 transition-colors disabled:opacity-50"
          >
            {sibuk && <Loader2 className="size-4 motion-safe:animate-spin" aria-hidden="true" />}
            <span>Kirim</span>
          </button>
        </div>
      </form>

      <DialogKonfirmasi
        open={konfirmasiBersihkan}
        onOpenChange={setKonfirmasiBersihkan}
        judul="Bersihkan riwayat obrolan?"
        pesan="Semua percakapan di halaman Catat Kegiatan akan dihapus. Log harian yang sudah Anda setujui dan simpan tetap aman tersimpan."
        labelKonfirmasi="Bersihkan"
        varianKonfirmasi="red"
        sibuk={sedangBersihkan}
        onKonfirmasi={bersihkanObrolan}
      />
    </section>
  );
}

function BalasanAsisten(props: {
  pesan: PesanChat;
  namaAsisten: string;
  rhkPerTahun: RhkPerTahun;
  onTersimpan: (pesanId: string, indeks: number, logId: string) => void;
  onBuang: (pesanId: string, indeks: number) => void;
  onJawab?: (nomor: number, pilihan: string) => void;
}) {
  const { pesan } = props;
  // Pesan lama bisa berisi seluruh draf di teks balasan; tampilkan versi rapi.
  const d = pesan.draf ? rapikanDrafLog(pesan.draf) : null;
  const balasan = d ? d.balasan : pesan.content;
  return (
    <div className="w-full min-w-0 max-w-full space-y-3">
      <div className="rounded-lg border border-slate-200 bg-white p-4 text-[14px] text-slate-800 shadow-xs">
        <p className="mb-1 text-[12px] font-semibold text-slate-500">{props.namaAsisten}</p>
        <p className="whitespace-pre-wrap">{balasan}</p>
      </div>
      {d?.entri.map((e, i) => (
        <KartuEntri
          key={i}
          entri={e}
          rhkPerTahun={props.rhkPerTahun}
          tersimpan={d.tersimpan?.[i] ?? null}
          pesanId={pesan.id}
          indeks={i}
          onTersimpan={(logId) => props.onTersimpan(pesan.id, i, logId)}
          onBuang={() => props.onBuang(pesan.id, i)}
        />
      ))}
      {d && d.duplikat.length > 0 && (
        <Callout icon="ℹ️" tone="gray">
          <p className="font-medium">Sudah tercatat sebelumnya</p>
          <ul className="mt-1 list-disc pl-5">
            {d.duplikat.map((x) => (
              <li key={x.logId}>{x.keterangan}</li>
            ))}
          </ul>
        </Callout>
      )}
      {d && d.diLuarRhk.length > 0 && (
        <Callout icon="⚠️" tone="yellow">
          <p className="font-medium">Belum ada di Rencana SKP</p>
          <ul className="mt-1 list-disc pl-5">
            {d.diLuarRhk.map((x, i) => (
              <li key={i}>
                {x.kegiatan}
                {x.pemberiTugas ? ` (penugasan dari ${x.pemberiTugas})` : ""}
              </li>
            ))}
          </ul>
          <p className="mt-2 text-[12px]">
            Kegiatan ini perlu diajukan ke atasan sebagai penugasan baru (pengembangan SKP) sebelum bisa dicatat.
          </p>
        </Callout>
      )}
      {d && d.pertanyaan.length > 0 && (
        <Callout icon="❓" tone="blue">
          <p className="font-medium">Mohon dijawab supaya draf lengkap</p>
          <ol className="mt-1 list-decimal space-y-2.5 pl-5">
            {d.pertanyaan.map((p, i) => (
              <li key={i}>
                {p.teks}
                {p.pilihan.length > 0 && (
                  <div className="mt-1 flex flex-wrap gap-1.5">
                    {p.pilihan.map((x) =>
                      props.onJawab ? (
                        <button
                          key={x}
                          type="button"
                          onClick={() => props.onJawab!(i + 1, x)}
                          className="rounded-full border border-blue-200 bg-white px-2.5 py-0.5 text-[12px] text-blue-800 hover:border-blue-400 hover:bg-blue-50 transition-colors"
                        >
                          {x}
                        </button>
                      ) : (
                        <span key={x} className="rounded-full border border-blue-100 px-2.5 py-0.5 text-[12px] text-blue-700/80">
                          {x}
                        </span>
                      ),
                    )}
                  </div>
                )}
              </li>
            ))}
          </ol>
          <p className="mt-2 text-[12px]">
            {props.onJawab
              ? "Klik pilihan untuk mengisi kotak pesan, lengkapi bila perlu, lalu Kirim."
              : "Pertanyaan ini dari pesan sebelumnya."}
          </p>
        </Callout>
      )}
      {d && props.onJawab && <UsulanIngatan usulan={d.usulanIngatan} />}
      {pesan.revisi && (
        <div className="space-y-2">
          <p className="text-[12px] text-slate-500">
            Usulan perbaikan log {HARI_REVISI_CATAT} hari terakhir. Tidak ada yang berubah sebelum Anda menekan Terapkan.
          </p>
          {pesan.revisi.usulan.length > 0 && <DaftarUsulan usulan={pesan.revisi.usulan} />}
          {pesan.revisi.pertanyaan.length > 0 && (
            <Callout icon="❓" tone="blue">
              <ol className="list-decimal space-y-1 pl-5">
                {pesan.revisi.pertanyaan.map((q, i) => (
                  <li key={i}>{q}</li>
                ))}
              </ol>
            </Callout>
          )}
          {pesan.revisi.ditolak.length > 0 && (
            <p className="text-[12px] text-amber-800">Tidak bisa diusulkan: {pesan.revisi.ditolak.join(" ")}</p>
          )}
          {props.onJawab && <UsulanIngatan usulan={pesan.revisi.usulanIngatan} />}
        </div>
      )}
    </div>
  );
}

function KartuEntri(props: {
  entri: EntriLog;
  rhkPerTahun: RhkPerTahun;
  tersimpan: string | null;
  pesanId: string;
  indeks: number;
  onTersimpan: (logId: string) => void;
  onBuang: () => void;
}) {
  const e = props.entri;
  // RHK dipilih dari Rencana SKP tahun tanggal entri; tahun tanpa Rencana SKP → menunggu RHK.
  const [tanggal, setTanggal] = useState(e.tanggal);
  const daftarRhk = props.rhkPerTahun[tahunDari(tanggal)] ?? [];
  const menunggu = !e.isHoliday && daftarRhk.length === 0;
  const [rhkId, setRhkId] = useState(daftarRhk.find((r) => r.code === e.rhkCode)?.id ?? "");
  // Tanggal pindah tahun: RHK lama tidak berlaku lagi.
  const rhkSah = daftarRhk.some((r) => r.id === rhkId) ? rhkId : "";
  const [nama, setNama] = useState(e.namaAktivitas);
  const [deskripsi, setDeskripsi] = useState(e.deskripsi);
  const [kuantitas, setKuantitas] = useState(e.kuantitas?.toString() ?? "");
  const [satuan, setSatuan] = useState(e.satuan ?? "");
  const [bukti, setBukti] = useState(e.dokumenPendukung.join("; "));
  const [dibuang, setDibuang] = useState(false);
  const [sibuk, setSibuk] = useState(false);
  const [galat, setGalat] = useState<string | null>(null);

  if (dibuang) return null;

  if (props.tersimpan) {
    return (
      <div className="rounded-lg border border-emerald-200 bg-emerald-50/50 p-3 text-[13px] text-emerald-800 flex items-center gap-2">
        <Check className="h-4 w-4 text-emerald-600" />
        <span>Tersimpan: <strong>{nama}</strong></span>
      </div>
    );
  }

  async function setujui() {
    setGalat(null);
    setSibuk(true);
    try {
      const res = await fetch("/api/log", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          tanggal,
          rhkId: e.isHoliday || menunggu ? null : rhkSah || null,
          namaAktivitas: nama,
          deskripsi,
          kuantitas: kuantitas === "" ? null : Number(kuantitas),
          satuan: satuan || null,
          dokumenPendukung: bukti
            .split(";")
            .map((s) => s.trim())
            .filter(Boolean),
          isHoliday: e.isHoliday,
          pesanId: props.pesanId.startsWith("a-") ? undefined : props.pesanId,
          indeks: props.indeks,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.galat ?? "Gagal menyimpan.");
      catat("log_dibuat", {
        hari_libur: e.isHoliday,
        punya_rhk: !e.isHoliday && Boolean(rhkSah),
        dengan_bukti: bukti.trim().length > 0,
      });
      props.onTersimpan(json.id);
    } catch (err) {
      setGalat(err instanceof Error ? err.message : "Gagal menyimpan.");
    } finally {
      setSibuk(false);
    }
  }

  return (
    <div className="min-w-0 space-y-3 rounded-lg border border-slate-200 bg-white p-4 shadow-xs">
      <div className="grid gap-3 sm:grid-cols-[10rem_1fr]">
        <div className="min-w-0">
          <label className="mb-1 block text-[12px] font-medium text-slate-600">Tanggal ({e.hari})</label>
          <input type="date" value={tanggal} onChange={(x) => setTanggal(x.target.value)} className={inputClass} />
        </div>
        {e.isHoliday ? (
          <div className="flex min-w-0 items-end pb-2">
            <Tag color="yellow">Hari Libur</Tag>
          </div>
        ) : menunggu ? (
          <div className="flex min-w-0 flex-col justify-end gap-1 pb-1">
            <span className="text-[12px] font-medium text-slate-600">RHK</span>
            <span className="text-[13px] text-slate-600">
              <Tag color="blue">Menunggu RHK {tahunDari(tanggal)}</Tag>{" "}
              <span className="text-[12px] text-slate-500">Rencana SKP {tahunDari(tanggal)} belum ada; RHK dipilih nanti.</span>
            </span>
          </div>
        ) : (
          <div className="min-w-0">
            <label className="mb-1 block text-[12px] font-medium text-slate-600">RHK</label>
            <select value={rhkSah} onChange={(x) => setRhkId(x.target.value)} className={`${selectClass} w-full min-w-0`}>
              <option value="">— pilih RHK —</option>
              {daftarRhk.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.code} · {r.shortTitle}
                </option>
              ))}
            </select>
          </div>
        )}
      </div>
      <div className="min-w-0">
        <label className="mb-1 block text-[12px] font-medium text-slate-600">Aktivitas</label>
        <input value={nama} onChange={(x) => setNama(x.target.value)} className={inputClass} />
      </div>
      <div className="min-w-0">
        <label className="mb-1 block text-[12px] font-medium text-slate-600">Deskripsi (hasil dan bukti)</label>
        <textarea value={deskripsi} onChange={(x) => setDeskripsi(x.target.value)} rows={3} className={`${inputClass} h-auto min-h-[76px] py-2`} />
      </div>
      {!e.isHoliday && (
        <div className="grid gap-3 sm:grid-cols-[8rem_10rem_1fr]">
          <div className="min-w-0">
            <label className="mb-1 block text-[12px] font-medium text-slate-600">Kuantitas</label>
            <input
              inputMode="decimal"
              value={kuantitas}
              onChange={(x) => setKuantitas(x.target.value.replace(/[^\d.,]/g, "").replace(",", "."))}
              className={inputClass}
            />
          </div>
          <div className="min-w-0">
            <label className="mb-1 block text-[12px] font-medium text-slate-600">Satuan</label>
            <input value={satuan} onChange={(x) => setSatuan(x.target.value)} className={inputClass} />
          </div>
          <div className="min-w-0">
            <label className="mb-1 block text-[12px] font-medium text-slate-600">Bukti (pisahkan dengan ;)</label>
            <input value={bukti} onChange={(x) => setBukti(x.target.value)} className={inputClass} />
          </div>
        </div>
      )}
      {(e.peringatan.length > 0 || e.pilihanRhkLain.length > 0) && (
        <div className="rounded-md bg-amber-50 p-2.5 text-[12px] text-amber-900 border border-amber-200/60">
          {e.pilihanRhkLain.length > 0 && <p>⚠ RHK lain yang juga cocok: {e.pilihanRhkLain.join(", ")}</p>}
          {e.peringatan.map((p, i) => (
            <p key={i}>⚠ {p}</p>
          ))}
        </div>
      )}
      {e.alasanRhk && <p className="text-[11px] text-slate-500 italic">{e.alasanRhk}</p>}
      <div className="flex flex-wrap items-center gap-2 pt-1">
        <button
          type="button"
          onClick={setujui}
          disabled={sibuk || (!e.isHoliday && !menunggu && !rhkSah) || deskripsi.trim().length < 10}
          className="rounded-md bg-slate-900 px-3.5 py-1.5 text-[13px] font-medium text-white hover:bg-slate-800 transition-colors disabled:opacity-50"
        >
          {sibuk ? "Menyimpan…" : "Setujui"}
        </button>
        <button
          type="button"
          onClick={() => {
            setDibuang(true);
            props.onBuang();
          }}
          className="rounded-md border border-slate-200 px-3 py-1.5 text-[13px] text-slate-600 hover:bg-slate-50 transition-colors"
        >
          Buang
        </button>
        {galat && <span className="text-[12px] text-red-700">{galat}</span>}
      </div>
    </div>
  );
}
