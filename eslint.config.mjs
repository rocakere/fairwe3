import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
    // 本地临时产物与 lint 报告，不属于交付源码：
    ".tmp-launch/**",
    "eslint-report.*",
    // 一次性回归探针（gitignore 里的 **/_*），不属于交付源码：
    "**/_*.mts",
    "**/_*.mjs",
    "public/uploads/**",
    ".next/**",
  ]),
]);

export default eslintConfig;
