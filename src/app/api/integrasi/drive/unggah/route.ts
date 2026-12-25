import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { ekstrakIdDrive } from "@/lib/drive";
import {
  ambilAksesDrivePengguna,
  GalatDrive,
  pastikanFolderRhkDrive,
  unggahBerkasKeDrive,
} from "@/lib/drive-server";
import {
  deteksiTipeLampiran,
  MAKS_BERKAS_CATAT,
  MAKS_UKURAN_BERKAS_CATAT,
} from "@/lib/lampiran-catat";
import { ambilSlotRateLimit, BATAS_DRIVE_UNGGAH } from "@/lib/rate-limit";
import { hariIniJakarta } from "@/lib/periode";
import { tahunDari } from "@/lib/tahun";

export const maxDuration = 60;
const MAKS_BODY_UNGGAH_DRIVE = 24 * 1024 * 1024;

export async function POST(request: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ galat: "Silakan masuk dulu." }, { status: 401 });

  const slot = ambilSlotRateLimit(BATAS_DRIVE_UNGGAH, user.id);
  if (!slot.ok) {
    return NextResponse.json(
      { galat: slot.pesan },
      { status: 429, headers: { "Retry-After": String(slot.retryAfterDetik) } },
    );
  }

  try {
  const contentLength = Number(request.headers.get("content-length") ?? "0");
  if (Number.isFinite(contentLength) && contentLength > MAKS_BODY_UNGGAH_DRIVE) {
    return NextResponse.json({ galat: "Ukuran total unggahan terlalu besar." }, { status: 413 });
  }

  const form = await request.formData().catch(() => null);
  if (!form) return NextResponse.json({ galat: "Data formulir unggahan tidak valid." }, { status: 400 });

  const berkasMentah = form.getAll("files").filter((f): f is File => f instanceof File && f.size > 0);
  if (berkasMentah.length === 0) {
    return NextResponse.json({ galat: "Pilih minimal satu berkas PDF atau gambar." }, { status: 400 });
  }
  if (berkasMentah.length > MAKS_BERKAS_CATAT) {
    return NextResponse.json({ galat: `Maksimal ${MAKS_BERKAS_CATAT} berkas per unggahan.` }, { status: 400 });
  }

  const disiapkan: { nama: string; mimeType: string; bytes: Uint8Array }[] = [];
  for (const file of berkasMentah) {
    if (file.size > MAKS_UKURAN_BERKAS_CATAT) {
      return NextResponse.json(
        { galat: `Ukuran ${file.name} melebihi batas 4 MB per berkas.` },
        { status: 400 },
      );
    }
    const bytes = new Uint8Array(await file.arrayBuffer());
    const tipe = deteksiTipeLampiran(bytes);
    if (!tipe) {
      return NextResponse.json(
        { galat: `Format berkas ${file.name} tidak didukung. Gunakan PDF, JPG, PNG, atau WebP.` },
        { status: 400 },
      );
    }
    disiapkan.push({ nama: file.name, mimeType: tipe, bytes });
  }

  const rhkIdMentah = String(form.get("rhkId") ?? "").trim() || null;
  const tahunMentah = Number(form.get("tahun"));
  const tahun =
    Number.isInteger(tahunMentah) && tahunMentah >= 2000 && tahunMentah <= 2100
      ? tahunMentah
      : tahunDari(hariIniJakarta());

  let kodeRhk: string | null = null;
  let folderKhususRhkId: string | null = null;
  if (rhkIdMentah) {
    const { data: rhk } = await supabase
      .from("rhk")
      .select("id, code, link_bukti")
      .eq("id", rhkIdMentah)
      .maybeSingle();
    if (!rhk) return NextResponse.json({ galat: "RHK tidak ditemukan." }, { status: 404 });
    kodeRhk = (rhk.code as string | null) ?? null;
    folderKhususRhkId = ekstrakIdDrive((rhk.link_bukti as string | null) ?? null);
  }

  try {
    const akses = await ambilAksesDrivePengguna(supabase, user.id);
    const targetParentId =
      folderKhususRhkId ??
      (await pastikanFolderRhkDrive({
        accessToken: akses.accessToken,
        folderUtamaId: akses.folderUtamaId,
        tahun,
        kodeRhk,
      }));

    const hasil = await Promise.all(
      disiapkan.map((b) =>
        unggahBerkasKeDrive({
          accessToken: akses.accessToken,
          nama: b.nama,
          mimeType: b.mimeType,
          bytes: b.bytes,
          parentId: targetParentId,
        }),
      ),
    );

    return NextResponse.json({ berkas: hasil, folderId: targetParentId });
  } catch (e) {
    if (e instanceof GalatDrive) {
      return NextResponse.json({ galat: e.message }, { status: e.status });
    }
    return NextResponse.json({ galat: "Gagal mengunggah lampiran ke Google Drive." }, { status: 502 });
  }
  } finally {
    slot.lepas();
  }
}
