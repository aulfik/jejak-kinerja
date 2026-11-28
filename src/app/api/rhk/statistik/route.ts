import { NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { ambilStatistikRhk } from "@/lib/data";

export async function GET(request: NextRequest) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return Response.json({ galat: "Harus masuk lebih dulu." }, { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  const rhkIdParam = searchParams.get("rhkId");
  const rhkIds = rhkIdParam
    ? rhkIdParam
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean)
    : undefined;

  const stats = await ambilStatistikRhk(supabase, rhkIds);
  return Response.json({ stats });
}
