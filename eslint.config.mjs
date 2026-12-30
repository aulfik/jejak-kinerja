import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = [
  ...nextVitals,
  ...nextTs,
  {
    rules: {
      // Aturan baru React Compiler di eslint-config-next@16; diturunkan ke warn agar upgrade Next 16 tetap minimal tanpa risiko regresi UI sebelum uji E2E.
      "react-hooks/set-state-in-effect": "warn",
      "react-hooks/refs": "warn",
      "react-hooks/purity": "warn",
    },
  },
  {
    ignores: [
      "node_modules/**",
      ".next/**",
      ".next-uji/**",
      "out/**",
      "build/**",
      "next-env.d.ts",
      "scripts/**",
      ".agents/**",
      "blog/**",
    ],
  },
];

export default eslintConfig;
