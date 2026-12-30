import "server-only";
import { McpServer, ResourceTemplate } from "@modelcontextprotocol/sdk/server/mcp.js";
import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";
import { GalatAI, panggilTerstruktur } from "@/lib/ai/klien";
import { SkemaItemRealisasi, SYSTEM_REALISASI_RHK } from "@/lib/ai/realisasi";
import {
  periksaDrafRencanaAksi,
  SkemaDrafRencanaAksi,
  SYSTEM_RENCANA_AKSI,
} from "@/lib/ai/rencana-aksi";
import { SkemaPetakanLog, SYSTEM_PETAKAN_LOG } from "@/lib/ai/revisi";
import { muatSkill, soul, systemSkill, type NamaSkill } from "@/lib/ai/skill";
import { jalankanCatat } from "@/lib/catat-server";
import { susunCsvLog, type BarisLogCsv } from "@/lib/csv-log";
import { ambilRencanaAktif } from "@/lib/data";
import { BATAS_BUTIR, BATAS_JUMLAH } from "@/lib/ingatan";
import { ambilHariLiburRentang } from "@/lib/libur-server";
import {
  mulaiPeriodeRencana,
  ringkasBulan,
  selBulan,
  statusHari,
  type LogKalender,
} from "@/lib/kalender";
import { konteksPengguna, ambilIngatan } from "@/lib/konteks-pengguna";
import { siapkanKreditAtauTolak } from "@/lib/kredit-server";
import { ambilKunciAiAktif } from "@/lib/kunci-ai-server";
import type { ScopeMcp, StatusAuditMcp } from "@/lib/mcp-token";
import { periksaNarasiRealisasi, rapikanItem } from "@/lib/narasi";
import {
  hariIniJakarta,
  labelPeriode,
  PERIODE,
  PERIODE_SEMUA,
  periodeBerjalan,
  rentangPeriode,
  type PeriodeSemua,
} from "@/lib/periode";
import { saringPemetaan, type LogMenunggu } from "@/lib/petakan-log";
import { BATAS_KARAKTER_PORTAL_BKN, kinerjaHarianAktif, periksaFormatBkn } from "@/lib/portal";
import { amanXml } from "@/lib/privasi";
import { ambilSlotRateLimit, BATAS_AI_PENGGUNA } from "@/lib/rate-limit";
import { siapkanKonteksRealisasi } from "@/lib/realisasi-konteks";
import { tentukanRhkLog } from "@/lib/rhk-log";
import { tahunDari } from "@/lib/tahun";
import { buangIdInternal } from "@/lib/usulan-log";
import { picuWebhookPengguna } from "@/lib/webhook-server";

const DAFTAR_SKILL: NamaSkill[] = [
  "log-harian",
  "realisasi-periode",
  "impor-rencana-skp",
  "petakan-log",
  "revisi-log",
  "revisi-realisasi",
  "revisi-rencana",
  "impor-log",
];

function teksJson(data: unknown) {
  return {
    content: [{ type: "text" as const, text: JSON.stringify(data, null, 2) }],
  };
}

function teksTerstruktur(data: Record<string, unknown>) {
  return {
    content: [{ type: "text" as const, text: JSON.stringify(data, null, 2) }],
    structuredContent: data,
  };
}

function galatTool(pesan: string, statusAudit: StatusAuditMcp = "galat") {
  return {
    isError: true as const,
    content: [{ type: "text" as const, text: pesan }],
    _audit: { status: statusAudit, ringkasan: pesan.slice(0, 180) },
  };
}

function wajibScopeTulis(scope: ScopeMcp) {
  if (scope !== "tulis") {
    return galatTool(
      "Token MCP ini hanya memiliki izin 'baca'. Buat token berizin 'tulis' di /integrasi untuk aksi ini.",
      "ditolak_scope",
    );
  }
  return null;
}

export function buatServerMcp(konteks: {
  supabase: SupabaseClient;
  userId: string;
  scope: ScopeMcp;
  tokenId?: string | null;
  tokenNama?: string | null;
}): McpServer {
  const { supabase, userId, scope, tokenId = null, tokenNama = null } = konteks;

  const server = new McpServer({
    name: "jejak-kinerja",
    version: "1.0.0",
  });

  async function catatAudit(
    tool: string,
    status: StatusAuditMcp,
    durasiMs: number,
    ringkasan?: string | null,
  ): Promise<void> {
    try {
      await supabase.from("mcp_audit_log").insert({
        user_id: userId,
        token_id: tokenId,
        token_nama: tokenNama,
        tool,
        status,
        durasi_ms: Math.max(0, Math.round(durasiMs)),
        ringkasan: ringkasan ? ringkasan.slice(0, 240) : null,
      });
    } catch {
      // Audit log bersifat best-effort, tidak boleh menghentikan balasan MCP.
    }
  }

  function daftarTool<InputSchema extends Record<string, z.ZodTypeAny>>(
    nama: string,
    konfig: {
      title: string;
      description: string;
      inputSchema: InputSchema;
      outputSchema?: Record<string, z.ZodTypeAny>;
      annotations?: { readOnlyHint?: boolean };
    },
    handler: (
      args: z.infer<z.ZodObject<InputSchema>>,
    ) => Promise<{
      content: { type: "text"; text: string }[];
      structuredContent?: Record<string, unknown>;
      isError?: boolean;
      _audit?: { status: StatusAuditMcp; ringkasan?: string };
    }>,
  ) {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    (server.registerTool as any)(nama, konfig, async (args: z.infer<z.ZodObject<InputSchema>>) => {
      const mulai = Date.now();
      try {
        const res = await handler(args);
        const durasi = Date.now() - mulai;
        const status: StatusAuditMcp = res._audit?.status ?? (res.isError ? "galat" : "sukses");
        const ringkasan = res._audit?.ringkasan ?? (res.isError ? res.content[0]?.text?.slice(0, 180) : null);
        void catatAudit(nama, status, durasi, ringkasan);
        return {
          content: res.content,
          ...(!res.isError && res.structuredContent ? { structuredContent: res.structuredContent } : {}),
          ...(res.isError ? { isError: true } : {}),
        };
      } catch (e) {
        const durasi = Date.now() - mulai;
        const pesan = e instanceof Error ? e.message : "Terjadi galat internal pada tool MCP.";
        void catatAudit(nama, "galat", durasi, pesan);
        return {
          isError: true,
          content: [{ type: "text" as const, text: pesan }],
        };
      }
    });
  }

  // ============================================================================
  // 1. RESOURCES (Konteks SOUL, SKILL, Rencana SKP, dan Ingatan)
  // ============================================================================

  server.registerResource(
    "soul",
    "jejak://soul",
    {
      title: "SOUL Jejak Kinerja",
      description: "Identitas asisten, prinsip anti-fabrikasi, dan batas persetujuan manusia.",
      mimeType: "text/markdown",
    },
    async (uri) => ({
      contents: [{ uri: uri.href, mimeType: "text/markdown", text: soul() }],
    }),
  );

  server.registerResource(
    "skill",
    new ResourceTemplate("jejak://skill/{nama}", {
      list: async () => ({
        resources: DAFTAR_SKILL.map((nama) => {
          const s = muatSkill(nama);
          return {
            uri: `jejak://skill/${nama}`,
            name: nama,
            title: `Skill ${nama} (v${s.versi})`,
            description: s.deskripsi,
            mimeType: "text/markdown",
          };
        }),
      }),
    }),
    {
      title: "Skill Prosedur Jejak Kinerja",
      description: "Prosedur baku SKILL.md dan referensi per alur kerja (tanpa SOUL).",
      mimeType: "text/markdown",
    },
    async (uri, { nama }) => {
      const namaStr = String(nama) as NamaSkill;
      if (!DAFTAR_SKILL.includes(namaStr)) {
        throw new Error(`Skill "${namaStr}" tidak dikenal. Pilihan: ${DAFTAR_SKILL.join(", ")}`);
      }
      const s = muatSkill(namaStr);
      const isi = `# Skill: ${s.nama} (v${s.versi})\n> ${s.deskripsi}\n\n${systemSkill(namaStr, { tanpaSoul: true })}`;
      return {
        contents: [{ uri: uri.href, mimeType: "text/markdown", text: isi }],
      };
    },
  );

  server.registerResource(
    "rencana",
    new ResourceTemplate("jejak://rencana/{tahun}", {
      list: async () => {
        const { data } = await supabase
          .from("rencana_skp")
          .select("tahun, periode_evaluasi")
          .eq("user_id", userId)
          .eq("status", "aktif")
          .order("tahun", { ascending: false });
        return {
          resources: (data ?? []).map((r) => ({
            uri: `jejak://rencana/${r.tahun}`,
            name: `rencana-${r.tahun}`,
            title: `Rencana SKP ${r.tahun}`,
            description: `Daftar RHK aktif dan target indikator tahun ${r.tahun}.`,
            mimeType: "application/json",
          })),
        };
      },
    }),
    {
      title: "Rencana SKP & Daftar RHK",
      description: "Daftar RHK aktif, kode, jenis, indikator, dan tautan bukti dukung per tahun.",
      mimeType: "application/json",
    },
    async (uri, { tahun }) => {
      const th = Number(tahun);
      if (!Number.isInteger(th) || th < 2000 || th > 2100) {
        throw new Error("Tahun Rencana SKP harus 2000–2100.");
      }
      const rencana = await ambilRencanaAktif(supabase, th, userId);
      return {
        contents: [{ uri: uri.href, mimeType: "application/json", text: JSON.stringify(rencana ?? null, null, 2) }],
      };
    },
  );

  server.registerResource(
    "ingatan",
    "jejak://ingatan",
    {
      title: "Ingatan Pengguna",
      description: "Daftar fakta dan kebiasaan kerja aktif milik pengguna ASN untuk konsistensi log.",
      mimeType: "application/json",
    },
    async (uri) => {
      const daftar = await ambilIngatan(supabase, userId);
      const aktif = daftar.filter((i) => i.aktif);
      return {
        contents: [{ uri: uri.href, mimeType: "application/json", text: JSON.stringify(aktif, null, 2) }],
      };
    },
  );

  // ============================================================================
  // 2. TOOLS — Baca & Manajemen Data (Tanpa Kredit)
  // ============================================================================

  daftarTool(
    "ambil_rencana_skp",
    {
      title: "Ambil Rencana SKP",
      description: "Membaca Rencana SKP aktif beserta daftar RHK, indikator, dan statistik ringkas untuk tahun tertentu (atau tahun terbaru).",
      inputSchema: {
        tahun: z.number().int().min(2000).max(2100).optional(),
        rencanaId: z.string().uuid().optional(),
        portal: z.enum(["osdm", "bkn"]).optional(),
      },
      outputSchema: {
        ada: z.boolean(),
        rencana: z.record(z.string(), z.unknown()).nullable(),
      },
      annotations: { readOnlyHint: true },
    },
    async ({ tahun, rencanaId, portal }) => {
      const rencana = await ambilRencanaAktif(
        supabase,
        tahun,
        userId,
        rencanaId || portal ? { rencanaId, portal } : undefined,
      );
      if (!rencana) return teksTerstruktur({ ada: false, rencana: null });

      const rhkIds = rencana.rhk.map((r) => r.id);
      const { data: logs } = rhkIds.length
        ? await supabase
            .from("logs")
            .select("rhk_id, kuantitas, tanggal, is_holiday")
            .eq("user_id", userId)
            .in("rhk_id", rhkIds)
        : { data: [] };

      const hitung: Record<string, { totalLogs: number; totalOutput: number }> = {};
      for (const l of logs ?? []) {
        if (!l.rhk_id || l.is_holiday) continue;
        const c = (hitung[l.rhk_id] ??= { totalLogs: 0, totalOutput: 0 });
        c.totalLogs += 1;
        c.totalOutput += Number(l.kuantitas || 0);
      }

      return teksTerstruktur({
        ada: true,
        rencana: {
          ...rencana,
          rhk: rencana.rhk.map((r) => ({
            ...r,
            statistik: hitung[r.id] ?? { totalLogs: 0, totalOutput: 0 },
          })),
        },
      });
    },
  );

  daftarTool(
    "cari_log",
    {
      title: "Cari Log Harian",
      description: "Mencari dan menyaring log kegiatan milik akun berdasarkan tahun, periode TW, kode RHK, kata kunci, atau status menunggu RHK.",
      inputSchema: {
        tahun: z.number().int().min(2000).max(2100).optional(),
        rencanaId: z.string().uuid().optional(),
        portal: z.enum(["osdm", "bkn"]).optional(),
        periode: z.enum(PERIODE_SEMUA).optional(),
        rhkCode: z.string().trim().max(20).optional(),
        kataKunci: z.string().trim().max(100).optional(),
        menungguRhk: z.boolean().optional(),
        batas: z.number().int().min(1).max(200).optional().default(50),
      },
      outputSchema: {
        tahun: z.number().int(),
        rentang: z.object({ mulai: z.string(), akhir: z.string() }),
        total: z.number().int(),
        logs: z.array(z.record(z.string(), z.unknown())),
        catatan: z.string().optional(),
      },
      annotations: { readOnlyHint: true },
    },
    async ({ tahun, rencanaId, portal, periode, rhkCode, kataKunci, menungguRhk, batas }) => {
      const th = tahun ?? tahunDari(hariIniJakarta());
      const { mulai, akhir } = periode ? rentangPeriode(periode, th) : { mulai: `${th}-01-01`, akhir: `${th}-12-31` };

      let rhkIdFilter: string | null = null;
      const rencana = await ambilRencanaAktif(
        supabase,
        th,
        userId,
        rencanaId || portal ? { rencanaId, portal } : undefined,
      );
      const petaRhk = new Map((rencana?.rhk ?? []).map((r) => [r.id, r]));

      if (rhkCode) {
        const cocok = rencana?.rhk.find((r) => r.code.toLowerCase() === rhkCode.toLowerCase());
        if (!cocok) {
          return teksTerstruktur({
            tahun: th,
            rentang: { mulai, akhir },
            total: 0,
            logs: [],
            catatan: `RHK ${rhkCode} tidak ditemukan di tahun ${th}.`,
          });
        }
        rhkIdFilter = cocok.id;
      }

      let q = supabase
        .from("logs")
        .select("id, tanggal, rhk_id, indikator_teks, menunggu_rhk, nama_aktivitas, deskripsi, kuantitas, satuan, dokumen_pendukung, link_bukti, is_holiday, diinput_portal_at")
        .eq("user_id", userId)
        .gte("tanggal", mulai)
        .lte("tanggal", akhir)
        .order("tanggal", { ascending: false })
        .limit(batas);

      if (rhkIdFilter) q = q.eq("rhk_id", rhkIdFilter);
      if (menungguRhk !== undefined) q = q.eq("menunggu_rhk", menungguRhk);
      if (kataKunci) {
        const bersih = kataKunci.replace(/[%_,()]/g, " ").trim();
        if (bersih) {
          q = q.or(`nama_aktivitas.ilike.%${bersih}%,deskripsi.ilike.%${bersih}%`);
        }
      }

      const { data, error } = await q;
      if (error) return galatTool(`Gagal membaca log: ${error.message}`);

      const logs = (data ?? []).map((l) => {
        const r = l.rhk_id ? petaRhk.get(l.rhk_id as string) : null;
        return {
          ...l,
          rhkCode: r?.code ?? null,
          rhkShortTitle: r?.short_title ?? null,
        };
      });

      return teksTerstruktur({ tahun: th, rentang: { mulai, akhir }, total: logs.length, logs });
    },
  );

  daftarTool(
    "ambil_realisasi",
    {
      title: "Ambil Narasi Realisasi",
      description: "Membaca narasi realisasi tersimpan milik akun untuk tahun, periode, atau kode RHK tertentu.",
      inputSchema: {
        tahun: z.number().int().min(2000).max(2100).optional(),
        rencanaId: z.string().uuid().optional(),
        portal: z.enum(["osdm", "bkn"]).optional(),
        periode: z.enum(PERIODE_SEMUA).optional(),
        rhkCode: z.string().trim().max(20).optional(),
      },
      outputSchema: {
        tahun: z.number().int(),
        total: z.number().int(),
        realisasi: z.array(z.record(z.string(), z.unknown())),
      },
      annotations: { readOnlyHint: true },
    },
    async ({ tahun, rencanaId, portal, periode, rhkCode }) => {
      const th = tahun ?? tahunDari(hariIniJakarta());
      const rencana = await ambilRencanaAktif(
        supabase,
        th,
        userId,
        rencanaId || portal ? { rencanaId, portal } : undefined,
      );
      const petaRhk = new Map((rencana?.rhk ?? []).map((r) => [r.id, r]));

      let targetRhkId: string | null = null;
      if (rhkCode) {
        const cocok = rencana?.rhk.find((r) => r.code.toLowerCase() === rhkCode.toLowerCase());
        if (!cocok) return teksTerstruktur({ tahun: th, total: 0, realisasi: [] });
        targetRhkId = cocok.id;
      }

      let q = supabase
        .from("realisasi")
        .select("id, rhk_id, periode, tahun, teks, updated_at")
        .eq("user_id", userId)
        .eq("tahun", th)
        .order("updated_at", { ascending: false });

      if (periode) q = q.eq("periode", periode);
      if (targetRhkId) q = q.eq("rhk_id", targetRhkId);

      const { data, error } = await q;
      if (error) return galatTool(`Gagal membaca realisasi: ${error.message}`);

      const realisasi = (data ?? []).map((row) => {
        const r = petaRhk.get(row.rhk_id as string);
        return {
          id: row.id,
          rhkId: row.rhk_id,
          rhkCode: r?.code ?? null,
          rhkShortTitle: r?.short_title ?? null,
          rhkTitle: r?.title ?? null,
          periode: row.periode,
          tahun: row.tahun,
          teks: row.teks,
          updatedAt: row.updated_at,
        };
      });

      return teksTerstruktur({ tahun: th, total: realisasi.length, realisasi });
    },
  );

  daftarTool(
    "ambil_rencana_aksi",
    {
      title: "Ambil Rencana Aksi",
      description:
        "Membaca butir Rencana Aksi tersimpan milik akun (termasuk kolom Progress Harian bila aktif) berdasarkan tahun, rencanaId/portal, periode, atau kode RHK.",
      inputSchema: {
        tahun: z.number().int().min(2000).max(2100).optional(),
        rencanaId: z.string().uuid().optional(),
        portal: z.enum(["osdm", "bkn"]).optional(),
        periode: z.enum(PERIODE_SEMUA).optional(),
        rhkCode: z.string().trim().max(20).optional(),
      },
      outputSchema: {
        ada: z.boolean(),
        tahun: z.number().int(),
        rencanaId: z.string().nullable(),
        portal: z.string().nullable(),
        total: z.number().int(),
        rencanaAksi: z.array(z.record(z.string(), z.unknown())),
        catatan: z.string().optional(),
      },
      annotations: { readOnlyHint: true },
    },
    async ({ tahun, rencanaId, portal, periode, rhkCode }) => {
      const th = tahun ?? tahunDari(hariIniJakarta());
      const rencana = await ambilRencanaAktif(
        supabase,
        th,
        userId,
        rencanaId || portal ? { rencanaId, portal } : undefined,
      );
      if (!rencana) {
        return teksTerstruktur({
          ada: false,
          tahun: th,
          rencanaId: null,
          portal: null,
          total: 0,
          rencanaAksi: [],
        });
      }

      const petaRhk = new Map(rencana.rhk.map((r) => [r.id, r]));
      let rhkIds = rencana.rhk.map((r) => r.id);
      if (rhkCode) {
        const cocok = rencana.rhk.find((r) => r.code.toLowerCase() === rhkCode.toLowerCase());
        if (!cocok) {
          return teksTerstruktur({
            ada: true,
            tahun: rencana.tahun,
            rencanaId: rencana.id,
            portal: rencana.portal ?? null,
            total: 0,
            rencanaAksi: [],
            catatan: `RHK ${rhkCode} tidak ditemukan pada tahun ${rencana.tahun}.`,
          });
        }
        rhkIds = [cocok.id];
      }

      if (rhkIds.length === 0) {
        return teksTerstruktur({
          ada: true,
          tahun: rencana.tahun,
          rencanaId: rencana.id,
          portal: rencana.portal ?? null,
          total: 0,
          rencanaAksi: [],
        });
      }

      let q = supabase
        .from("rencana_aksi")
        .select(
          "id, rhk_id, indikator_kunci, periode, tahun, urutan, deskripsi, target, is_trajectory, target_angka, target_satuan, eksternal_id, diinput_portal_at",
        )
        .eq("user_id", userId)
        .in("rhk_id", rhkIds)
        .eq("tahun", rencana.tahun)
        .order("urutan", { ascending: true })
        .order("created_at", { ascending: true });
      if (periode) q = q.eq("periode", periode);

      const { data, error } = await q;
      if (error) return galatTool(`Gagal membaca rencana aksi: ${error.message}`);

      const rencanaAksi = (data ?? []).map((row) => ({
        id: row.id as string,
        rhkId: row.rhk_id as string,
        rhkCode: petaRhk.get(row.rhk_id as string)?.code ?? null,
        indikatorKunci: (row.indikator_kunci as string | null) ?? "",
        periode: row.periode as string,
        tahun: Number(row.tahun),
        urutan: Number(row.urutan ?? 1),
        deskripsi: row.deskripsi as string,
        target: (row.target as string | null) ?? "",
        isTrajectory:
          row.is_trajectory === null || row.is_trajectory === undefined
            ? null
            : Boolean(row.is_trajectory),
        targetAngka:
          row.target_angka === null || row.target_angka === undefined
            ? null
            : Number(row.target_angka),
        targetSatuan: (row.target_satuan as string | null) ?? null,
        eksternalId: (row.eksternal_id as string | null) ?? null,
        diinputPortalAt: (row.diinput_portal_at as string | null) ?? null,
      }));

      return teksTerstruktur({
        ada: true,
        tahun: rencana.tahun,
        rencanaId: rencana.id,
        portal: rencana.portal ?? null,
        total: rencanaAksi.length,
        rencanaAksi,
      });
    },
  );

  daftarTool(
    "cek_hari_kosong",
    {
      title: "Cek Hari Kerja Kosong",
      description: "Memeriksa tanggal hari kerja dalam suatu bulan yang belum memiliki catatan log kegiatan.",
      inputSchema: {
        tahun: z.number().int().min(2000).max(2100).optional(),
        rencanaId: z.string().uuid().optional(),
        portal: z.enum(["osdm", "bkn"]).optional(),
        bulan: z.number().int().min(1).max(12),
      },
      outputSchema: {
        tahun: z.number().int(),
        bulan: z.number().int(),
        hariIni: z.string(),
        ringkasan: z.record(z.string(), z.number()),
        tanggalKosong: z.array(z.string()),
      },
      annotations: { readOnlyHint: true },
    },
    async ({ tahun, rencanaId, portal, bulan }) => {
      const hariIni = hariIniJakarta();
      const th = tahun ?? tahunDari(hariIni);
      const sel = selBulan(th, bulan).filter((t): t is string => t !== null);
      const awal = sel[0];
      const akhir = sel[sel.length - 1];

      const [{ data: logs }, libur, aktif] = await Promise.all([
        supabase
          .from("logs")
          .select("tanggal, is_holiday")
          .eq("user_id", userId)
          .gte("tanggal", awal)
          .lte("tanggal", akhir),
        ambilHariLiburRentang(supabase, awal, akhir),
        ambilRencanaAktif(supabase, th, userId, rencanaId || portal ? { rencanaId, portal } : undefined),
      ]);

      const mulaiPeriode = mulaiPeriodeRencana(aktif?.periode, th);
      const daftarLog = (logs ?? []) as LogKalender[];
      const daftarLibur = libur;
      const logPerTanggal = new Map<string, LogKalender[]>();
      for (const item of daftarLog) {
        const list = logPerTanggal.get(item.tanggal);
        if (list) list.push(item);
        else logPerTanggal.set(item.tanggal, [item]);
      }
      const liburPerTanggal = new Map(daftarLibur.map((item) => [item.tanggal, item]));

      const semuaStatus = sel.map((tgl) => ({
        tanggal: tgl,
        status: statusHari(tgl, {
          hariIni,
          mulaiPeriode,
          logs: logPerTanggal.get(tgl) ?? [],
          libur: liburPerTanggal.get(tgl) ?? null,
        }),
      }));

      const ringkasan = ringkasBulan(semuaStatus.map((x) => x.status));
      const tanggalKosong = semuaStatus.filter((x) => x.status === "belum_diisi").map((x) => x.tanggal);

      return teksTerstruktur({ tahun: th, bulan, hariIni, ringkasan, tanggalKosong });
    },
  );

  daftarTool(
    "cek_saldo_kredit",
    {
      title: "Cek Saldo Kredit",
      description: "Memeriksa saldo kredit tersedia, kredit sedang ditahan, dan status kunci API pribadi (BYOK).",
      inputSchema: {},
      outputSchema: {
        saldo: z.number(),
        ditahan: z.number(),
        tersedia: z.number(),
        pernahBeli: z.boolean(),
        memakaiByok: z.boolean(),
        penyediaByok: z.string().nullable(),
      },
      annotations: { readOnlyHint: true },
    },
    async () => {
      const [{ data, error }, byok] = await Promise.all([
        supabase.rpc("telegram_ringkas_kredit", { p_user: userId }),
        ambilKunciAiAktif(supabase, userId),
      ]);
      if (error || !data) return galatTool("Gagal memeriksa saldo kredit.");

      const saldo = Number((data as { saldo?: number }).saldo ?? 0);
      const ditahan = Number((data as { ditahan?: number }).ditahan ?? 0);
      return teksTerstruktur({
        saldo,
        ditahan,
        tersedia: saldo - ditahan,
        pernahBeli: Boolean((data as { pernahBeli?: boolean }).pernahBeli),
        memakaiByok: Boolean(byok),
        penyediaByok: byok?.penyedia ?? null,
      });
    },
  );

  daftarTool(
    "daftar_ingatan",
    {
      title: "Daftar Ingatan",
      description: "Membaca daftar ingatan (preferensi dan fakta kerja) milik pengguna.",
      inputSchema: {
        hanyaAktif: z.boolean().optional().default(true),
      },
      outputSchema: {
        total: z.number().int(),
        ingatan: z.array(z.record(z.string(), z.unknown())),
      },
      annotations: { readOnlyHint: true },
    },
    async ({ hanyaAktif }) => {
      const semua = await ambilIngatan(supabase, userId);
      const hasil = hanyaAktif ? semua.filter((i) => i.aktif) : semua;
      return teksTerstruktur({ total: hasil.length, ingatan: hasil });
    },
  );

  daftarTool(
    "ekspor_csv",
    {
      title: "Ekspor Log CSV",
      description: "Menghasilkan isi CSV log kinerja (format UTF-8 aman spreadsheet) untuk tahun dan triwulan tertentu.",
      inputSchema: {
        tahun: z.number().int().min(2000).max(2100).optional(),
        tw: z.enum(["TW1", "TW2", "TW3", "TW4"]).optional(),
      },
      annotations: { readOnlyHint: true },
    },
    async ({ tahun, tw }) => {
      const th = tahun ?? tahunDari(hariIniJakarta());
      let query = supabase
        .from("logs")
        .select(
          `id, tanggal, nama_aktivitas, deskripsi, kuantitas, satuan, link_bukti, dokumen_pendukung, is_holiday,
           rhk ( code, short_title, title, link_bukti )`,
        )
        .eq("user_id", userId)
        .order("tanggal", { ascending: true });

      if (tw) {
        const { mulai, akhir } = rentangPeriode(tw as PeriodeSemua, th);
        query = query.gte("tanggal", mulai).lte("tanggal", akhir);
      } else {
        query = query.gte("tanggal", `${th}-01-01`).lte("tanggal", `${th}-12-31`);
      }

      const [{ data: logs, error }, { data: profil }] = await Promise.all([
        query,
        supabase.from("profiles").select("folder_drive_utama").eq("id", userId).maybeSingle(),
      ]);

      if (error) return galatTool(`Gagal mengekspor log: ${error.message}`);
      const buffer = susunCsvLog((logs ?? []) as unknown as BarisLogCsv[], profil?.folder_drive_utama ?? null);
      const csv = Buffer.from(buffer).toString("utf8");
      return {
        content: [{ type: "text" as const, text: csv }],
      };
    },
  );

  // ============================================================================
  // 3. TOOLS — Mutasi & Pemrosesan AI Server (Wajib Scope 'tulis')
  // ============================================================================

  daftarTool(
    "simpan_ingatan",
    {
      title: "Simpan Ingatan",
      description: "Menyimpan satu butir ingatan baru (fakta berulang, mata kuliah, kode RHK langganan) untuk pengguna setelah disetujui langsung (mewajibkan konfirmasiPengguna = true).",
      inputSchema: {
        konfirmasiPengguna: z.literal(true),
        ringkasanPersetujuan: z.string().trim().min(3).max(300),
        isi: z.string().trim().min(3).max(BATAS_BUTIR),
        berlakuSampai: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable().optional(),
      },
      outputSchema: {
        ok: z.boolean(),
        ingatan: z.record(z.string(), z.unknown()),
        persetujuan: z.string(),
      },
      annotations: { readOnlyHint: false },
    },
    async ({ isi, berlakuSampai, ringkasanPersetujuan }) => {
      const tolakScope = wajibScopeTulis(scope);
      if (tolakScope) return tolakScope;

      const skema = z.object({
        isi: z.string().trim().min(3).max(BATAS_BUTIR),
        berlakuSampai: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable().optional(),
      });
      const valid = skema.safeParse({ isi, berlakuSampai: berlakuSampai ?? null });
      if (!valid.success) return galatTool(valid.error.issues[0]?.message ?? "Isian ingatan tidak valid.");

      const { count } = await supabase
        .from("ingatan")
        .select("id", { count: "exact", head: true })
        .eq("user_id", userId);
      if ((count ?? 0) >= BATAS_JUMLAH) {
        return galatTool(`Ingatan sudah penuh (${BATAS_JUMLAH} butir). Hapus yang tidak perlu di Pengaturan.`);
      }

      const { data, error } = await supabase
        .from("ingatan")
        .upsert(
          {
            user_id: userId,
            jenis: "pengguna",
            isi: valid.data.isi,
            berlaku_sampai: valid.data.berlakuSampai ?? null,
            sumber: "manual",
            aktif: true,
          },
          { onConflict: "user_id,isi" },
        )
        .select("id, isi, berlaku_sampai")
        .single();

      if (error || !data) return galatTool("Gagal menyimpan ingatan.");
      return teksTerstruktur({ ok: true, ingatan: data, persetujuan: ringkasanPersetujuan });
    },
  );

  daftarTool(
    "susun_draf_log",
    {
      title: "Susun Draf Log (AI Server)",
      description: "Memanggil AI server Jejak Kinerja untuk menyusun draf log dari cerita kegiatan harian (memotong kredit). Draf tidak langsung disimpan ke database; wajib diperiksa dan disetujui manusia lalu disimpan lewat simpan_log_terverifikasi.",
      inputSchema: {
        pesan: z.string().trim().min(2).max(8000),
      },
      annotations: { readOnlyHint: false },
    },
    async ({ pesan }) => {
      const tolakScope = wajibScopeTulis(scope);
      if (tolakScope) return tolakScope;

      const slot = ambilSlotRateLimit(BATAS_AI_PENGGUNA, userId);
      if (!slot.ok) return galatTool(slot.pesan);

      try {
        const hasil = await jalankanCatat({
          supabase,
          userId,
          pesan,
          gunakanServiceScope: true,
          saluran: "mcp",
        });

        if (!hasil.ok) return galatTool(hasil.galat);
        return teksJson({
          pesanId: hasil.pesanId ?? null,
          tanpaKuota: Boolean(hasil.tanpaKuota),
          draf: hasil.draf,
          catatanPersetujuan:
            "Draf belum disimpan ke tabel logs. Tampilkan entri draf kepada pengguna untuk disetujui, lalu panggil simpan_log_terverifikasi.",
        });
      } finally {
        slot.lepas();
      }
    },
  );

  daftarTool(
    "susun_realisasi_ai",
    {
      title: "Susun Draf Realisasi RHK (AI Server)",
      description: "Memanggil AI server Jejak Kinerja untuk menyusun draf narasi realisasi satu RHK pada suatu periode (memotong kredit). Draf tidak otomatis tersimpan; gunakan simpan_realisasi_terverifikasi setelah disetujui pengguna.",
      inputSchema: {
        periode: z.enum(PERIODE_SEMUA),
        rhkCode: z.string().trim().min(1).max(20),
        tahun: z.number().int().min(2000).max(2100).optional(),
        rencanaId: z.string().uuid().optional(),
        portal: z.enum(["osdm", "bkn"]).optional(),
      },
      annotations: { readOnlyHint: false },
    },
    async ({ periode, rhkCode, tahun, rencanaId, portal }) => {
      const tolakScope = wajibScopeTulis(scope);
      if (tolakScope) return tolakScope;

      const hariIni = hariIniJakarta();
      const th = tahun ?? tahunDari(hariIni);
      const rencana = await ambilRencanaAktif(
        supabase,
        th,
        userId,
        rencanaId || portal ? { rencanaId, portal } : undefined,
      );
      if (!rencana) return galatTool(`Belum ada Rencana SKP aktif untuk tahun ${th}.`);

      const targetRhk = rencana.rhk.find((r) => r.code.toLowerCase() === rhkCode.toLowerCase());
      if (!targetRhk) return galatTool(`RHK ${rhkCode} tidak ditemukan pada tahun ${th}.`);

      const { mulai, akhir } = rentangPeriode(periode, rencana.tahun);
      if (hariIni < mulai) return galatTool("Periode ini belum dimulai.");

      const berjalan = periodeBerjalan(periode, rencana.tahun, hariIni);
      const batasAkhir = berjalan ? hariIni : akhir;

      const bahan = await siapkanKonteksRealisasi({
        supabase,
        rencana,
        targetRhk,
        periode,
        mulai,
        batasAkhir,
        berjalan,
        hariIni,
        userId,
      });

      if (bahan.jenis === "langsung") {
        return teksJson({ item: bahan.item, berjalan, tahun: rencana.tahun, rhkId: targetRhk.id });
      }

      const slot = ambilSlotRateLimit(BATAS_AI_PENGGUNA, userId);
      if (!slot.ok) return galatTool(slot.pesan);

      try {
        const permintaanId = crypto.randomUUID();
        const kredit = await siapkanKreditAtauTolak(supabase, "realisasi", permintaanId, userId);
        if (!kredit.ok) {
          const jsonTolak = (await kredit.response.json().catch(() => ({}))) as { galat?: string };
          return galatTool(jsonTolak.galat ?? "Kredit tidak mencukupi.");
        }

        const item = await panggilTerstruktur({
          fitur: "realisasi",
          saluran: "mcp",
          system: SYSTEM_REALISASI_RHK,
          konten: [{ type: "text", text: bahan.konteks }],
          skema: SkemaItemRealisasi,
          supabase,
          userId,
          permintaanId,
          periode,
          kunciAktifTerikat: kredit.kunciAktif,
          periksa: (d) => periksaNarasiRealisasi(d, { rhkCode: targetRhk.code, jumlahLog: bahan.jumlahLog }),
        });
        const rapi = rapikanItem(item, targetRhk.code);
        if (bahan.alasanNonaktif) {
          rapi.peringatan = [
            ...rapi.peringatan,
            `RHK ini ditandai tidak aktif di ${periode} ("${bahan.alasanNonaktif}"), tetapi ada ${bahan.jumlahLog} log.`,
          ];
        }
        return teksJson({ item: rapi, berjalan, tahun: rencana.tahun, rhkId: targetRhk.id });
      } catch (e) {
        return galatTool(e instanceof GalatAI ? e.message : "Narasi realisasi belum bisa disusun.");
      } finally {
        slot.lepas();
      }
    },
  );

  daftarTool(
    "susun_draf_rencana_aksi",
    {
      title: "Susun Draf Rencana Aksi (AI Server)",
      description:
        "Memanggil AI server Jejak Kinerja untuk menyusun draf butir Rencana Aksi satu RHK pada suatu periode (memotong kredit fitur rencana_aksi). Tidak otomatis menyimpan ke DB; gunakan simpan_rencana_aksi_terverifikasi setelah disetujui pengguna.",
      inputSchema: {
        rhkCode: z.string().trim().min(1).max(20),
        periode: z.enum(PERIODE_SEMUA),
        tahun: z.number().int().min(2000).max(2100).optional(),
        rencanaId: z.string().uuid().optional(),
        portal: z.enum(["osdm", "bkn"]).optional(),
        indikatorKunci: z.string().trim().max(120).optional(),
      },
      annotations: { readOnlyHint: false },
    },
    async ({ rhkCode, periode, tahun, rencanaId, portal, indikatorKunci }) => {
      const tolakScope = wajibScopeTulis(scope);
      if (tolakScope) return tolakScope;

      const hariIni = hariIniJakarta();
      const th = tahun ?? tahunDari(hariIni);
      const rencana = await ambilRencanaAktif(
        supabase,
        th,
        userId,
        rencanaId || portal ? { rencanaId, portal } : undefined,
      );
      if (!rencana) return galatTool(`Belum ada Rencana SKP aktif untuk tahun ${th}.`);
      if (rencana.portal !== "bkn" && !(PERIODE as readonly string[]).includes(periode)) {
        return galatTool("Periode ini hanya berlaku untuk Rencana SKP e-Kinerja BKN.");
      }

      const targetRhk = rencana.rhk.find((r) => r.code.toLowerCase() === rhkCode.toLowerCase());
      if (!targetRhk) return galatTool(`RHK ${rhkCode} tidak ditemukan pada tahun ${rencana.tahun}.`);

      const { mulai, akhir } = rentangPeriode(periode, rencana.tahun);
      if (hariIni < mulai) return galatTool("Periode ini belum dimulai.");

      const { data: riwayat } = await supabase
        .from("rencana_aksi")
        .select("periode, indikator_kunci, deskripsi, target")
        .eq("rhk_id", targetRhk.id)
        .eq("tahun", rencana.tahun)
        .neq("periode", periode)
        .order("periode", { ascending: true })
        .limit(30);

      const konteksStr = [
        `<portal>${rencana.portal === "bkn" ? "bkn" : "osdm"}</portal>`,
        `<periode kunci="${periode}" label="${labelPeriode(periode)}">Rentang: ${mulai} s.d. ${akhir}</periode>`,
        `<tahun>${rencana.tahun}</tahun>`,
        `<pendekatan>${amanXml(rencana.pendekatan ?? "-")}</pendekatan>`,
        `<indikator_kunci>${amanXml(indikatorKunci ?? "")}</indikator_kunci>`,
        `<rhk code="${amanXml(targetRhk.code)}" jenis="${targetRhk.jenis}">`,
        `Judul: ${amanXml(targetRhk.title)}`,
        `Target tahunan: ${amanXml(targetRhk.target_deskripsi ?? "-")}`,
        `Indikator IKI: ${amanXml(JSON.stringify(targetRhk.indikator_terstruktur ?? targetRhk.indikator))}`,
        `Riwayat rencana aksi periode lain: ${
          riwayat?.length
            ? amanXml(
                riwayat
                  .map((r) => `[${r.periode}] ${r.deskripsi}${r.target ? ` (target: ${r.target})` : ""}`)
                  .join(" || "),
              )
            : "-"
        }`,
        `</rhk>`,
      ].join("\n");

      const slot = ambilSlotRateLimit(BATAS_AI_PENGGUNA, userId);
      if (!slot.ok) return galatTool(slot.pesan);

      try {
        const permintaanId = crypto.randomUUID();
        const kredit = await siapkanKreditAtauTolak(supabase, "rencana_aksi", permintaanId, userId);
        if (!kredit.ok) {
          const jsonTolak = (await kredit.response.json().catch(() => ({}))) as { galat?: string };
          return galatTool(jsonTolak.galat ?? "Kredit tidak mencukupi.");
        }

        const draf = await panggilTerstruktur({
          fitur: "rencana_aksi",
          saluran: "mcp",
          system: SYSTEM_RENCANA_AKSI,
          konten: [{ type: "text", text: konteksStr }],
          skema: SkemaDrafRencanaAksi,
          supabase,
          userId,
          permintaanId,
          periode,
          kunciAktifTerikat: kredit.kunciAktif,
          periksa: (d) => periksaDrafRencanaAksi(d, { rhkCode: targetRhk.code }),
        });

        const rapi = {
          ...draf,
          rhkCode: targetRhk.code,
          butir: draf.butir.map((b) => ({
            indikatorKunci: (b.indikatorKunci || indikatorKunci || "").trim(),
            deskripsi: b.deskripsi.trim().slice(0, BATAS_KARAKTER_PORTAL_BKN.rencanaAksi),
            target: b.target.trim().slice(0, BATAS_KARAKTER_PORTAL_BKN.targetRencanaAksi),
          })),
        };
        return teksJson({ draf: rapi, tahun: rencana.tahun, periode, rhkId: targetRhk.id });
      } catch (e) {
        return galatTool(
          e instanceof GalatAI ? e.message : "Draf rencana aksi belum bisa disusun. Coba ulangi beberapa saat lagi.",
        );
      } finally {
        slot.lepas();
      }
    },
  );

  daftarTool(
    "usulkan_pemetaan_rhk",
    {
      title: "Usulkan Pemetaan RHK (AI Server)",
      description: "Memanggil AI server Jejak Kinerja untuk mengusulkan RHK pada log yang masih menunggu RHK atau belum terpetakan (memotong kredit; hanya usulan, tidak langsung mengubah log).",
      inputSchema: {
        tahun: z.number().int().min(2000).max(2100),
        rencanaId: z.string().uuid().optional(),
        portal: z.enum(["osdm", "bkn"]).optional(),
        bulan: z.number().int().min(1).max(12).optional(),
        logIds: z.array(z.string().uuid()).min(1).max(150).optional(),
        hanyaMenunggu: z.boolean().optional().default(true),
      },
      annotations: { readOnlyHint: false },
    },
    async ({ tahun, rencanaId, portal, bulan, logIds, hanyaMenunggu }) => {
      const tolakScope = wajibScopeTulis(scope);
      if (tolakScope) return tolakScope;

      const rencana = await ambilRencanaAktif(
        supabase,
        tahun,
        userId,
        rencanaId || portal ? { rencanaId, portal } : undefined,
      );
      if (!rencana?.rhk.length) return galatTool(`Rencana SKP ${tahun} belum ada.`);

      const mulai = bulan ? `${tahun}-${String(bulan).padStart(2, "0")}-01` : `${tahun}-01-01`;
      const akhirHari = bulan ? new Date(Date.UTC(tahun, bulan, 0)).getUTCDate() : 31;
      const akhir = bulan
        ? `${tahun}-${String(bulan).padStart(2, "0")}-${String(akhirHari).padStart(2, "0")}`
        : `${tahun}-12-31`;

      let kueri = supabase
        .from("logs")
        .select("id, tanggal, nama_aktivitas, deskripsi, kuantitas, satuan")
        .eq("user_id", userId)
        .eq("is_holiday", false)
        .gte("tanggal", mulai)
        .lte("tanggal", akhir)
        .order("tanggal")
        .limit(150);

      if (logIds?.length) kueri = kueri.in("id", logIds);
      else if (hanyaMenunggu) kueri = kueri.eq("menunggu_rhk", true);

      const { data } = await kueri;
      const logs = (data ?? []) as LogMenunggu[];
      if (!logs.length) return teksJson({ usulan: {} });

      const konteksStr = [
        `<rhk_aktif tahun="${tahun}">`,
        ...rencana.rhk.map(
          (r) => `${r.code} | ${r.short_title ?? "-"} | ${r.title} | satuan bawaan: ${r.default_satuan ?? "-"}`,
        ),
        `</rhk_aktif>`,
        `<log_menunggu>`,
        ...logs.map((l) =>
          amanXml(
            `${l.id} | ${l.tanggal} | ${l.nama_aktivitas} | ${l.deskripsi} | ${l.kuantitas ?? "-"} ${l.satuan ?? ""}`,
          ),
        ),
        `</log_menunggu>`,
      ].join("\n");

      const slot = ambilSlotRateLimit(BATAS_AI_PENGGUNA, userId);
      if (!slot.ok) return galatTool(slot.pesan);

      try {
        const p = await konteksPengguna(supabase, userId, "petakan-log");
        const permintaanId = crypto.randomUUID();
        const kredit = await siapkanKreditAtauTolak(supabase, "petakan_log", permintaanId, userId);
        if (!kredit.ok) {
          const jsonTolak = (await kredit.response.json().catch(() => ({}))) as { galat?: string };
          return galatTool(jsonTolak.galat ?? "Kredit tidak mencukupi.");
        }

        const hasil = await panggilTerstruktur({
          permintaanId,
          fitur: "log",
          fiturCatat: "petakan_log",
          saluran: "mcp",
          system: SYSTEM_PETAKAN_LOG,
          konten: [{ type: "text", text: `${p.teks}\n${konteksStr}` }],
          skema: SkemaPetakanLog,
          supabase,
          userId,
          kunciAktifTerikat: kredit.kunciAktif,
        });
        const usulan = saringPemetaan(hasil.pemetaan, logs, rencana.rhk);
        for (const u of Object.values(usulan)) u.alasan = buangIdInternal(u.alasan);
        return teksJson({ usulan });
      } catch (e) {
        return galatTool(e instanceof GalatAI ? e.message : "Usulan pemetaan RHK belum bisa disusun.");
      } finally {
        slot.lepas();
      }
    },
  );

  // ============================================================================
  // 4. TOOLS — Simpan Terverifikasi (Patuh SOUL.md: Wajib Persetujuan Manusia)
  // ============================================================================

  daftarTool(
    "simpan_log_terverifikasi",
    {
      title: "Simpan Log Terverifikasi",
      description: "Menyimpan satu log kegiatan harian ke database setelah diperiksa dan disetujui langsung oleh pengguna (mewajibkan konfirmasiPengguna = true). Mendukung idempotencyKey agar pemanggilan ulang jaringan tidak menggandakan log.",
      inputSchema: {
        konfirmasiPengguna: z.literal(true),
        ringkasanPersetujuan: z.string().trim().min(3).max(300),
        tanggal: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
        rhkId: z.string().uuid().nullable().optional(),
        rhkCode: z.string().trim().max(20).nullable().optional(),
        rencanaId: z.string().uuid().optional(),
        portal: z.enum(["osdm", "bkn"]).optional(),
        indikatorTeks: z.string().trim().max(500).nullable().optional(),
        namaAktivitas: z.string().trim().min(1).max(300),
        deskripsi: z.string().trim().min(10).max(4000),
        kuantitas: z.number().nullable().optional().default(1),
        satuan: z.string().trim().max(100).nullable().optional().default("Kegiatan"),
        dokumenPendukung: z.array(z.string().trim().min(1).max(300)).max(30).optional().default([]),
        linkBukti: z.string().trim().url().startsWith("https://").max(500).nullable().optional(),
        isHoliday: z.boolean().optional().default(false),
        pesanId: z.string().uuid().optional(),
        indeks: z.number().int().min(0).optional(),
        idempotencyKey: z.string().trim().min(4).max(120).optional(),
      },
      outputSchema: {
        ok: z.boolean(),
        duplikat: z.boolean().optional(),
        log: z.record(z.string(), z.unknown()).optional(),
        logId: z.string().optional(),
        persetujuan: z.string(),
      },
      annotations: { readOnlyHint: false },
    },
    async (args) => {
      const tolakScope = wajibScopeTulis(scope);
      if (tolakScope) return tolakScope;

      if (args.idempotencyKey) {
        const { data: sudahAda } = await supabase
          .from("logs")
          .select("id, tanggal, rhk_id, menunggu_rhk, nama_aktivitas")
          .eq("user_id", userId)
          .eq("idempotency_key", args.idempotencyKey)
          .maybeSingle();
        if (sudahAda) {
          return {
            ...teksTerstruktur({ ok: true, duplikat: true, log: sudahAda, persetujuan: args.ringkasanPersetujuan }),
            _audit: { status: "duplikat" as const, ringkasan: `Idempotency: ${args.idempotencyKey}` },
          };
        }
      }

      type DrafChatMcp = {
        entri?: { tanggal?: string; namaAktivitas?: string; isHoliday?: boolean }[];
        tersimpan?: Record<number, string>;
      } & Record<string, unknown>;
      let drafChatSebelumnya: DrafChatMcp | null = null;
      if (args.pesanId !== undefined || args.indeks !== undefined) {
        if (args.pesanId === undefined || args.indeks === undefined) {
          return galatTool("Sertakan pesanId dan indeks bersama-sama bila merujuk draf.");
        }
        const { data: pesan } = await supabase
          .from("chat_messages")
          .select("draf")
          .eq("id", args.pesanId)
          .eq("user_id", userId)
          .maybeSingle();
        drafChatSebelumnya = (pesan?.draf as DrafChatMcp | null) ?? null;
        const entriDraf = drafChatSebelumnya?.entri?.[args.indeks];
        if (!entriDraf) {
          return galatTool("Draf atau indeks entri tidak ditemukan pada akun pengguna.");
        }
        const idTersimpan = drafChatSebelumnya?.tersimpan?.[args.indeks];
        if (idTersimpan) {
          return {
            ...teksTerstruktur({
              ok: true,
              duplikat: true,
              logId: idTersimpan,
              persetujuan: args.ringkasanPersetujuan,
            }),
            _audit: { status: "duplikat" as const, ringkasan: `Draf chat sudah tersimpan: ${idTersimpan}` },
          };
        }
      }

      let targetRhkId = args.rhkId ?? null;
      if (!targetRhkId && args.rhkCode && !args.isHoliday) {
        const rencana = await ambilRencanaAktif(
          supabase,
          tahunDari(args.tanggal),
          userId,
          args.rencanaId || args.portal ? { rencanaId: args.rencanaId, portal: args.portal } : undefined,
        );
        const cocok = rencana?.rhk.find((r) => r.code.toLowerCase() === args.rhkCode?.toLowerCase());
        if (!cocok) {
          return galatTool(`RHK ${args.rhkCode} tidak ditemukan pada Rencana SKP tahun ${tahunDari(args.tanggal)}.`);
        }
        targetRhkId = cocok.id;
      }

      const rhk = await tentukanRhkLog(
        supabase,
        { tanggal: args.tanggal, rhkId: targetRhkId, isHoliday: args.isHoliday },
        userId,
      );
      if (!rhk.ok) return galatTool(rhk.galat);

      const { data: log, error } = await supabase
        .from("logs")
        .insert({
          user_id: userId,
          rhk_id: rhk.rhkId,
          indikator_teks: args.isHoliday ? null : args.indikatorTeks || null,
          menunggu_rhk: rhk.menunggu,
          tanggal: args.tanggal,
          nama_aktivitas: args.namaAktivitas,
          deskripsi: args.deskripsi,
          kuantitas: args.isHoliday ? null : args.kuantitas,
          satuan: args.isHoliday ? null : args.satuan,
          dokumen_pendukung: args.dokumenPendukung,
          link_bukti: args.isHoliday ? null : args.linkBukti ?? null,
          is_holiday: args.isHoliday,
          sumber_chat_id: args.pesanId ?? null,
          idempotency_key: args.idempotencyKey ?? null,
        })
        .select("id, tanggal, rhk_id, menunggu_rhk, nama_aktivitas")
        .single();

      if (error?.code === "23505" && args.idempotencyKey) {
        const { data: ulangAda } = await supabase
          .from("logs")
          .select("id, tanggal, rhk_id, menunggu_rhk, nama_aktivitas")
          .eq("user_id", userId)
          .eq("idempotency_key", args.idempotencyKey)
          .maybeSingle();
        if (ulangAda) {
          return {
            ...teksTerstruktur({ ok: true, duplikat: true, log: ulangAda, persetujuan: args.ringkasanPersetujuan }),
            _audit: { status: "duplikat" as const, ringkasan: `Race idempotency: ${args.idempotencyKey}` },
          };
        }
      }

      if (error || !log) return galatTool("Gagal menyimpan log ke database.");

      if (args.pesanId !== undefined && args.indeks !== undefined && drafChatSebelumnya) {
        drafChatSebelumnya.tersimpan = {
          ...(drafChatSebelumnya.tersimpan ?? {}),
          [args.indeks]: log.id as string,
        };
        await supabase
          .from("chat_messages")
          .update({ draf: drafChatSebelumnya })
          .eq("id", args.pesanId)
          .eq("user_id", userId);
      }

      void picuWebhookPengguna({
        userId,
        event: "log.tersimpan",
        payload: {
          logId: log.id,
          tanggal: log.tanggal,
          rhkId: log.rhk_id,
          menungguRhk: log.menunggu_rhk,
          namaAktivitas: log.nama_aktivitas,
          kuantitas: args.isHoliday ? null : args.kuantitas,
          satuan: args.isHoliday ? null : args.satuan,
          isHoliday: args.isHoliday,
          saluran: "mcp",
        },
        ringkasan: `${String(log.tanggal)} · ${String(log.nama_aktivitas)}`,
      });

      return teksTerstruktur({ ok: true, log, persetujuan: args.ringkasanPersetujuan });
    },
  );

  daftarTool(
    "ubah_log_terverifikasi",
    {
      title: "Ubah Log Terverifikasi",
      description: "Memperbarui satu log kegiatan tersimpan milik pengguna setelah disetujui langsung oleh pengguna (mewajibkan konfirmasiPengguna = true).",
      inputSchema: {
        konfirmasiPengguna: z.literal(true),
        ringkasanPersetujuan: z.string().trim().min(3).max(300),
        logId: z.string().uuid(),
        tanggal: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
        rhkId: z.string().uuid().nullable().optional(),
        rhkCode: z.string().trim().max(20).nullable().optional(),
        rencanaId: z.string().uuid().optional(),
        portal: z.enum(["osdm", "bkn"]).optional(),
        namaAktivitas: z.string().trim().min(1).max(300).optional(),
        indikatorTeks: z.string().trim().max(500).nullable().optional(),
        deskripsi: z.string().trim().min(10).max(4000).optional(),
        kuantitas: z.number().nullable().optional(),
        satuan: z.string().trim().max(100).nullable().optional(),
        dokumenPendukung: z.array(z.string().trim().min(1).max(300)).max(30).optional(),
        linkBukti: z.string().trim().url().startsWith("https://").max(500).nullable().optional(),
        isHoliday: z.boolean().optional(),
      },
      outputSchema: {
        ok: z.boolean(),
        log: z.record(z.string(), z.unknown()),
        persetujuan: z.string(),
      },
      annotations: { readOnlyHint: false },
    },
    async (args) => {
      const tolakScope = wajibScopeTulis(scope);
      if (tolakScope) return tolakScope;

      const { data: lama } = await supabase
        .from("logs")
        .select("id, tanggal, rhk_id, indikator_teks, menunggu_rhk, nama_aktivitas, deskripsi, kuantitas, satuan, dokumen_pendukung, link_bukti, is_holiday")
        .eq("id", args.logId)
        .eq("user_id", userId)
        .maybeSingle();

      if (!lama) return galatTool("Log tidak ditemukan pada akun pengguna.");

      const tanggalEfektif = args.tanggal ?? (lama.tanggal as string);
      const isHolidayEfektif = args.isHoliday ?? Boolean(lama.is_holiday);

      const pembaruan: Record<string, unknown> = {};
      if (args.tanggal !== undefined) pembaruan.tanggal = args.tanggal;
      if (args.namaAktivitas !== undefined) pembaruan.nama_aktivitas = args.namaAktivitas;
      if (args.deskripsi !== undefined) pembaruan.deskripsi = args.deskripsi;
      if (args.dokumenPendukung !== undefined) pembaruan.dokumen_pendukung = args.dokumenPendukung;
      if (args.isHoliday !== undefined) pembaruan.is_holiday = args.isHoliday;

      if (isHolidayEfektif) {
        pembaruan.indikator_teks = null;
        pembaruan.kuantitas = null;
        pembaruan.satuan = null;
        pembaruan.link_bukti = null;
      } else {
        if (args.indikatorTeks !== undefined) pembaruan.indikator_teks = args.indikatorTeks || null;
        if (args.kuantitas !== undefined) pembaruan.kuantitas = args.kuantitas;
        if (args.satuan !== undefined) pembaruan.satuan = args.satuan;
        if (args.linkBukti !== undefined) pembaruan.link_bukti = args.linkBukti ?? null;
      }

      const ubahRhk =
        args.rhkId !== undefined ||
        args.rhkCode !== undefined ||
        args.tanggal !== undefined ||
        args.isHoliday !== undefined;

      if (ubahRhk) {
        let targetRhkId = args.rhkId !== undefined ? args.rhkId : (lama.rhk_id as string | null);
        if (args.rhkCode !== undefined) {
          if (args.rhkCode && !isHolidayEfektif) {
            const rencana = await ambilRencanaAktif(
              supabase,
              tahunDari(tanggalEfektif),
              userId,
              args.rencanaId || args.portal ? { rencanaId: args.rencanaId, portal: args.portal } : undefined,
            );
            const cocok = rencana?.rhk.find((r) => r.code.toLowerCase() === args.rhkCode?.toLowerCase());
            if (!cocok) {
              return galatTool(`RHK ${args.rhkCode} tidak ditemukan pada Rencana SKP tahun ${tahunDari(tanggalEfektif)}.`);
            }
            targetRhkId = cocok.id;
          } else {
            targetRhkId = null;
          }
        }
        const rhk = await tentukanRhkLog(
          supabase,
          { tanggal: tanggalEfektif, rhkId: targetRhkId, isHoliday: isHolidayEfektif },
          userId,
        );
        if (!rhk.ok) return galatTool(rhk.galat);
        pembaruan.rhk_id = rhk.rhkId;
        pembaruan.menunggu_rhk = rhk.menunggu;
      }

      if (Object.keys(pembaruan).length === 0) {
        return galatTool("Tidak ada perubahan kolom log yang dikirimkan.");
      }

      const { data: logBaru, error } = await supabase
        .from("logs")
        .update(pembaruan)
        .eq("id", args.logId)
        .eq("user_id", userId)
        .select("id, tanggal, rhk_id, menunggu_rhk, nama_aktivitas, kuantitas, satuan")
        .single();

      if (error || !logBaru) return galatTool("Gagal memperbarui log di database.");

      void picuWebhookPengguna({
        userId,
        event: "log.diperbarui",
        payload: {
          logId: logBaru.id,
          tanggal: logBaru.tanggal,
          rhkId: logBaru.rhk_id,
          menungguRhk: logBaru.menunggu_rhk,
          namaAktivitas: logBaru.nama_aktivitas,
          kuantitas: logBaru.kuantitas,
          satuan: logBaru.satuan,
          saluran: "mcp",
        },
        ringkasan: `${String(logBaru.tanggal)} · ${String(logBaru.nama_aktivitas)}`,
      });

      return teksTerstruktur({ ok: true, log: logBaru, persetujuan: args.ringkasanPersetujuan });
    },
  );

  daftarTool(
    "simpan_realisasi_terverifikasi",
    {
      title: "Simpan Realisasi Terverifikasi",
      description:
        "Menyimpan atau memperbarui narasi realisasi satu RHK pada suatu periode setelah disetujui langsung oleh pengguna (mewajibkan konfirmasiPengguna = true). Untuk SKP e-Kinerja BKN, teks maksimal 45 karakter dan mendukung indikatorKunci serta sumberData opsional (maksimal 255 karakter).",
      inputSchema: {
        konfirmasiPengguna: z.literal(true),
        ringkasanPersetujuan: z.string().trim().min(3).max(300),
        rhkId: z.string().uuid().optional(),
        rhkCode: z.string().trim().max(20).optional(),
        rencanaId: z.string().uuid().optional(),
        portal: z.enum(["osdm", "bkn"]).optional(),
        indikatorKunci: z.string().trim().max(120).optional().default(""),
        periode: z.enum(PERIODE_SEMUA),
        tahun: z.number().int().min(2000).max(2100),
        teks: z.string().max(10000),
        sumberData: z.string().trim().max(BATAS_KARAKTER_PORTAL_BKN.sumberData).nullable().optional(),
      },
      outputSchema: {
        ok: z.boolean(),
        rhkId: z.string(),
        periode: z.string(),
        tahun: z.number().int(),
      },
      annotations: { readOnlyHint: false },
    },
    async (args) => {
      const tolakScope = wajibScopeTulis(scope);
      if (tolakScope) return tolakScope;

      let targetRhkId = args.rhkId ?? null;
      if (!targetRhkId && args.rhkCode) {
        const rencana = await ambilRencanaAktif(
          supabase,
          args.tahun,
          userId,
          args.rencanaId || args.portal ? { rencanaId: args.rencanaId, portal: args.portal } : undefined,
        );
        const cocok = rencana?.rhk.find((r) => r.code.toLowerCase() === args.rhkCode?.toLowerCase());
        if (cocok) targetRhkId = cocok.id;
      }
      if (!targetRhkId) return galatTool("Sertakan rhkId atau rhkCode yang sah untuk tahun tersebut.");

      const { data: rhk } = await supabase
        .from("rhk")
        .select("id, rencana_skp(portal)")
        .eq("id", targetRhkId)
        .eq("user_id", userId)
        .maybeSingle();
      if (!rhk) return galatTool("RHK tidak ditemukan pada akun pengguna.");

      const relPortal = (rhk as { rencana_skp?: { portal?: string } | { portal?: string }[] }).rencana_skp;
      const metaPortal = Array.isArray(relPortal) ? relPortal[0] : relPortal;
      const portalRhk = metaPortal?.portal === "bkn" ? "bkn" : "osdm";
      if (portalRhk !== "bkn" && !(PERIODE as readonly string[]).includes(args.periode)) {
        return galatTool("Periode ini hanya berlaku untuk Rencana SKP e-Kinerja BKN.");
      }
      if (portalRhk === "bkn" && args.teks.length > BATAS_KARAKTER_PORTAL_BKN.realisasi) {
        return galatTool(
          `Realisasi e-Kinerja BKN maksimal ${BATAS_KARAKTER_PORTAL_BKN.realisasi} karakter (ditemukan ${args.teks.length} karakter).`,
        );
      }

      const { error } = await supabase.from("realisasi").upsert(
        {
          user_id: userId,
          rhk_id: targetRhkId,
          indikator_kunci: args.indikatorKunci ?? "",
          periode: args.periode,
          tahun: args.tahun,
          teks: args.teks,
          ...(args.sumberData !== undefined ? { sumber_data: args.sumberData } : {}),
        },
        { onConflict: "rhk_id,indikator_kunci,periode,tahun" },
      );

      if (error) return galatTool("Gagal menyimpan narasi realisasi.");

      void picuWebhookPengguna({
        userId,
        event: "realisasi.tersimpan",
        payload: {
          rhkId: targetRhkId,
          periode: args.periode,
          tahun: args.tahun,
          panjangKarakter: args.teks.length,
          saluran: "mcp",
        },
        ringkasan: `${args.periode} ${args.tahun} · RHK ${targetRhkId.slice(0, 8)}`,
      });

      return teksTerstruktur({ ok: true, rhkId: targetRhkId, periode: args.periode, tahun: args.tahun });
    },
  );

  daftarTool(
    "simpan_rencana_aksi_terverifikasi",
    {
      title: "Simpan Rencana Aksi Terverifikasi",
      description:
        "Menyimpan atau memperbarui butir Rencana Aksi satu RHK pada suatu periode setelah disetujui langsung oleh pengguna (mewajibkan konfirmasiPengguna = true). Kolom Progress Harian (isTrajectory, targetAngka, targetSatuan) hanya diizinkan bila flag is_kinerja_harian aktif.",
      inputSchema: {
        konfirmasiPengguna: z.literal(true),
        ringkasanPersetujuan: z.string().trim().min(3).max(300),
        rhkId: z.string().uuid().optional(),
        rhkCode: z.string().trim().max(20).optional(),
        rencanaId: z.string().uuid().optional(),
        portal: z.enum(["osdm", "bkn"]).optional(),
        periode: z.enum(PERIODE_SEMUA),
        tahun: z.number().int().min(2000).max(2100),
        butir: z
          .array(
            z.object({
              indikatorKunci: z.string().trim().max(120).optional(),
              deskripsi: z.string().trim().min(1).max(BATAS_KARAKTER_PORTAL_BKN.rencanaAksi),
              target: z.string().trim().max(BATAS_KARAKTER_PORTAL_BKN.targetRencanaAksi).optional(),
              urutan: z.number().int().min(1).max(500).optional(),
              isTrajectory: z.boolean().optional(),
              targetAngka: z.number().finite().min(0).max(1_000_000_000_000).optional(),
              targetSatuan: z.string().trim().max(25).optional(),
            }),
          )
          .min(1)
          .max(30),
      },
      outputSchema: {
        ok: z.boolean(),
        rhkId: z.string(),
        periode: z.string(),
        tahun: z.number().int(),
        items: z.array(z.record(z.string(), z.unknown())),
      },
      annotations: { readOnlyHint: false },
    },
    async (args) => {
      const tolakScope = wajibScopeTulis(scope);
      if (tolakScope) return tolakScope;

      let targetRhkId = args.rhkId ?? null;
      if (!targetRhkId && args.rhkCode) {
        const rencana = await ambilRencanaAktif(
          supabase,
          args.tahun,
          userId,
          args.rencanaId || args.portal ? { rencanaId: args.rencanaId, portal: args.portal } : undefined,
        );
        const cocok = rencana?.rhk.find((r) => r.code.toLowerCase() === args.rhkCode?.toLowerCase());
        if (cocok) targetRhkId = cocok.id;
      }
      if (!targetRhkId) return galatTool("Sertakan rhkId atau rhkCode yang sah untuk tahun tersebut.");

      const { data: rhk } = await supabase
        .from("rhk")
        .select("id, rencana_skp!inner(status, tahun, portal, dokumen)")
        .eq("id", targetRhkId)
        .eq("user_id", userId)
        .maybeSingle();
      if (!rhk) return galatTool("RHK tidak ditemukan pada akun pengguna.");

      const rel = (
        rhk as {
          rencana_skp?:
            | { status?: string; tahun?: number; portal?: string; dokumen?: unknown }
            | { status?: string; tahun?: number; portal?: string; dokumen?: unknown }[];
        }
      ).rencana_skp;
      const meta = Array.isArray(rel) ? rel[0] : rel;
      if (!meta || meta.status !== "aktif" || meta.tahun !== args.tahun) {
        return galatTool("Rencana aksi hanya dapat disimpan pada RHK milik SKP aktif tahun yang sama.");
      }
      if (meta.portal !== "bkn" && !(PERIODE as readonly string[]).includes(args.periode)) {
        return galatTool("Periode ini hanya berlaku untuk Rencana SKP e-Kinerja BKN.");
      }

      const adaFieldKh = args.butir.some(
        (b) => b.isTrajectory !== undefined || b.targetAngka !== undefined || b.targetSatuan !== undefined,
      );
      if (adaFieldKh && !kinerjaHarianAktif(meta.dokumen)) {
        return galatTool('Kolom Progress Harian hanya berlaku untuk instansi dengan flag is_kinerja_harian == "1".');
      }

      const pesanFormat: string[] = [];
      for (const b of args.butir) {
        const cek = periksaFormatBkn({ rencanaAksi: b.deskripsi, targetRencanaAksi: b.target ?? "" });
        if (!cek.sesuai) {
          for (const p of cek.peringatan) pesanFormat.push(p.pesan);
        }
      }
      if (pesanFormat.length > 0) {
        return galatTool(`Format rencana aksi belum sesuai: ${pesanFormat.join(" ")}`);
      }

      const { data: adaRows } = await supabase
        .from("rencana_aksi")
        .select("indikator_kunci, urutan")
        .eq("rhk_id", targetRhkId)
        .eq("periode", args.periode)
        .eq("tahun", args.tahun);
      const maxUrutan = new Map<string, number>();
      for (const r of adaRows ?? []) {
        const k = (r.indikator_kunci as string | null) ?? "";
        const u = Number(r.urutan ?? 0);
        if (u > (maxUrutan.get(k) ?? 0)) maxUrutan.set(k, u);
      }

      const payloadRows = args.butir.map((b) => {
        const ind = (b.indikatorKunci ?? "").trim();
        const urutan = b.urutan ?? (maxUrutan.get(ind) ?? 0) + 1;
        maxUrutan.set(ind, Math.max(maxUrutan.get(ind) ?? 0, urutan));
        return {
          user_id: userId,
          rhk_id: targetRhkId,
          indikator_kunci: ind,
          periode: args.periode,
          tahun: args.tahun,
          urutan,
          deskripsi: b.deskripsi,
          target: b.target ?? "",
          ...(b.isTrajectory !== undefined ? { is_trajectory: b.isTrajectory } : {}),
          ...(b.targetAngka !== undefined ? { target_angka: b.targetAngka } : {}),
          ...(b.targetSatuan !== undefined ? { target_satuan: b.targetSatuan } : {}),
        };
      });

      const { data: tersimpan, error } = await supabase
        .from("rencana_aksi")
        .upsert(payloadRows, { onConflict: "rhk_id,indikator_kunci,periode,tahun,urutan" })
        .select(
          "id, rhk_id, indikator_kunci, periode, tahun, urutan, deskripsi, target, is_trajectory, target_angka, target_satuan, eksternal_id, diinput_portal_at, created_at, updated_at",
        );

      if (error || !tersimpan) return galatTool("Gagal menyimpan rencana aksi.", "galat");

      const items = tersimpan.map((row) => ({
        id: row.id as string,
        rhkId: row.rhk_id as string,
        indikatorKunci: (row.indikator_kunci as string | null) ?? "",
        periode: row.periode as string,
        tahun: Number(row.tahun),
        urutan: Number(row.urutan ?? 1),
        deskripsi: row.deskripsi as string,
        target: (row.target as string | null) ?? "",
        isTrajectory:
          row.is_trajectory === null || row.is_trajectory === undefined
            ? null
            : Boolean(row.is_trajectory),
        targetAngka:
          row.target_angka === null || row.target_angka === undefined
            ? null
            : Number(row.target_angka),
        targetSatuan: (row.target_satuan as string | null) ?? null,
        eksternalId: (row.eksternal_id as string | null) ?? null,
        diinputPortalAt: (row.diinput_portal_at as string | null) ?? null,
        createdAt: (row.created_at as string | null) ?? null,
        updatedAt: (row.updated_at as string | null) ?? null,
      }));

      return teksTerstruktur({
        ok: true,
        rhkId: targetRhkId,
        periode: args.periode,
        tahun: args.tahun,
        items,
      });
    },
  );

  // ============================================================================
  // 5. PROMPTS (Template Cepat di AI Harness)
  // ============================================================================

  server.registerPrompt(
    "catat-kegiatan-harian",
    {
      title: "Catat Kegiatan Harian",
      description: "Template cepat menyusun draf log SKP dari cerita kegiatan ASN sesuai SOUL.md & SKILL.md.",
      argsSchema: {
        cerita: z.string().describe("Ringkasan kegiatan hari ini atau beberapa hari terakhir"),
        tanggal: z.string().optional().describe("Tanggal opsional format YYYY-MM-DD"),
      },
    },
    async ({ cerita, tanggal }) => ({
      messages: [
        {
          role: "user" as const,
          content: {
            type: "text" as const,
            text: [
              "Baca resource `jejak://soul`, `jejak://skill/log-harian`, `jejak://ingatan`, dan `jejak://rencana/{tahun}` terlebih dahulu.",
              tanggal ? `Tanggal kegiatan: ${tanggal}.` : "Gunakan tanggal hari ini atau tanggal yang disebut dalam cerita.",
              `Cerita kegiatan:\n${cerita}`,
              "",
              "Pilih salah satu:",
              "1) Susun draf log langsung (mode Harness-Native) mengikuti aturan `SKILL.md` dan tampilkan untuk konfirmasi saya sebelum memanggil `simpan_log_terverifikasi`, ATAU",
              "2) Panggil `susun_draf_log` jika ingin memakai AI server Jejak Kinerja.",
              "Jangan mengarang angka, satuan, maupun nama dokumen bukti yang tidak saya sebutkan.",
            ].join("\n"),
          },
        },
      ],
    }),
  );

  server.registerPrompt(
    "evaluasi-triwulan",
    {
      title: "Evaluasi Realisasi Triwulan",
      description: "Meninjau log per RHK pada suatu triwulan lalu menyusun draf narasi realisasi tanpa mengarang angka.",
      argsSchema: {
        periode: z.enum(PERIODE_SEMUA).describe("Periode evaluasi (TW1–TW4, Tahunan, Final, atau B01–B12)"),
        tahun: z.string().optional().describe("Tahun SKP, misal 2026"),
      },
    },
    async ({ periode, tahun }) => ({
      messages: [
        {
          role: "user" as const,
          content: {
            type: "text" as const,
            text: [
              `Saya ingin menyusun evaluasi realisasi periode ${periode}${tahun ? ` tahun ${tahun}` : ""}.`,
              "Langkah:",
              "1. Baca `jejak://soul`, `jejak://skill/realisasi-periode`, dan panggil `ambil_rencana_skp` serta `cari_log` untuk periode tersebut.",
              "2. Laporkan RHK mana yang sudah punya log, mana yang masih kosong, dan apakah ada log berstatus `menunggu_rhk`.",
              "3. Untuk setiap RHK yang ingin disusun, tawarkan menyusun draf narasi (atau panggil `susun_realisasi_ai`), lalu minta persetujuan eksplisit saya sebelum memanggil `simpan_realisasi_terverifikasi`.",
            ].join("\n"),
          },
        },
      ],
    }),
  );

  server.registerPrompt(
    "ubah-commit-riset-ke-log",
    {
      title: "Ubah Commit / Progres Riset ke Log SKP",
      description: "Mengubah ringkasan commit git atau catatan progres proyek penelitian/pengembangan bahan ajar menjadi draf log SKP yang faktual.",
      argsSchema: {
        ringkasanCommit: z.string().describe("Daftar pesan commit git atau catatan pengerjaan teknis"),
        tanggal: z.string().optional().describe("Tanggal pengerjaan YYYY-MM-DD"),
      },
    },
    async ({ ringkasanCommit, tanggal }) => ({
      messages: [
        {
          role: "user" as const,
          content: {
            type: "text" as const,
            text: [
              "Baca `jejak://soul`, `jejak://skill/log-harian`, dan `ambil_rencana_skp`.",
              "Ubah daftar commit/progres kerja berikut menjadi draf log harian SKP ASN (pilih RHK penelitian, pengajaran, sistem TI, atau layanan yang paling cocok):",
              tanggal ? `Tanggal: ${tanggal}` : "",
              ringkasanCommit,
              "",
              "Gunakan bahasa formal kinerja ASN tanpa istilah teknis yang berlebihan bila belum relevan, jangan mengarang bukti dokumen, dan minta persetujuan saya sebelum menyimpan lewat `simpan_log_terverifikasi`.",
            ]
              .filter(Boolean)
              .join("\n"),
          },
        },
      ],
    }),
  );

  return server;
}
