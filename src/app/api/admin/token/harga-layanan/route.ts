import { revalidatePath } from "next/cache";
import { NextResponse } from "next/server";
import { wajibAdminApi } from "@/lib/admin-server";
import { SkemaHargaLayananKredit } from "@/lib/kredit";

export async function PATCH(request: Request) {
  const auth = await wajibAdminApi();
  if (!auth.ok) return auth.response;

  const parsed = SkemaHargaLayananKredit.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json(
      { galat: parsed.error.issues[0]?.message ?? "Pengaturan harga layanan tidak valid." },
      { status: 400 },
    );
  }

  const { data, error } = await auth.supabase.rpc("panel_admin_simpan_harga_layanan", {
    p_nilai: parsed.data,
  });

  if (error) {
    return NextResponse.json({ galat: error.message || "Gagal menyimpan harga layanan." }, { status: 500 });
  }

  revalidatePath("/langganan");
  revalidatePath("/admin/token");
  return NextResponse.json({ hargaLayanan: data });
}
