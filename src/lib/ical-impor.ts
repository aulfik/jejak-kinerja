export interface AcaraKalenderIcs {
  uid: string;
  tanggal: string;
  jamMulai: string | null;
  jamSelesai: string | null;
  judul: string;
  deskripsi: string | null;
  lokasi: string | null;
  sudahLewat: boolean;
}

function unescapeIcal(teks: string): string {
  return teks
    .replace(/\\([nN,;\\])/g, (_m, ch: string) => {
      if (ch === "n" || ch === "N") return " ";
      return ch;
    })
    .replace(/\s+/g, " ")
    .trim();
}

function tanggalWibDariUtcMs(ms: number): { tanggal: string; jam: string } | null {
  if (!Number.isFinite(ms)) return null;
  const wib = new Date(ms + 7 * 3600_000);
  if (Number.isNaN(wib.getTime())) return null;
  const iso = wib.toISOString();
  return { tanggal: iso.slice(0, 10), jam: iso.slice(11, 16) };
}

function offsetMenitZona(zona: string, refDate: Date): number | null {
  try {
    const bagian = new Intl.DateTimeFormat("en-US", {
      timeZone: zona,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hourCycle: "h23",
    }).formatToParts(refDate);
    const ambil = (tipe: string) => Number(bagian.find((p) => p.type === tipe)?.value ?? NaN);
    const th = ambil("year");
    const bl = ambil("month");
    const hr = ambil("day");
    const j = ambil("hour") % 24;
    const mn = ambil("minute");
    const dt = ambil("second");
    if (![th, bl, hr, j, mn, dt].every(Number.isFinite)) return null;
    const asUtc = Date.UTC(th, bl - 1, hr, j, mn, dt);
    return Math.round((asUtc - refDate.getTime()) / 60_000);
  } catch {
    return null;
  }
}

function validasiTanggalKalender(th: number, bl: number, hr: number): boolean {
  if (th < 1970 || th > 2100 || bl < 1 || bl > 12 || hr < 1 || hr > 31) return false;
  const cek = new Date(Date.UTC(th, bl - 1, hr));
  return cek.getUTCFullYear() === th && cek.getUTCMonth() === bl - 1 && cek.getUTCDate() === hr;
}

function uraiWaktuIcal(nilaiRaw: string, tzid: string | null): { tanggal: string; jam: string | null } | null {
  const nilai = nilaiRaw.trim();
  const mDate = /^(\d{4})(\d{2})(\d{2})$/.exec(nilai);
  if (mDate) {
    const th = Number(mDate[1]);
    const bl = Number(mDate[2]);
    const hr = Number(mDate[3]);
    if (!validasiTanggalKalender(th, bl, hr)) return null;
    return {
      tanggal: `${mDate[1]}-${mDate[2]}-${mDate[3]}`,
      jam: null,
    };
  }

  const mDateTime = /^(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})(\d{2})(Z)?$/i.exec(nilai);
  if (!mDateTime) return null;

  const th = Number(mDateTime[1]);
  const bl = Number(mDateTime[2]);
  const hr = Number(mDateTime[3]);
  const j = Number(mDateTime[4]);
  const mn = Number(mDateTime[5]);
  const dt = Number(mDateTime[6]);
  if (!validasiTanggalKalender(th, bl, hr) || j > 23 || mn > 59 || dt > 59) return null;

  const tzNorm = (tzid ?? "").replace(/^"+|"+$/g, "").trim();
  const adalahUtc = Boolean(mDateTime[7]) || /^utc$|^etc\/utc$/i.test(tzNorm);
  const utcNaive = Date.UTC(th, bl - 1, hr, j, mn, dt);

  if (adalahUtc) {
    return tanggalWibDariUtcMs(utcNaive);
  }

  if (tzNorm && tzNorm.toLowerCase() !== "asia/jakarta") {
    const offsetMenit = offsetMenitZona(tzNorm, new Date(utcNaive));
    if (offsetMenit !== null) {
      return tanggalWibDariUtcMs(utcNaive - offsetMenit * 60_000);
    }
  }

  return {
    tanggal: `${mDateTime[1]}-${mDateTime[2]}-${mDateTime[3]}`,
    jam: `${mDateTime[4]}:${mDateTime[5]}`,
  };
}

export function uraiIcal(
  teks: string,
  hariIni: string,
  opsi: { maksAcara?: number } = {},
): AcaraKalenderIcs[] {
  const maksAcara = opsi.maksAcara ?? 200;
  // Unfold baris lanjutan sesuai RFC 5545.
  const dibuka = teks.replace(/\r\n[ \t]/g, "").replace(/\n[ \t]/g, "");
  const baris = dibuka.split(/\r?\n/);

  const hasil: AcaraKalenderIcs[] = [];
  let sedangEvent = false;
  let kedalamanAlarm = 0;
  let uid = "";
  let judul = "";
  let deskripsi = "";
  let lokasi = "";
  let mulaiRaw = "";
  let mulaiTzid: string | null = null;
  let selesaiRaw = "";
  let selesaiTzid: string | null = null;

  const reset = () => {
    uid = "";
    judul = "";
    deskripsi = "";
    lokasi = "";
    mulaiRaw = "";
    mulaiTzid = null;
    selesaiRaw = "";
    selesaiTzid = null;
    kedalamanAlarm = 0;
  };

  for (const b of baris) {
    const trimmed = b.trim();
    if (trimmed === "BEGIN:VEVENT") {
      sedangEvent = true;
      reset();
      continue;
    }
    if (trimmed === "END:VEVENT") {
      if (sedangEvent && judul && mulaiRaw) {
        const awal = uraiWaktuIcal(mulaiRaw, mulaiTzid);
        if (awal) {
          const akhir = selesaiRaw ? uraiWaktuIcal(selesaiRaw, selesaiTzid) : null;
          const judulBersih = unescapeIcal(judul);
          if (judulBersih) {
            hasil.push({
              uid: uid.trim() || `${awal.tanggal}-${hasil.length}`,
              tanggal: awal.tanggal,
              jamMulai: awal.jam,
              jamSelesai: akhir?.jam ?? null,
              judul: judulBersih.slice(0, 200),
              deskripsi: deskripsi ? unescapeIcal(deskripsi).slice(0, 300) : null,
              lokasi: lokasi ? unescapeIcal(lokasi).slice(0, 120) : null,
              sudahLewat: awal.tanggal <= hariIni,
            });
          }
        }
      }
      sedangEvent = false;
      kedalamanAlarm = 0;
      continue;
    }

    if (!sedangEvent) continue;
    if (trimmed === "BEGIN:VALARM") {
      kedalamanAlarm += 1;
      continue;
    }
    if (trimmed === "END:VALARM") {
      kedalamanAlarm = Math.max(0, kedalamanAlarm - 1);
      continue;
    }
    if (kedalamanAlarm > 0) continue;

    // Cari titik dua pertama di luar tanda kutip parameter RFC 5545.
    let idxTitikDua = -1;
    let dalamKutip = false;
    for (let i = 0; i < b.length; i++) {
      const ch = b[i];
      if (ch === '"') dalamKutip = !dalamKutip;
      else if (ch === ":" && !dalamKutip) {
        idxTitikDua = i;
        break;
      }
    }
    if (idxTitikDua <= 0) continue;

    const kunciPenuh = b.slice(0, idxTitikDua);
    const nilai = b.slice(idxTitikDua + 1);
    const [kunciDasarRaw, ...params] = kunciPenuh.split(";");
    const kunciDasar = kunciDasarRaw.toUpperCase();
    let tzid: string | null = null;
    for (const p of params) {
      if (/^TZID=/i.test(p)) {
        tzid = p.slice(5).replace(/^"+|"+$/g, "").trim() || null;
      }
    }

    if (kunciDasar === "UID") uid = nilai;
    else if (kunciDasar === "SUMMARY") judul = nilai;
    else if (kunciDasar === "DESCRIPTION") deskripsi = nilai;
    else if (kunciDasar === "LOCATION") lokasi = nilai;
    else if (kunciDasar === "DTSTART") {
      mulaiRaw = nilai;
      mulaiTzid = tzid;
    } else if (kunciDasar === "DTEND") {
      selesaiRaw = nilai;
      selesaiTzid = tzid;
    }
  }

  return hasil
    .sort((a, b) => b.tanggal.localeCompare(a.tanggal) || (b.jamMulai ?? "").localeCompare(a.jamMulai ?? ""))
    .slice(0, maksAcara);
}

export function susunCeritaDariAcara(daftar: AcaraKalenderIcs[]): string {
  const dipilih = daftar.slice(0, 10);
  if (dipilih.length === 0) return "";

  const baris = dipilih.map((a) => {
    const rentangJam =
      a.jamMulai && a.jamSelesai ? ` (${a.jamMulai}-${a.jamSelesai})` : a.jamMulai ? ` (${a.jamMulai})` : "";
    const tempat = a.lokasi ? ` di ${a.lokasi}` : "";
    const cat = a.deskripsi ? ` — catatan jadwal: ${a.deskripsi}` : "";
    return `- Pada ${a.tanggal}${rentangJam}: ${a.judul}${tempat}${cat}`;
  });

  return [
    "Dari jadwal kalender berikut, susun draf log kegiatan SKP (jangan mengarang bukti dokumen yang belum saya sebutkan):",
    ...baris,
  ]
    .join("\n")
    .slice(0, 3400);
}
