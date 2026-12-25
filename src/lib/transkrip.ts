export const MAKS_UKURAN_AUDIO_BYTES = 10 * 1024 * 1024;

export const MIME_AUDIO_SAH = new Set([
  "audio/ogg",
  "audio/oga",
  "audio/mpeg",
  "audio/mp3",
  "audio/mp4",
  "audio/x-m4a",
  "audio/m4a",
  "audio/webm",
  "audio/wav",
  "audio/x-wav",
  "video/webm",
]);

const EKSTENSI_AUDIO_SAH = new Set(["ogg", "oga", "mp3", "m4a", "mp4", "webm", "wav"]);

export function ekstensiAudioDariMime(mimeType?: string | null, namaBerkas?: string | null): string {
  const mime = (mimeType ?? "").split(";")[0]?.trim().toLowerCase() ?? "";
  if (mime === "audio/ogg" || mime === "audio/oga") return "ogg";
  if (mime === "audio/mpeg" || mime === "audio/mp3") return "mp3";
  if (mime === "audio/mp4" || mime === "audio/x-m4a" || mime === "audio/m4a") return "m4a";
  if (mime === "audio/wav" || mime === "audio/x-wav") return "wav";
  if (mime === "audio/webm" || mime === "video/webm") return "webm";

  const ext = (namaBerkas ?? "").split(".").pop()?.trim().toLowerCase() ?? "";
  if (EKSTENSI_AUDIO_SAH.has(ext)) return ext === "oga" ? "ogg" : ext;
  return "webm";
}

function cocokMagicBytesAudio(bytes: Uint8Array): boolean {
  if (bytes.byteLength < 4) return false;
  const b0 = bytes[0];
  const b1 = bytes[1];
  const b2 = bytes[2];
  const b3 = bytes[3];
  // OGG: "OggS"
  if (b0 === 0x4f && b1 === 0x67 && b2 === 0x67 && b3 === 0x53) return true;
  // MP3 ID3 tag
  if (b0 === 0x49 && b1 === 0x44 && b2 === 0x33) return true;
  // MP3/MPEG ADTS frame sync (0xFF diikuti 0xE0..0xFF)
  if (b0 === 0xff && (b1 & 0xe0) === 0xe0) return true;
  // WebM / Matroska EBML header: 1A 45 DF A3
  if (b0 === 0x1a && b1 === 0x45 && b2 === 0xdf && b3 === 0xa3) return true;
  // WAV: "RIFF....WAVE"
  if (
    bytes.byteLength >= 12 &&
    b0 === 0x52 &&
    b1 === 0x49 &&
    b2 === 0x46 &&
    b3 === 0x46 &&
    bytes[8] === 0x57 &&
    bytes[9] === 0x41 &&
    bytes[10] === 0x56 &&
    bytes[11] === 0x45
  ) {
    return true;
  }
  // MP4 / M4A: "ftyp" pada offset 4
  if (
    bytes.byteLength >= 8 &&
    bytes[4] === 0x66 &&
    bytes[5] === 0x74 &&
    bytes[6] === 0x79 &&
    bytes[7] === 0x70
  ) {
    return true;
  }
  // FLAC: "fLaC"
  if (b0 === 0x66 && b1 === 0x4c && b2 === 0x61 && b3 === 0x43) return true;
  return false;
}

export function validasiBerkasAudio(params: {
  ukuran: number;
  mimeType?: string | null;
  namaBerkas?: string | null;
  bytes?: Uint8Array;
}): { ok: true; ekstensi: string; mimeBersih: string } | { ok: false; galat: string } {
  if (!Number.isFinite(params.ukuran) || params.ukuran <= 0) {
    return { ok: false, galat: "Berkas audio kosong." };
  }
  if (params.ukuran > MAKS_UKURAN_AUDIO_BYTES) {
    return { ok: false, galat: "Ukuran audio melebihi batas maksimal 10 MB." };
  }

  const mimeBersih = (params.mimeType ?? "").split(";")[0]?.trim().toLowerCase() ?? "";
  const extNama = (params.namaBerkas ?? "").split(".").pop()?.trim().toLowerCase() ?? "";
  const mimeOk = mimeBersih ? MIME_AUDIO_SAH.has(mimeBersih) : false;
  const extOk = extNama ? EKSTENSI_AUDIO_SAH.has(extNama) : false;

  if (!mimeOk && !extOk) {
    return {
      ok: false,
      galat: "Format audio tidak didukung. Gunakan WebM, OGG, MP3, M4A, atau WAV.",
    };
  }

  if (params.bytes !== undefined && !cocokMagicBytesAudio(params.bytes)) {
    return {
      ok: false,
      galat: "Isi berkas tidak sesuai dengan format audio yang didukung.",
    };
  }

  const ekstensi = ekstensiAudioDariMime(mimeBersih, params.namaBerkas);
  const fallbackMime =
    ekstensi === "ogg"
      ? "audio/ogg"
      : ekstensi === "mp3"
        ? "audio/mpeg"
        : ekstensi === "m4a"
          ? "audio/mp4"
          : ekstensi === "wav"
            ? "audio/wav"
            : "audio/webm";

  return {
    ok: true,
    ekstensi,
    mimeBersih: mimeOk ? mimeBersih : fallbackMime,
  };
}
