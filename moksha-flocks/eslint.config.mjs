import next from "@next/eslint-plugin-next";
import tseslint from "typescript-eslint";

export default [
  { ignores: ["**/.next/**", "**/out/**", "**/node_modules/**"] },
  {
    files: ["**/*.{ts,tsx}"],
    languageOptions: { parser: tseslint.parser },
    plugins: { "@next/next": next },
    rules: next.configs["core-web-vitals"].rules,
  },
];
