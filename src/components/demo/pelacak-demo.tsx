"use client";

import { useEffect } from "react";
import { bacaUtm, catat } from "@/lib/analitik";

/**
 * Kirim `demo_dibuka` sekali saat demo dibuka, lengkap dengan UTM dari URL
 * (untuk mengukur CTR konten per kanal di PostHog). Tidak merender apa pun.
 */
export function PelacakDemo() {
  useEffect(() => {
    catat("demo_dibuka", bacaUtm(window.location.search));
  }, []);

  return null;
}
