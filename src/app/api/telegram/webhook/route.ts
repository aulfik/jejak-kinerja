import { NextResponse } from "next/server";
import { asalPublik } from "@/lib/asal";
import { jalankanCatat } from "@/lib/catat-server";
import { serviceSupabase } from "@/lib/supabase/service";
import {
  formatBalasanCatatTelegram,
  SkemaWebhookTelegram,
  uraiCallbackTelegram,
  uraiPerintahTelegram,
  verifikasiRahasiaWebhook,
} from "@/lib/telegram";
import {
  jawabCallbackTelegram,
  kirimPesanTelegram,
  perbaruiTombolTelegram,
} from "@/lib/telegram-server";

export const maxDuration = 120;

export async function POST(request: Request) {
  const secretDiharapkan = process.env.TELEGRAM_WEBHOOK_SECRET?.trim();
  if (!secretDiharapkan) {
    return NextResponse.json(
      { galat: "Webhook Bot Telegram belum diaktifkan di server ini." },
      { status: 503 },
    );
  }

  const headerSecret = request.headers.get("x-telegram-bot-api-secret-token");
  if (!verifikasiRahasiaWebhook(headerSecret, secretDiharapkan)) {
    return NextResponse.json({ galat: "Token webhook tidak valid." }, { status: 401 });
  }

  const supabase = serviceSupabase();
  if (!supabase) {
    return NextResponse.json(
      { galat: "SUPABASE_SERVICE_ROLE_KEY belum diatur untuk memproses webhook Telegram." },
      { status: 503 },
    );
  }

  const parsed = SkemaWebhookTelegram.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ galat: "Payload webhook Telegram tidak valid." }, { status: 400 });
  }

  const asalUrl = asalPublik(request);

  // 1. Tombol inline (Setujui / Buang draf log dari Telegram).
  if (parsed.data.callback_query) {
    const cq = parsed.data.callback_query;
    const chatId = cq.message?.chat.id;
    const messageId = cq.message?.message_id;
    const aksi = uraiCallbackTelegram(cq.data);

    if (!chatId || !aksi) {
      await jawabCallbackTelegram({ callbackQueryId: cq.id, text: "Aksi tidak dikenali." });
      return NextResponse.json({ ok: true, aksi: "callback_abaikan" });
    }

    const { data: tautan } = await supabase
      .from("telegram_tautan")
      .select("user_id")
      .eq("chat_id", chatId)
      .eq("aktif", true)
      .maybeSingle();

    if (!tautan?.user_id) {
      await jawabCallbackTelegram({
        callbackQueryId: cq.id,
        text: "Akun belum tertaut. Kirim /start KODE dari halaman Integrasi.",
        showAlert: true,
      });
      return NextResponse.json({ ok: true, aksi: "callback_belum_taut" });
    }

    if (aksi.aksi === "buang") {
      await jawabCallbackTelegram({ callbackQueryId: cq.id, text: "Draf dibuang." });
      if (messageId) {
        await perbaruiTombolTelegram({
          chatId,
          messageId,
          keyboard: [[{ text: "Buka di Web (Catat)", url: `${asalUrl}/catat` }]],
        });
      }
      return NextResponse.json({ ok: true, aksi: "buang" });
    }

    const { data: hasilSimpan, error: errSimpan } = await supabase.rpc("telegram_simpan_log", {
      p_user: tautan.user_id,
      p_pesan_id: aksi.pesanId,
      p_indeks: aksi.indeks,
    });
    const resJson = (hasilSimpan ?? {}) as {
      ok?: boolean;
      sudah?: boolean;
      nama?: string;
      kode?: string;
      tanggal?: string;
      galat?: string;
    };

    if (errSimpan || !resJson.ok) {
      await jawabCallbackTelegram({
        callbackQueryId: cq.id,
        text: resJson.galat || "Gagal menyimpan log. Silakan setujui lewat web.",
        showAlert: true,
      });
      return NextResponse.json({ ok: true, aksi: "setujui_gagal" });
    }

    const pesanToast = resJson.sudah
      ? "Log ini sudah tersimpan sebelumnya."
      : `Tersimpan: ${resJson.nama ?? "Kegiatan"}`;
    await jawabCallbackTelegram({ callbackQueryId: cq.id, text: pesanToast });

    if (messageId) {
      await perbaruiTombolTelegram({
        chatId,
        messageId,
        keyboard: [[{ text: "Lihat di Web (Log Harian)", url: `${asalUrl}/log` }]],
      });
    }
    if (!resJson.sudah) {
      await kirimPesanTelegram({
        chatId,
        text: `✅ Tersimpan ke Log SKP (${resJson.kode ?? "-"} · ${resJson.tanggal ?? "-"}): ${resJson.nama ?? "Kegiatan"}`,
      });
    }
    return NextResponse.json({ ok: true, aksi: "setujui" });
  }

  // 2. Pesan teks biasa atau perintah (/start, /status, /bantuan).
  const msg = parsed.data.message;
  const teks = msg?.text?.trim();
  const chatId = msg?.chat.id;
  if (!teks || !chatId) return NextResponse.json({ ok: true, aksi: "abaikan" });

  const perintah = uraiPerintahTelegram(teks);

  if (perintah.jenis === "start") {
    if (!perintah.kode) {
      await kirimPesanTelegram({
        chatId,
        text:
          `Halo! Untuk menautkan Telegram ke akun Jejak Kinerja Anda:\n` +
          `1. Buka ${asalUrl}/integrasi\n` +
          `2. Tekan "Buat kode tautan"\n` +
          `3. Kirim perintah /start KODE_ANDA ke bot ini.`,
      });
      return NextResponse.json({ ok: true, aksi: "start" });
    }

    const { data: resTaut, error: errTaut } = await supabase.rpc("telegram_tautkan_kode", {
      p_kode: perintah.kode,
      p_chat_id: chatId,
      p_username: msg.from?.username ?? null,
      p_nama: msg.from?.first_name ?? null,
    });
    const hasil = (resTaut ?? {}) as { ok?: boolean; galat?: string };

    await kirimPesanTelegram({
      chatId,
      text:
        errTaut || !hasil.ok
          ? `❌ ${hasil.galat || "Gagal menautkan akun. Buat kode baru di halaman Integrasi."}`
          : `✅ Telegram berhasil tertaut ke akun Jejak Kinerja Anda!\n\n` +
            `Sekarang Anda bisa langsung mengirim cerita kegiatan harian ke sini (misal: "Tadi pagi mengajar Statistik kelas B pertemuan 4").\n\n` +
            `Perintah lain: /status · /bantuan`,
    });
    return NextResponse.json({ ok: true, aksi: "start" });
  }

  const { data: tautan } = await supabase
    .from("telegram_tautan")
    .select("user_id")
    .eq("chat_id", chatId)
    .eq("aktif", true)
    .maybeSingle();

  if (!tautan?.user_id) {
    await kirimPesanTelegram({
      chatId,
      text:
        `Akun Telegram ini belum tertaut ke Jejak Kinerja.\n` +
        `Buka ${asalUrl}/integrasi untuk membuat kode tautan, lalu kirim /start KODE ke sini.`,
    });
    return NextResponse.json({ ok: true, aksi: perintah.jenis });
  }

  const userId = tautan.user_id as string;

  if (perintah.jenis === "bantuan") {
    await kirimPesanTelegram({
      chatId,
      text:
        `Panduan Bot Jejak Kinerja:\n` +
        `• Kirim cerita kegiatan harian biasa → AI menyusun draf log & Anda cukup tekan "✅ Setujui".\n` +
        `• Kirim "ingat: ..." → menyimpan fakta ke Ingatan Asisten (gratis tanpa kredit).\n` +
        `• /status → cek saldo kredit & Rencana SKP aktif.\n` +
        `• Web: ${asalUrl}/catat`,
    });
    return NextResponse.json({ ok: true, aksi: "bantuan" });
  }

  if (perintah.jenis === "status") {
    const [{ data: kredit }, { data: rencana }] = await Promise.all([
      supabase.rpc("telegram_ringkas_kredit", { p_user: userId }),
      supabase
        .from("rencana_skp")
        .select("tahun, rhk(id)")
        .eq("user_id", userId)
        .eq("status", "aktif")
        .order("tahun", { ascending: false })
        .limit(1)
        .maybeSingle(),
    ]);
    const saldo = Number((kredit as { saldo?: number } | null)?.saldo ?? 0);
    const ditahan = Number((kredit as { ditahan?: number } | null)?.ditahan ?? 0);
    const tersedia = Math.max(0, saldo - ditahan);
    const jmlRhk = Array.isArray((rencana as { rhk?: unknown[] } | null)?.rhk)
      ? ((rencana as { rhk: unknown[] }).rhk.length)
      : 0;

    await kirimPesanTelegram({
      chatId,
      text:
        `📊 Status Akun Jejak Kinerja\n` +
        `• Kredit tersedia: ${tersedia} kredit\n` +
        `• Rencana SKP aktif: ${rencana ? `Tahun ${(rencana as { tahun: number }).tahun} (${jmlRhk} RHK)` : "Belum ada"}\n` +
        `• Web: ${asalUrl}`,
    });
    return NextResponse.json({ ok: true, aksi: "status" });
  }

  // Cerita kegiatan biasa → jalankan alur Catat & kirim balasan draf + tombol Setujui.
  const hasil = await jalankanCatat({
    supabase,
    userId,
    pesan: perintah.teks,
    gunakanServiceScope: true,
    saluran: "telegram",
  });

  if (!hasil.ok) {
    await kirimPesanTelegram({
      chatId,
      text: `⚠️ ${hasil.galat}`,
      keyboard: [[{ text: "Buka di Web", url: `${asalUrl}/catat` }]],
    });
    return NextResponse.json({ ok: true, aksi: "cerita_galat" });
  }

  const { teks: teksBalas, keyboard } = formatBalasanCatatTelegram({
    draf: hasil.draf,
    pesanId: hasil.pesanId,
    asalUrl,
  });

  await kirimPesanTelegram({
    chatId,
    text: teksBalas,
    keyboard,
  });

  return NextResponse.json({ ok: true, aksi: "cerita" });
}
