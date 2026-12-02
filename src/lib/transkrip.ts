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

export function validasiBerkasAudio(params: {
  ukuran: number;
  mimeType?: string | null;
  namaBerkas?: string | null;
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
