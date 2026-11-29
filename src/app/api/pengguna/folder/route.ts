import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { rapikanFolder } from "@/lib/bukti";
import { ekstrakIdDrive } from "@/lib/drive";

// Ubah folder Drive utama pengguna (cadangan bila log dan RHK tidak punya tautan).
export async function PATCH(request: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ galat: "Silakan masuk dulu." }, { status: 401 });

  const body = await request.json().catch(() => null);
  const folder = rapikanFolder(body?.folderDriveUtama);
  if (!folder.ok) return NextResponse.json({ galat: folder.galat }, { status: 400 });

  const { data, error } = await supabase
    .from("profiles")
    .update({ folder_drive_utama: folder.nilai })
    .eq("id", user.id)
    .select("folder_drive_utama")
    .maybeSingle();
  if (error || !data) return NextResponse.json({ galat: "Gagal menyimpan folder." }, { status: 500 });

  // Selaraskan folder utama pada tautan OAuth Drive jika pengguna sudah menautkannya.
  await supabase
    .from("drive_tautan")
    .update({
      folder_utama_id: ekstrakIdDrive(data.folder_drive_utama as string | null),
      folder_utama_url: data.folder_drive_utama,
      folder_utama_nama: null,
      updated_at: new Date().toISOString(),
    })
    .eq("user_id", user.id);

  return NextResponse.json({ folderDriveUtama: data.folder_drive_utama });
}
