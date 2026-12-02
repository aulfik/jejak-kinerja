import { NextResponse } from "next/server";
import { z } from "zod";
import { validasiRedirectUriOAuth } from "@/lib/mcp-oauth";
import { buatKodeOAuth } from "@/lib/mcp-oauth-server";
import { SCOPE_MCP } from "@/lib/mcp-token";
import { createClient } from "@/lib/supabase/server";
import { serviceSupabase } from "@/lib/supabase/service";

const SkemaSetujui = z.object({
  clientId: z.string().trim().min(5).max(120),
  redirectUri: z.string().trim().min(1).max(500),
  scope: z.enum(SCOPE_MCP),
  state: z.string().max(500).optional(),
  codeChallenge: z.string().trim().min(43).max(128),
  codeChallengeMethod: z.literal("S256"),
  keputusan: z.enum(["izinkan", "tolak"]),
});

function buatRedirectUrl(base: string, params: Record<string, string | undefined>): string {
  const url = new URL(base);
  for (const [k, v] of Object.entries(params)) {
    if (v !== undefined && v !== "") url.searchParams.set(k, v);
  }
  return url.toString();
}

export async function POST(request: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ galat: "Silakan masuk dulu." }, { status: 401 });

  const parsed = SkemaSetujui.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json(
      { galat: parsed.error.issues[0]?.message ?? "Permintaan otorisasi OAuth tidak valid." },
      { status: 400 },
    );
  }

  const d = parsed.data;
  if (!validasiRedirectUriOAuth(d.redirectUri)) {
    return NextResponse.json({ galat: "Redirect URI tidak valid." }, { status: 400 });
  }

  const service = serviceSupabase();
  if (!service) {
    return NextResponse.json(
      { galat: "SUPABASE_SERVICE_ROLE_KEY belum diatur di server." },
      { status: 503 },
    );
  }

  const { data: klien } = await service
    .from("mcp_oauth_client")
    .select("client_id, redirect_uris")
    .eq("client_id", d.clientId)
    .maybeSingle();

  const daftarRedirect = (klien?.redirect_uris as string[] | undefined) ?? [];
  if (!klien || !daftarRedirect.includes(d.redirectUri)) {
    return NextResponse.json({ galat: "Klien OAuth atau redirect_uri tidak terdaftar." }, { status: 400 });
  }

  if (d.keputusan === "tolak") {
    return NextResponse.json({
      redirectUrl: buatRedirectUrl(d.redirectUri, {
        error: "access_denied",
        error_description: "Pengguna menolak akses.",
        state: d.state,
      }),
    });
  }

  const { kode, hash } = buatKodeOAuth();
  const kedaluwarsa = new Date(Date.now() + 5 * 60_000).toISOString();

  const { error } = await service.from("mcp_oauth_code").insert({
    code_hash: hash,
    client_id: d.clientId,
    user_id: user.id,
    redirect_uri: d.redirectUri,
    scope: d.scope,
    code_challenge: d.codeChallenge,
    code_challenge_method: "S256",
    expires_at: kedaluwarsa,
  });

  if (error) {
    return NextResponse.json({ galat: "Gagal menerbitkan kode otorisasi." }, { status: 500 });
  }

  return NextResponse.json({
    redirectUrl: buatRedirectUrl(d.redirectUri, {
      code: kode,
      state: d.state,
    }),
  });
}
