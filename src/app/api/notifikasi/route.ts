import { NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { SkemaTandaiNotifikasi } from "@/lib/notifikasi";
import { ambilNotifikasiPengguna, sinkronkanNotifikasiPengguna } from "@/lib/notifikasi-server";
import { tahunDari } from "@/lib/tahun";
import { hariIniJakarta } from "@/lib/periode";

const SkemaUuid = z.string().uuid();

export async function GET(request: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ galat: "Silakan masuk dulu." }, { status: 401 });

  const q = new URL(request.url).searchParams;
  if (q.get("sinkron") === "1") {
    const hariIni = hariIniJakarta();
    const tahunParam = Number(q.get("tahun"));
    const tahun = Number.isInteger(tahunParam) && tahunParam >= 2020 && tahunParam <= 2100 ? tahunParam : tahunDari(hariIni);
    await sinkronkanNotifikasiPengguna(supabase, user.id, tahun, hariIni);
  }

  const hasil = await ambilNotifikasiPengguna(supabase);
  return NextResponse.json(hasil);
}

export async function PATCH(request: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ galat: "Silakan masuk dulu." }, { status: 401 });

  const parsed = SkemaTandaiNotifikasi.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ galat: "Permintaan status notifikasi tidak sah." }, { status: 400 });
  }

  const payload = parsed.data;
  const waktu = new Date().toISOString();

  if ("semua" in payload) {
    const { error } = await supabase
      .from("notifikasi")
      .update({ dibaca_at: waktu })
      .eq("user_id", user.id)
      .is("dibaca_at", null);
    if (error) return NextResponse.json({ galat: "Gagal menandai notifikasi." }, { status: 500 });
  } else {
    const { error } = await supabase
      .from("notifikasi")
      .update({ dibaca_at: payload.dibaca ? waktu : null })
      .eq("id", payload.id)
      .eq("user_id", user.id);
    if (error) return NextResponse.json({ galat: "Gagal memperbarui status notifikasi." }, { status: 500 });
  }

  const { count } = await supabase
    .from("notifikasi")
    .select("id", { count: "exact", head: true })
    .is("dibaca_at", null);

  return NextResponse.json({ ok: true, belumDibaca: count ?? 0 });
}

export async function DELETE(request: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ galat: "Silakan masuk dulu." }, { status: 401 });

  const q = new URL(request.url).searchParams;
  const sudahDibaca = q.get("sudahDibaca") === "1";
  const idParam = q.get("id");

  if (sudahDibaca) {
    const { error } = await supabase
      .from("notifikasi")
      .delete()
      .eq("user_id", user.id)
      .not("dibaca_at", "is", null);
    if (error) return NextResponse.json({ galat: "Gagal menghapus notifikasi." }, { status: 500 });
  } else {
    const idOk = SkemaUuid.safeParse(idParam);
    if (!idOk.success) return NextResponse.json({ galat: "ID notifikasi tidak sah." }, { status: 400 });
    const { error } = await supabase.from("notifikasi").delete().eq("id", idOk.data).eq("user_id", user.id);
    if (error) return NextResponse.json({ galat: "Gagal menghapus notifikasi." }, { status: 500 });
  }

  const { count } = await supabase
    .from("notifikasi")
    .select("id", { count: "exact", head: true })
    .is("dibaca_at", null);

  return NextResponse.json({ ok: true, belumDibaca: count ?? 0 });
}
