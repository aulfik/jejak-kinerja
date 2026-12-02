import { describe, expect, it } from "vitest";
import {
  ambilContohCatat,
  CONTOH_CATAT_ASN_UMUM,
  CONTOH_CATAT_DOSEN,
  CONTOH_CATAT_NETRAL,
} from "@/lib/contoh-catat";

describe("contoh cerita adaptif /catat sesuai rumpun peran", () => {
  it("mengembalikan contoh dosen, ASN umum, dan gabungan netral yang tidak kosong", () => {
    expect(ambilContohCatat("dosen")).toEqual(CONTOH_CATAT_DOSEN);
    expect(ambilContohCatat("asn_umum")).toEqual(CONTOH_CATAT_ASN_UMUM);
    expect(ambilContohCatat("netral")).toEqual(CONTOH_CATAT_NETRAL);

    expect(CONTOH_CATAT_ASN_UMUM.some((c) => /telaahan staf|SOP|berkas/i.test(c))).toBe(true);
    expect(CONTOH_CATAT_NETRAL).toHaveLength(4);
  });
});
