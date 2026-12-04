import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { ambilAksesDrivePengguna, GalatDrive, konfigurasiDriveOauth } from "@/lib/drive-server";

export async function GET() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ galat: "Silakan masuk dulu." }, { status: 401 });

  const konfig = konfigurasiDriveOauth();
  if (!konfig.pickerTersedia || !konfig.pickerApiKey) {
    return NextResponse.json(
      { galat: "Google Picker API key belum dikonfigurasi di server ini." },
      { status: 503 },
    );
  }

  try {
    const akses = await ambilAksesDrivePengguna(supabase, user.id);
    return NextResponse.json(
      {
        apiKey: konfig.pickerApiKey,
        appId: konfig.appId,
        accessToken: akses.accessToken,
      },
      { headers: { "Cache-Control": "no-store, private" } },
    );
  } catch (e) {
    if (e instanceof GalatDrive) {
      return NextResponse.json({ galat: e.message }, { status: e.status });
    }
    return NextResponse.json({ galat: "Gagal membuka Google Drive Picker." }, { status: 502 });
  }
}
