import { afterEach, describe, expect, it, vi } from "vitest";
import {
  cocokkanPaketMayar,
  deteksiTargetWebhookMayar,
  mayarBaseUrl,
  mayarWebhookToken,
  uraiWebhookMayar,
  verifikasiInvoiceMayarTerbayar,
  verifikasiTokenMayar,
} from "@/lib/mayar";

describe("helper integrasi Mayar", () => {
  const envAsli = {
    baseUrl: process.env.MAYAR_BASE_URL,
    sandbox: process.env.MAYAR_SANDBOX,
    token: process.env.MAYAR_WEBHOOK_TOKEN,
    provider: process.env.PAYMENT_GATEWAY_PROVIDER,
    secret: process.env.PAYMENT_GATEWAY_SECRET,
    idDasar: process.env.MAYAR_PRODUCT_ID_DASAR,
    idHemat: process.env.MAYAR_PRODUCT_ID_HEMAT,
    apiKey: process.env.MAYAR_API_KEY,
  };

  afterEach(() => {
    vi.restoreAllMocks();
    for (const [key, envKey] of [
      ["baseUrl", "MAYAR_BASE_URL"],
      ["sandbox", "MAYAR_SANDBOX"],
      ["token", "MAYAR_WEBHOOK_TOKEN"],
      ["provider", "PAYMENT_GATEWAY_PROVIDER"],
      ["secret", "PAYMENT_GATEWAY_SECRET"],
      ["idDasar", "MAYAR_PRODUCT_ID_DASAR"],
      ["idHemat", "MAYAR_PRODUCT_ID_HEMAT"],
      ["apiKey", "MAYAR_API_KEY"],
    ] as const) {
      const val = envAsli[key];
      if (val === undefined) delete process.env[envKey];
      else process.env[envKey] = val;
    }
  });

  it("menentukan base URL dan fallback token webhook Mayar", () => {
    delete process.env.MAYAR_BASE_URL;
    delete process.env.MAYAR_SANDBOX;
    expect(mayarBaseUrl()).toBe("https://api.mayar.id");

    process.env.MAYAR_SANDBOX = "1";
    expect(mayarBaseUrl()).toBe("https://api.mayar.io");

    process.env.MAYAR_BASE_URL = "https://sandbox-custom.mayar.io/";
    expect(mayarBaseUrl()).toBe("https://sandbox-custom.mayar.io");

    delete process.env.MAYAR_WEBHOOK_TOKEN;
    process.env.PAYMENT_GATEWAY_PROVIDER = "mayar";
    process.env.PAYMENT_GATEWAY_SECRET = "rahasia-cadangan";
    expect(mayarWebhookToken()).toBe("rahasia-cadangan");

    process.env.MAYAR_WEBHOOK_TOKEN = "token-khusus";
    expect(mayarWebhookToken()).toBe("token-khusus");
  });

  it("memverifikasi token dari query string, header khusus, atau Bearer", () => {
    const reqQuery = new Request("https://jejakkinerja.id/api/pembayaran/webhook/mayar?token=rahasia123", {
      method: "POST",
    });
    expect(verifikasiTokenMayar(reqQuery, "rahasia123")).toBe(true);
    expect(verifikasiTokenMayar(reqQuery, "salah")).toBe(false);

    const reqHeader = new Request("https://jejakkinerja.id/api/pembayaran/webhook/mayar", {
      method: "POST",
      headers: { "x-mayar-token": "rahasia123" },
    });
    expect(verifikasiTokenMayar(reqHeader, "rahasia123")).toBe(true);

    const reqBearer = new Request("https://jejakkinerja.id/api/pembayaran/webhook/mayar", {
      method: "POST",
      headers: { authorization: "Bearer rahasia123" },
    });
    expect(verifikasiTokenMayar(reqBearer, "rahasia123")).toBe(true);
    expect(verifikasiTokenMayar(reqBearer, "")).toBe(false);

    // Bila header token tersedia, query ?token= tidak boleh menyelamatkan header yang salah.
    const reqHeaderSalahQueryBenar = new Request(
      "https://jejakkinerja.id/api/pembayaran/webhook/mayar?token=rahasia123",
      {
        method: "POST",
        headers: { "x-mayar-token": "salah" },
      },
    );
    expect(verifikasiTokenMayar(reqHeaderSalahQueryBenar, "rahasia123")).toBe(false);
  });

  it("mengurai payload webhook Mayar payment.received beserta fallback extraData", () => {
    const lunas = uraiWebhookMayar({
      "event.received": "payment.received",
      data: {
        id: "trx-mayar-01",
        status: true,
        customerEmail: "ASN@Contoh.Go.Id",
        customerName: "Budi Santoso",
        amount: 49000,
        productId: "prod-1",
        productName: "Jejak Kinerja: Paket Dasar (2.000 Kredit)",
      },
    });
    expect(lunas).toEqual({
      jenis: "lunas",
      transaksi: {
        event: "payment.received",
        transactionId: "trx-mayar-01",
        email: "asn@contoh.go.id",
        namaPembeli: "Budi Santoso",
        amount: 49000,
        productId: "prod-1",
        productName: "Jejak Kinerja: Paket Dasar (2.000 Kredit)",
        extraData: {},
      },
    });

    const testing = uraiWebhookMayar({ event: "testing", data: { id: "t-1", status: true } });
    expect(testing.jenis).toBe("abaikan");

    const belumLunas = uraiWebhookMayar({
      event: "payment.received",
      data: { id: "trx-pending", status: "PENDING", amount: 49000 },
    });
    expect(belumLunas.jenis).toBe("abaikan");

    const tanpaId = uraiWebhookMayar({ event: "payment.received", data: { status: true, amount: 49000 } });
    expect(tanpaId.jenis).toBe("tidak_valid");
  });

  it("mencocokkan paket resmi berdasarkan product ID, extraData, atau nominal serta menolak kurang bayar", () => {
    expect(
      cocokkanPaketMayar({
        amount: 49000,
        productId: null,
        productName: null,
        extraData: {},
      })?.nama,
    ).toBe("Paket Dasar");

    expect(
      cocokkanPaketMayar({
        amount: 99000,
        productId: null,
        productName: null,
        extraData: {},
      })?.nama,
    ).toBe("Paket Hemat");

    expect(
      cocokkanPaketMayar({
        amount: 25000,
        productId: null,
        productName: "Jejak Kinerja: Paket Dasar (2.000 Kredit)",
        extraData: {},
      }),
    ).toBeNull();

    process.env.MAYAR_PRODUCT_ID_HEMAT = "prod-hemat-99";
    expect(
      cocokkanPaketMayar({
        amount: 102500,
        productId: "prod-hemat-99",
        productName: "Jejak Kinerja: Paket Hemat",
        extraData: {},
      })?.nama,
    ).toBe("Paket Hemat");
  });

  it("mendeteksi target routing webhook untuk SKP-Kit, SOP-Prodi, dan Jejak Kinerja", () => {
    expect(
      deteksiTargetWebhookMayar(
        { productName: null, extraData: { orderCode: "SKP-20261209-ABC123" } },
        { data: { status: true, amount: 49000, extraData: { orderCode: "SKP-20261209-ABC123" } } },
      ),
    ).toBe("skp-kit");

    expect(
      deteksiTargetWebhookMayar(
        { productName: null, extraData: { orderCode: "SOP-20261209-XYZ789" } },
        { data: { status: true, amount: 149000, extraData: { orderCode: "SOP-20261209-XYZ789" } } },
      ),
    ).toBe("sop-prodi");

    expect(
      deteksiTargetWebhookMayar(
        { productName: "Paket Template SKP Dosen - SKP-20261209-DEF456", extraData: {} },
        { data: { status: true, description: "SKP-20261209-DEF456" } },
      ),
    ).toBe("skp-kit");

    expect(
      deteksiTargetWebhookMayar(
        { productName: "Jejak Kinerja · Paket Dasar (2.000 kredit)", extraData: { paket: "Paket Dasar" } },
        { data: { status: true, amount: 49000 } },
      ),
    ).toBe("jejak-kinerja");
  });

  it("memverifikasi pembayaran kupon terdiskon melalui API invoice Mayar dan menolak invoice tidak sah", async () => {
    process.env.MAYAR_API_KEY = "kunci-uji-mayar";
    delete process.env.MAYAR_BASE_URL;
    delete process.env.MAYAR_SANDBOX;

    const transaksi = {
      event: "payment.received" as const,
      transactionId: "trx-kupon-1",
      email: "pembeli@contoh.id",
      namaPembeli: "Budi",
      amount: 1470,
      productId: "inv-kupon-1",
      productName: "INVOICE",
      extraData: {},
    };
    const rawJson = {
      event: "payment.received",
      data: {
        id: "trx-kupon-1",
        paymentLinkId: "inv-kupon-1",
        status: true,
        amount: 1470,
        customerEmail: "pembeli@contoh.id",
      },
    };

    const fetchSpy = vi.spyOn(globalThis, "fetch");

    fetchSpy.mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          statusCode: 200,
          data: {
            id: "inv-kupon-1",
            status: "paid",
            amount: 49000,
            transactionId: "trx-kupon-1",
            customer: { email: "akun@contoh.id" },
            transactions: [
              {
                id: "trx-kupon-1",
                extraData: { emailAkun: "akun@contoh.id", paket: "Paket Dasar" },
              },
            ],
          },
        }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      ),
    );

    const sah = await verifikasiInvoiceMayarTerbayar(transaksi, rawJson);
    expect(sah).toEqual({
      paket: { nama: "Paket Dasar", kredit: 2000, harga: 49000 },
      email: "akun@contoh.id",
      invoiceId: "inv-kupon-1",
      invoiceAmount: 49000,
    });

    // Tolak invoice belum lunas
    fetchSpy.mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          data: { id: "inv-kupon-1", status: "unpaid", amount: 49000, transactionId: "trx-kupon-1" },
        }),
        { status: 200 },
      ),
    );
    expect(await verifikasiInvoiceMayarTerbayar(transaksi, rawJson)).toBeNull();

    // Tolak transactionId tidak cocok
    fetchSpy.mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          data: {
            id: "inv-kupon-1",
            status: "paid",
            amount: 49000,
            transactionId: "trx-lain",
            transactions: [{ id: "trx-lain", extraData: { paket: "Paket Dasar" } }],
          },
        }),
        { status: 200 },
      ),
    );
    expect(await verifikasiInvoiceMayarTerbayar(transaksi, rawJson)).toBeNull();

    // Tolak nominal asli invoice di bawah harga paket
    fetchSpy.mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          data: {
            id: "inv-kupon-1",
            status: "paid",
            amount: 10000,
            transactionId: "trx-kupon-1",
            transactions: [{ id: "trx-kupon-1", extraData: { paket: "Paket Dasar" } }],
          },
        }),
        { status: 200 },
      ),
    );
    expect(await verifikasiInvoiceMayarTerbayar(transaksi, rawJson)).toBeNull();

    // Tolak invoice milik SKP-Kit
    fetchSpy.mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          data: {
            id: "inv-kupon-1",
            status: "paid",
            amount: 49000,
            transactionId: "trx-kupon-1",
            transactions: [{ id: "trx-kupon-1", extraData: { orderCode: "SKP-20261209-ABC123", paket: "Paket Dasar" } }],
          },
        }),
        { status: 200 },
      ),
    );
    expect(await verifikasiInvoiceMayarTerbayar(transaksi, rawJson)).toBeNull();
  });
});
