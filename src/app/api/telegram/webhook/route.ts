import { NextResponse } from "next/server";
import { asalPublik } from "@/lib/asal";
import { jalankanCatat } from "@/lib/catat-server";
import {
  daftarHariKerjaKosongRentang,
  mulaiPeriodeRencana,
  rentangBulan,
  rentangMingguIni,
  ringkasHariKerjaMingguIni,
  tanggalPanjang,
  type LogKalender,
} from "@/lib/kalender";
import { ambilHariLiburRentang } from "@/lib/libur-server";
import { pengingatTelegramAktif, rapikanOnboarding } from "@/lib/onboarding";
import { hariIniJakarta } from "@/lib/periode";
import { ambilSlotRateLimit, BATAS_AI_PENGGUNA } from "@/lib/rate-limit";
import { serviceSupabase } from "@/lib/supabase/service";
import { tahunDari } from "@/lib/tahun";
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
  unduhBerkasTelegram,
} from "@/lib/telegram-server";
import { transkripAudioServer } from "@/lib/transkrip-server";
import { picuWebhookPengguna } from "@/lib/webhook-server";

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
    console.error("[telegram/webhook] SUPABASE_SERVICE_ROLE_KEY belum diatur.");
    return NextResponse.json(
      { galat: "Layanan belum diaktifkan di server ini." },
      { status: 503 },
    );
  }

  const parsed = SkemaWebhookTelegram.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ galat: "Payload webhook Telegram tidak valid." }, { status: 400 });
  }

  // Deduplikasi update_id untuk mencegah pemrosesan ulang webhook yang dikirim berulang oleh Telegram.
  const { error: errDedup } = await supabase
    .from("telegram_webhook_updates")
    .insert({ update_id: parsed.data.update_id });
  if (errDedup?.code === "23505") {
    return NextResponse.json({ ok: true, aksi: "duplikat_update" });
  }

  const asalUrl = asalPublik(request);

  // 1. Tombol inline (Setujui / Buang draf log dari Telegram).
  if (parsed.data.callback_query) {
    const cq = parsed.data.callback_query;
    const chat = cq.message?.chat;
    const chatId = chat?.id;
    const messageId = cq.message?.message_id;
    const aksi = uraiCallbackTelegram(cq.data);

    if (!chatId || chat.type !== "private" || chatId <= 0 || cq.from.id !== chatId || !aksi) {
      await jawabCallbackTelegram({ callbackQueryId: cq.id, text: "Aksi tidak dikenali atau bukan chat pribadi." });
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
      void picuWebhookPengguna({
        userId: tautan.user_id as string,
        event: "log.tersimpan",
        payload: {
          tanggal: resJson.tanggal ?? null,
          rhkCode: resJson.kode ?? null,
          namaAktivitas: resJson.nama ?? "Kegiatan",
          saluran: "telegram",
        },
        ringkasan: `${resJson.tanggal ?? "-"} · ${resJson.nama ?? "Kegiatan"}`,
      });
    }
    return NextResponse.json({ ok: true, aksi: "setujui" });
  }

  // 2. Pesan teks, voice note, atau perintah (/start, /status, /bantuan) — khusus private chat.
  const msg = parsed.data.message;
  const teks = msg?.text?.trim();
  const berkasSuara = msg?.voice ?? msg?.audio;
  const chatId = msg?.chat.id;
  if (
    !chatId ||
    chatId <= 0 ||
    msg.chat.type !== "private" ||
    (msg.from && msg.from.id !== chatId) ||
    (!teks && !berkasSuara)
  ) {
    return NextResponse.json({ ok: true, aksi: "abaikan" });
  }

  if (teks) {
    const perintahAwal = uraiPerintahTelegram(teks);
    if (perintahAwal.jenis === "start") {
      if (!perintahAwal.kode) {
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
        p_kode: perintahAwal.kode,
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
              `Sekarang Anda bisa langsung mengirim cerita kegiatan atau voice note ke sini.\n\n` +
              `Perintah lain: /status · /bantuan`,
      });
      return NextResponse.json({ ok: true, aksi: "start" });
    }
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
    return NextResponse.json({
      ok: true,
      aksi: berkasSuara ? "suara_belum_taut" : uraiPerintahTelegram(teks ?? "").jenis,
    });
  }

  const userId = tautan.user_id as string;

  if (berkasSuara && !teks) {
    if ((berkasSuara.file_size ?? 0) > 10 * 1024 * 1024) {
      await kirimPesanTelegram({
        chatId,
        text: "⚠️ Ukuran voice note melebihi batas maksimal 10 MB.",
      });
      return NextResponse.json({ ok: true, aksi: "suara_terlalu_besar" });
    }

    const slot = ambilSlotRateLimit(BATAS_AI_PENGGUNA, userId);
    if (!slot.ok) {
      await kirimPesanTelegram({
        chatId,
        text: `⏳ ${slot.pesan}`,
      });
      return NextResponse.json({ ok: true, aksi: "suara_rate_limit" });
    }

    try {
      const unduh = await unduhBerkasTelegram(berkasSuara.file_id);
      if (!unduh.ok) {
        await kirimPesanTelegram({ chatId, text: `⚠️ ${unduh.galat}` });
        return NextResponse.json({ ok: true, aksi: "suara_gagal_unduh" });
      }

      const transkrip = await transkripAudioServer({
        buffer: unduh.buffer,
        namaBerkas:
          "file_name" in berkasSuara && typeof berkasSuara.file_name === "string"
            ? berkasSuara.file_name
            : unduh.namaBerkas,
        mimeType: berkasSuara.mime_type ?? "audio/ogg",
        supabase,
        userId,
        saluran: "telegram",
        gunakanServiceScope: true,
      });

      if (!transkrip.ok) {
        await kirimPesanTelegram({
          chatId,
          text: `⚠️ ${transkrip.galat}`,
        });
        return NextResponse.json({ ok: true, aksi: "suara_gagal_transkrip" });
      }

      const ceritaSuara = [msg.caption?.trim(), transkrip.teks].filter(Boolean).join("\n");
      const hasilSuara = await jalankanCatat({
        supabase,
        userId,
        pesan: ceritaSuara,
        gunakanServiceScope: true,
        saluran: "telegram",
      });

      if (!hasilSuara.ok) {
        await kirimPesanTelegram({
          chatId,
          text: `🎙️ Transkrip: "${transkrip.teks}"\n\n⚠️ ${hasilSuara.galat}`,
          keyboard: [[{ text: "Buka di Web", url: `${asalUrl}/catat` }]],
        });
        return NextResponse.json({ ok: true, aksi: "suara_galat" });
      }

      const { teks: teksBalasSuara, keyboard: kbSuara } = formatBalasanCatatTelegram({
        draf: hasilSuara.draf,
        pesanId: hasilSuara.pesanId,
        asalUrl,
      });

      await kirimPesanTelegram({
        chatId,
        text: `🎙️ Transkrip: "${transkrip.teks}"\n\n${teksBalasSuara}`.slice(0, 4000),
        keyboard: kbSuara,
      });
      return NextResponse.json({ ok: true, aksi: "suara" });
    } finally {
      slot.lepas();
    }
  }

  const perintah = uraiPerintahTelegram(teks ?? "");

  if (perintah.jenis === "bantuan") {
    await kirimPesanTelegram({
      chatId,
      text:
        `Panduan Bot Jejak Kinerja:\n` +
        `• Kirim cerita kegiatan atau voice note → AI menyusun draf log & Anda cukup tekan "✅ Setujui".\n` +
        `• Kirim "ingat: ..." → menyimpan fakta ke Ingatan Asisten (gratis tanpa kredit).\n` +
        `• /kosong → cek hari kerja minggu ini yang belum ada log.\n` +
        `• /pengingat [on|off] → atur pengingat harian hari kerja kosong.\n` +
        `• /status → cek saldo kredit & Rencana SKP aktif.\n` +
        `• Web: ${asalUrl}/catat`,
    });
    return NextResponse.json({ ok: true, aksi: "bantuan" });
  }

  if (perintah.jenis === "kosong") {
    const hariIni = hariIniJakarta();
    const tahunIni = tahunDari(hariIni);
    const minggu = rentangMingguIni(hariIni);
    const bulan = rentangBulan(Number(hariIni.slice(0, 4)), Number(hariIni.slice(5, 7)));
    const awalRentang = minggu.mulai < bulan.mulai ? minggu.mulai : bulan.mulai;
    const akhirRentang = minggu.akhir > bulan.akhir ? minggu.akhir : bulan.akhir;

    const [{ data: rencanaRows }, { data: logs }, libur] = await Promise.all([
      supabase
        .from("rencana_skp")
        .select("periode:dokumen->>periode, label_periode")
        .eq("user_id", userId)
        .eq("tahun", tahunIni)
        .eq("status", "aktif")
        .order("created_at", { ascending: false })
        .limit(1),
      supabase
        .from("logs")
        .select("tanggal, is_holiday")
        .eq("user_id", userId)
        .gte("tanggal", awalRentang)
        .lte("tanggal", hariIni),
      ambilHariLiburRentang(supabase, awalRentang, akhirRentang),
    ]);
    const rencana = (rencanaRows as { periode?: string | null; label_periode?: string | null }[] | null)?.[0] ?? null;

    const mulaiPeriode = mulaiPeriodeRencana(rencana?.periode ?? rencana?.label_periode, tahunIni);
    const daftarLog = (logs ?? []) as LogKalender[];
    const ringkasMinggu = ringkasHariKerjaMingguIni({
      hariIni,
      mulaiPeriode,
      logs: daftarLog,
      libur,
    });
    const kosongBulanIni = daftarHariKerjaKosongRentang({
      mulai: bulan.mulai,
      akhir: hariIni,
      hariIni,
      mulaiPeriode,
      logs: daftarLog,
      libur,
    }).length;

    if (ringkasMinggu.kosong.length === 0) {
      const detailTambahan = [
        ringkasMinggu.terisi > 0 ? `${ringkasMinggu.terisi} hari terisi` : null,
        ringkasMinggu.cuti > 0 ? `${ringkasMinggu.cuti} cuti` : null,
        ringkasMinggu.libur > 0 ? `${ringkasMinggu.libur} libur` : null,
      ]
        .filter(Boolean)
        .join(", ");
      const catatanBulan =
        kosongBulanIni > 0
          ? `\n\nMasih ada ${kosongBulanIni} hari kerja kosong pada minggu sebelumnya di bulan ini.`
          : "";
      await kirimPesanTelegram({
        chatId,
        text:
          `✅ Minggu ini seluruh hari kerja sudah tercatat` +
          (detailTambahan ? ` (${detailTambahan}).` : ".") +
          catatanBulan,
        keyboard: [[{ text: "Buka Kalender", url: `${asalUrl}/log?tampilan=kalender` }]],
      });
    } else {
      const barisKosong = ringkasMinggu.kosong.map((t) => `• ${tanggalPanjang(t)}`).join("\n");
      const catatanBulan =
        kosongBulanIni > ringkasMinggu.kosong.length
          ? `\nTotal bulan ini: ${kosongBulanIni} hari kerja kosong.`
          : "";
      const tglTerbaru = ringkasMinggu.kosong[ringkasMinggu.kosong.length - 1];
      await kirimPesanTelegram({
        chatId,
        text:
          `📅 Deteksi Hari Kerja Kosong\n` +
          `Minggu ini ${ringkasMinggu.kosong.length} hari kerja belum ada log:\n` +
          `${barisKosong}${catatanBulan}\n\n` +
          `Ceritakan kegiatan atau kirim voice note di sini untuk langsung menyusun draf lognya.`,
        keyboard: [
          [
            { text: "Buka Kalender", url: `${asalUrl}/log?tampilan=kalender&tanggal=${ringkasMinggu.kosong[0]}` },
            { text: "Catat di Web", url: `${asalUrl}/catat?tanggal=${tglTerbaru}` },
          ],
        ],
      });
    }

    return NextResponse.json({ ok: true, aksi: "kosong" });
  }

  if (perintah.jenis === "pengingat") {
    const { data: profil } = await supabase
      .from("profiles")
      .select("onboarding")
      .eq("id", userId)
      .maybeSingle();

    if (perintah.mode === "status") {
      const aktif = pengingatTelegramAktif(profil?.onboarding);
      await kirimPesanTelegram({
        chatId,
        text:
          `🔔 Pengingat harian hari kerja kosong saat ini ${aktif ? "AKTIF" : "NONAKTIF"}.\n\n` +
          `Kirim /pengingat ${aktif ? "off" : "on"} untuk ${aktif ? "mematikannya" : "mengaktifkannya"}.`,
      });
      return NextResponse.json({ ok: true, aksi: "pengingat_status" });
    }

    const status: Record<string, boolean> = rapikanOnboarding(profil?.onboarding);
    if (perintah.mode === "off") status.pengingat_telegram_nonaktif = true;
    else delete status.pengingat_telegram_nonaktif;

    await supabase.from("profiles").update({ onboarding: status }).eq("id", userId);
    await kirimPesanTelegram({
      chatId,
      text:
        perintah.mode === "off"
          ? "🔕 Pengingat harian lewat Telegram dimatikan. Anda dapat menyalakannya lagi kapan saja dengan /pengingat on."
          : "🔔 Pengingat harian lewat Telegram diaktifkan. Bot hanya mengirim pengingat pada hari kerja jika masih ada hari kosong minggu berjalan.",
    });
    return NextResponse.json({ ok: true, aksi: `pengingat_${perintah.mode}` });
  }

  if (perintah.jenis === "status") {
    const [{ data: kredit }, { data: rencanaRows }] = await Promise.all([
      supabase.rpc("telegram_ringkas_kredit", { p_user: userId }),
      supabase
        .from("rencana_skp")
        .select("tahun, rhk(id)")
        .eq("user_id", userId)
        .eq("status", "aktif")
        .order("tahun", { ascending: false })
        .order("created_at", { ascending: false })
        .limit(1),
    ]);
    const rencana = (rencanaRows as { tahun: number; rhk?: unknown[] }[] | null)?.[0] ?? null;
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

  if (perintah.jenis !== "cerita") {
    return NextResponse.json({ ok: true, aksi: perintah.jenis });
  }

  // Cerita kegiatan biasa → jalankan alur Catat & kirim balasan draf + tombol Setujui.
  const slot = ambilSlotRateLimit(BATAS_AI_PENGGUNA, userId);
  if (!slot.ok) {
    await kirimPesanTelegram({ chatId, text: `⏳ ${slot.pesan}` });
    return NextResponse.json({ ok: true, aksi: "cerita_rate_limit" });
  }

  let hasil: Awaited<ReturnType<typeof jalankanCatat>>;
  try {
    hasil = await jalankanCatat({
      supabase,
      userId,
      pesan: perintah.teks,
      gunakanServiceScope: true,
      saluran: "telegram",
    });
  } finally {
    slot.lepas();
  }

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
