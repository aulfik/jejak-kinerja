import { NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { serviceSupabase } from "@/lib/supabase/service";
import { bangunUrlFolderDrive, ekstrakIdDrive } from "@/lib/drive";
import { ambilStatusDrive, cabutTokenDrive } from "@/lib/drive-server";
import { dekripsiKunci } from "@/lib/kunci-ai-kripto";
import { rapikanFolder } from "@/lib/bukti";

export async function GET() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ galat: "Silakan masuk dulu." }, { status: 401 });

  const status = await ambilStatusDrive(supabase, user.id);
  return NextResponse.json(status);
}

const MasukanFolderUtama = z.object({
  folderId: z.string().trim().min(10).max(128).optional().nullable(),
  folderUrl: z.string().trim().max(500).optional().nullable(),
  folderNama: z.string().trim().max(200).optional().nullable(),
});

export async function PATCH(request: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ galat: "Silakan masuk dulu." }, { status: 401 });

  const body = await request.json().catch(() => null);
  const parsed = MasukanFolderUtama.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ galat: "Data folder Google Drive tidak sah." }, { status: 400 });
  }

  const rawId = parsed.data.folderId || ekstrakIdDrive(parsed.data.folderUrl) || null;
  const rawUrl = parsed.data.folderUrl || (rawId ? bangunUrlFolderDrive(rawId) : null);
  const folder = rapikanFolder(rawUrl);
  if (!folder.ok) return NextResponse.json({ galat: folder.galat }, { status: 400 });

  const folderId = rawId ?? ekstrakIdDrive(folder.nilai);
  const folderNama = parsed.data.folderNama || null;

  const [{ error: errProfil }, { data: tautan }] = await Promise.all([
    supabase.from("profiles").update({ folder_drive_utama: folder.nilai }).eq("id", user.id),
    supabase.from("drive_tautan").select("user_id").eq("user_id", user.id).maybeSingle(),
  ]);
  if (errProfil) return NextResponse.json({ galat: "Gagal menyimpan folder utama." }, { status: 500 });

  if (tautan) {
    await supabase
      .from("drive_tautan")
      .update({
        folder_utama_id: folderId,
        folder_utama_url: folder.nilai,
        folder_utama_nama: folderNama,
        updated_at: new Date().toISOString(),
      })
      .eq("user_id", user.id);
  }

  return NextResponse.json({
    folderUtamaId: folderId,
    folderUtamaUrl: folder.nilai,
    folderUtamaNama: folderNama,
  });
}

export async function DELETE() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ galat: "Silakan masuk dulu." }, { status: 401 });

  const klienService = serviceSupabase() ?? supabase;
  const { data } = await klienService
    .from("drive_tautan")
    .select("refresh_token_ciphertext")
    .eq("user_id", user.id)
    .maybeSingle();

  if (data?.refresh_token_ciphertext) {
    try {
      const token = dekripsiKunci(data.refresh_token_ciphertext as string, `drive_tautan:${user.id}`);
      await cabutTokenDrive(token);
    } catch {
      // Abaikan kegagalan dekripsi atau pencabutan saat memutuskan tautan.
    }
  }

  const { error } = await supabase.from("drive_tautan").delete().eq("user_id", user.id);
  if (error) return NextResponse.json({ galat: "Gagal memutuskan tautan Google Drive." }, { status: 500 });

  return NextResponse.json({ ok: true });
}
