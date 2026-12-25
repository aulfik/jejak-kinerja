import { beforeEach, describe, expect, it, vi } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";

const { serviceFromMock } = vi.hoisted(() => ({
  serviceFromMock: vi.fn(),
}));

vi.mock("server-only", () => ({}));
vi.mock("@/lib/supabase/service", () => ({
  serviceSupabase: () => ({ from: serviceFromMock }),
}));

import { ambilKunciAiAktif } from "@/lib/kunci-ai-server";

describe("ambilKunciAiAktif", () => {
  beforeEach(() => {
    serviceFromMock.mockReset();
  });

  it("bersikap fail-closed (null) tanpa memanggil serviceSupabase saat userId tidak tersedia dan getUser mengembalikan null", async () => {
    const supabase = {
      auth: {
        getUser: vi.fn().mockResolvedValue({ data: { user: null } }),
      },
    } as unknown as SupabaseClient;

    const hasil = await ambilKunciAiAktif(supabase);
    expect(hasil).toBeNull();
    expect(serviceFromMock).not.toHaveBeenCalled();
  });
});
