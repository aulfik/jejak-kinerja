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
    .replace(/\\n/gi, "\n")
    .replace(/\\,/g, ",")
    .replace(/\\;/g, ";")
    .replace(/\\\\/g, "\\")
    .replace(/\s+/g, " ")
    .trim();
}

function uraiWaktuIcal(nilaiRaw: string, zonaUtc: boolean): { tanggal: string; jam: string | null } | null {
  const nilai = nilaiRaw.trim();
  const mDate = /^(\d{4})(\d{2})(\d{2})$/.exec(nilai);
  if (mDate) {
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
  const adalahUtc = Boolean(mDateTime[7]) || zonaUtc;

  if (adalahUtc) {
    // Konversi ke WIB (UTC+7).
    const ms = Date.UTC(th, bl - 1, hr, j, mn, dt) + 7 * 3600_000;
    const wib = new Date(ms);
    if (Number.isNaN(wib.getTime())) return null;
    const iso = wib.toISOString();
    return {
      tanggal: iso.slice(0, 10),
      jam: iso.slice(11, 16),
    };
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
  let uid = "";
  let judul = "";
  let deskripsi = "";
  let lokasi = "";
  let mulaiRaw = "";
  let mulaiUtc = false;
  let selesaiRaw = "";
  let selesaiUtc = false;

  const reset = () => {
    uid = "";
    judul = "";
    deskripsi = "";
    lokasi = "";
    mulaiRaw = "";
    mulaiUtc = false;
    selesaiRaw = "";
    selesaiUtc = false;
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
        const awal = uraiWaktuIcal(mulaiRaw, mulaiUtc);
        if (awal) {
          const akhir = selesaiRaw ? uraiWaktuIcal(selesaiRaw, selesaiUtc) : null;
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
      continue;
    }

    if (!sedangEvent) continue;
    const idxTitikDua = b.indexOf(":");
    if (idxTitikDua <= 0) continue;

    const kunciPenuh = b.slice(0, idxTitikDua).toUpperCase();
    const nilai = b.slice(idxTitikDua + 1);
    const [kunciDasar, ...params] = kunciPenuh.split(";");
    const zonaUtc = params.some((p) => p === "TZID=UTC" || p === "TZID=ETC/UTC");

    if (kunciDasar === "UID") uid = nilai;
    else if (kunciDasar === "SUMMARY") judul = nilai;
    else if (kunciDasar === "DESCRIPTION") deskripsi = nilai;
    else if (kunciDasar === "LOCATION") lokasi = nilai;
    else if (kunciDasar === "DTSTART") {
      mulaiRaw = nilai;
      mulaiUtc = zonaUtc;
    } else if (kunciDasar === "DTEND") {
      selesaiRaw = nilai;
      selesaiUtc = zonaUtc;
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
