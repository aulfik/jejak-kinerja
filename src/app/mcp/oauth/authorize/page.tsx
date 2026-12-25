import type { Metadata } from "next";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { normalisasiScopeOAuth, validasiRedirectUriOAuth } from "@/lib/mcp-oauth";
import { HEADER_NONCE_OAUTH_MCP } from "@/lib/mcp-oauth-server";
import { createClient } from "@/lib/supabase/server";
import { serviceSupabase } from "@/lib/supabase/service";
import { FormOtorisasiMcp } from "./form-otorisasi";

export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "Otorisasi Klien MCP · Jejak Kinerja",
  robots: { index: false, follow: false },
};

function pesanGalatOtorisasi(judul: string, detail: string) {
  return (
    <main className="mx-auto flex min-h-screen max-w-md items-center px-4 py-10">
      <div className="w-full rounded-lg border border-red-200 bg-white p-6 shadow-xs space-y-3">
        <h1 className="text-[16px] font-semibold text-slate-900">{judul}</h1>
        <p className="text-[13px] leading-relaxed text-slate-600">{detail}</p>
      </div>
    </main>
  );
}

export default async function HalamanAuthorizeMcp({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const sp = await searchParams;
  const str = (k: string) => {
    const v = sp[k];
    return typeof v === "string" ? v.trim() : "";
  };

  const clientId = str("client_id");
  const redirectUri = str("redirect_uri");
  const responseType = str("response_type");
  const scopeRaw = str("scope");
  const state = str("state");
  const codeChallenge = str("code_challenge");
  const codeChallengeMethod = str("code_challenge_method");

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    const qs = new URLSearchParams();
    for (const [k, v] of Object.entries(sp)) {
      if (typeof v === "string" && v) qs.set(k, v);
    }
    const target = `/mcp/oauth/authorize${qs.toString() ? `?${qs.toString()}` : ""}`;
    redirect(`/masuk?next=${encodeURIComponent(target)}`);
  }

  if (
    !clientId ||
    !redirectUri ||
    responseType !== "code" ||
    !codeChallenge ||
    codeChallenge.length < 43 ||
    codeChallenge.length > 128 ||
    codeChallengeMethod !== "S256" ||
    !validasiRedirectUriOAuth(redirectUri)
  ) {
    return pesanGalatOtorisasi(
      "Permintaan OAuth MCP tidak valid",
      "Parameter client_id, redirect_uri, response_type=code, dan PKCE code_challenge (S256) wajib diisi dengan benar.",
    );
  }

  const service = serviceSupabase();
  if (!service) {
    console.error("[mcp/oauth/authorize] SUPABASE_SERVICE_ROLE_KEY belum diatur.");
    return pesanGalatOtorisasi(
      "Layanan OAuth MCP belum siap",
      "Layanan belum diaktifkan di server ini.",
    );
  }

  const { data: klien } = await service
    .from("mcp_oauth_client")
    .select("client_id, client_name, redirect_uris")
    .eq("client_id", clientId)
    .maybeSingle();

  const daftarRedirect = (klien?.redirect_uris as string[] | undefined) ?? [];
  if (!klien || !daftarRedirect.includes(redirectUri)) {
    return pesanGalatOtorisasi(
      "Klien MCP tidak dikenal",
      "Klien belum terdaftar melalui Dynamic Client Registration atau redirect_uri tidak cocok.",
    );
  }

  const nonce = (await headers()).get(HEADER_NONCE_OAUTH_MCP) ?? "";

  return (
    <main className="mx-auto flex min-h-screen max-w-md items-center px-4 py-10">
      <FormOtorisasiMcp
        clientId={clientId}
        clientName={(klien.client_name as string) || "Klien MCP"}
        redirectUri={redirectUri}
        emailPengguna={user.email ?? "Pengguna Jejak Kinerja"}
        scopeAwal={normalisasiScopeOAuth(scopeRaw)}
        state={state}
        codeChallenge={codeChallenge}
        nonce={nonce}
      />
    </main>
  );
}
