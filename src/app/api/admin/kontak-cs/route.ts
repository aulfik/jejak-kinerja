import { revalidatePath, revalidateTag } from "next/cache";
import { NextResponse } from "next/server";
import { wajibAdminApi } from "@/lib/admin-server";
import { SkemaKontakCs } from "@/lib/ai-penyedia";
import { bersihkanHandleTelegram, bersihkanNomorWa } from "@/lib/kontak";
import { ambilKontakAdmin } from "@/lib/kontak-server";

export async function PATCH(request: Request) {
  const auth = await wajibAdminApi();
  if (!auth.ok) return auth.response;

  const masukan = SkemaKontakCs.safeParse(await request.json().catch(() => null));
  if (!masukan.success) {
    return NextResponse.json({ galat: "Isian kontak CS tidak valid." }, { status: 400 });
  }

  const rawTg = masukan.data.telegram?.trim() ?? "";
  const rawWa = masukan.data.wa?.trim() ?? "";

  let telegramBersih: string | null = null;
  if (rawTg) {
    telegramBersih = bersihkanHandleTelegram(rawTg);
    if (!telegramBersih) {
      return NextResponse.json(
        { galat: "Username Telegram tidak valid (minimal 3 karakter huruf, angka, atau garis bawah)." },
        { status: 400 },
      );
    }
  }

  let waBersih: string | null = null;
  if (rawWa) {
    waBersih = bersihkanNomorWa(rawWa);
    if (!waBersih) {
      return NextResponse.json(
        { galat: "Nomor WhatsApp tidak valid (gunakan format internasional, mis. 6281234567890)." },
        { status: 400 },
      );
    }
  }

  const { data, error } = await auth.supabase.rpc("panel_admin_simpan_kontak_cs", {
    p_telegram: telegramBersih,
    p_wa: waBersih,
  });

  if (error) {
    return NextResponse.json({ galat: error.message || "Gagal menyimpan kontak CS." }, { status: 500 });
  }

  revalidateTag("kontak-cs", { expire: 0 });
  revalidatePath("/selamat-datang");
  revalidatePath("/kontak");
  revalidatePath("/admin/pengaturan");

  const efektif = await ambilKontakAdmin();
  return NextResponse.json({
    tersimpan: data,
    efektif,
  });
}
