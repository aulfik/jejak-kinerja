import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { serviceSupabase } from "@/lib/supabase/service";

export const dynamic = "force-dynamic";

export async function GET() {
  const waktu = new Date().toISOString();
  const uptimeDetik = Math.floor(process.uptime());

  try {
    const supabase = serviceSupabase() ?? (await createClient());
    const { error } = await supabase.from("pengaturan_aplikasi").select("kunci").limit(1);
    if (error) {
      return NextResponse.json(
        { ok: false, waktu, uptimeDetik, db: "gagal" },
        { status: 503 },
      );
    }
    return NextResponse.json({ ok: true, waktu, uptimeDetik, db: "ok" });
  } catch {
    return NextResponse.json(
      { ok: false, waktu, uptimeDetik, db: "gagal" },
      { status: 503 },
    );
  }
}
