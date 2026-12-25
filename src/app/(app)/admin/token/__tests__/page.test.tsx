import { beforeEach, describe, expect, it, vi } from "vitest";

const {
  adalahAdminCachedMock,
  notFoundMock,
  ambilDataTokenAdminMock,
  ambilSnapshotRiverConsoleMock,
  ambilHargaLayananServerMock,
  ambilRiwayatCronAdminMock,
} = vi.hoisted(() => ({
  adalahAdminCachedMock: vi.fn(),
  notFoundMock: vi.fn(() => {
    throw new Error("NEXT_NOT_FOUND");
  }),
  ambilDataTokenAdminMock: vi.fn(),
  ambilSnapshotRiverConsoleMock: vi.fn(),
  ambilHargaLayananServerMock: vi.fn(),
  ambilRiwayatCronAdminMock: vi.fn(),
}));

vi.mock("next/navigation", () => ({ notFound: notFoundMock }));
vi.mock("@/lib/admin-server", () => ({ adalahAdminCached: adalahAdminCachedMock }));
vi.mock("@/lib/token-admin-server", () => ({
  ambilDataTokenAdmin: ambilDataTokenAdminMock,
  ambilSnapshotRiverConsole: ambilSnapshotRiverConsoleMock,
  ambilHargaLayananServer: ambilHargaLayananServerMock,
}));
vi.mock("@/lib/cron-server", () => ({
  ambilRiwayatCronAdmin: ambilRiwayatCronAdminMock,
}));

import HalamanAdminToken from "../page";

describe("HalamanAdminToken (REAUDIT-27)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("memanggil notFound() sebelum helper service bila pengguna bukan admin", async () => {
    adalahAdminCachedMock.mockResolvedValue(false);
    await expect(HalamanAdminToken()).rejects.toThrow("NEXT_NOT_FOUND");
    expect(notFoundMock).toHaveBeenCalledTimes(1);
    expect(ambilDataTokenAdminMock).not.toHaveBeenCalled();
    expect(ambilSnapshotRiverConsoleMock).not.toHaveBeenCalled();
    expect(ambilHargaLayananServerMock).not.toHaveBeenCalled();
    expect(ambilRiwayatCronAdminMock).not.toHaveBeenCalled();
  });
});
