import { NextResponse } from "next/server";
import { z } from "zod";
import { buatTokenMcpBaru } from "@/lib/mcp-auth";
import { SkemaBuatTokenMcp, type BarisAuditMcp, type BarisTokenMcp, type StatusAuditMcp } from "@/lib/mcp-token";
import { createClient } from "@/lib/supabase/server";
import { serviceSupabase } from "@/lib/supabase/service";

const MAKS_TOKEN_AKTIF = 10;

function petakanBaris(row: Record<string, unknown>): BarisTokenMcp {
  return {
    id: row.id as string,
    nama: row.nama as string,
    prefix: row.prefix as string,
    scope: row.scope === "baca" ? "baca" : "tulis",
    berlakuSampai: (row.berlaku_sampai as string | null) ?? null,
    terakhirDipakaiAt: (row.terakhir_dipakai_at as string | null) ?? null,
    revokedAt: (row.revoked_at as string | null) ?? null,
    createdAt: row.created_at as string,
  };
}

function petakanAudit(row: Record<string, unknown>): BarisAuditMcp {
  const s = row.status as string;
  const status: StatusAuditMcp =
    s === "galat" || s === "ditolak_scope" || s === "duplikat" ? s : "sukses";
  return {
    id: row.id as string,
    tokenId: (row.token_id as string | null) ?? null,
    tokenNama: (row.token_nama as string | null) ?? null,
    tool: row.tool as string,
    status,
    durasiMs: (row.durasi_ms as number | null) ?? null,
    ringkasan: (row.ringkasan as string | null) ?? null,
    createdAt: row.created_at as string,
  };
}

export async function GET() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ galat: "Silakan masuk dulu." }, { status: 401 });

  const [{ data, error }, { data: auditData }] = await Promise.all([
    supabase
      .from("mcp_token")
      .select("id, nama, prefix, scope, berlaku_sampai, terakhir_dipakai_at, revoked_at, created_at")
      .order("created_at", { ascending: false }),
    supabase
      .from("mcp_audit_log")
      .select("id, token_id, token_nama, tool, status, durasi_ms, ringkasan, created_at")
      .order("created_at", { ascending: false })
      .limit(25),
  ]);

  if (error) {
    return NextResponse.json({ galat: "Gagal memuat daftar token MCP." }, { status: 500 });
  }

  return NextResponse.json({
    tokens: (data ?? []).map((r) => petakanBaris(r as Record<string, unknown>)),
    audit: (auditData ?? []).map((r) => petakanAudit(r as Record<string, unknown>)),
  });
}

export async function POST(request: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ galat: "Silakan masuk dulu." }, { status: 401 });

  const parsed = SkemaBuatTokenMcp.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ galat: parsed.error.issues[0]?.message ?? "Isian token tidak valid." }, { status: 400 });
  }

  const { count } = await supabase
    .from("mcp_token")
    .select("id", { count: "exact", head: true })
    .is("revoked_at", null);

  if ((count ?? 0) >= MAKS_TOKEN_AKTIF) {
    return NextResponse.json(
      { galat: `Maksimal ${MAKS_TOKEN_AKTIF} token MCP aktif per akun. Cabut token lama terlebih dahulu.` },
      { status: 400 },
    );
  }

  const { tokenMentah, tokenHash, prefix } = buatTokenMcpBaru();
  const berlakuSampai = parsed.data.hariBerlaku
    ? new Date(Date.now() + parsed.data.hariBerlaku * 86_400_000).toISOString()
    : null;

  const klienService = serviceSupabase();
  if (!klienService) {
    return NextResponse.json({ galat: "Layanan token MCP belum dikonfigurasi di server." }, { status: 503 });
  }

  const { data, error } = await klienService
    .from("mcp_token")
    .insert({
      user_id: user.id,
      nama: parsed.data.nama,
      token_hash: tokenHash,
      prefix,
      scope: parsed.data.scope,
      berlaku_sampai: berlakuSampai,
    })
    .select("id, nama, prefix, scope, berlaku_sampai, terakhir_dipakai_at, revoked_at, created_at")
    .single();

  if (error || !data) {
    return NextResponse.json({ galat: "Gagal membuat token MCP." }, { status: 500 });
  }

  return NextResponse.json({
    token: tokenMentah,
    baris: petakanBaris(data as Record<string, unknown>),
  });
}

export async function DELETE(request: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ galat: "Silakan masuk dulu." }, { status: 401 });

  const url = new URL(request.url);
  const id = url.searchParams.get("id");
  const hapusPermanen = url.searchParams.get("hapus") === "1";

  const parsed = z.object({ id: z.string().uuid() }).safeParse({ id });
  if (!parsed.success) {
    return NextResponse.json({ galat: "ID token tidak valid." }, { status: 400 });
  }

  if (hapusPermanen) {
    const { error } = await supabase
      .from("mcp_token")
      .delete()
      .eq("id", parsed.data.id)
      .eq("user_id", user.id);
    if (error) return NextResponse.json({ galat: "Gagal menghapus token." }, { status: 500 });
    return NextResponse.json({ ok: true });
  }

  const klienService = serviceSupabase();
  if (!klienService) {
    return NextResponse.json({ galat: "Layanan token MCP belum dikonfigurasi di server." }, { status: 503 });
  }
  const { error } = await klienService
    .from("mcp_token")
    .update({ revoked_at: new Date().toISOString() })
    .eq("id", parsed.data.id)
    .eq("user_id", user.id);

  if (error) return NextResponse.json({ galat: "Gagal mencabut token." }, { status: 500 });
  return NextResponse.json({ ok: true });
}
