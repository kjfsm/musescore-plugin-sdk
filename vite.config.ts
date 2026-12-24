import { defineConfig } from "vite-plus";

export default defineConfig({
  fmt: {
    printWidth: 100,
    sortImports: true,
    sortPackageJson: false,
    ignorePatterns: ["**/dist/**", "**/*.md", "packages/types/src/generated/**"],
  },
  lint: {
    plugins: ["typescript", "unicorn", "oxc"],
    jsPlugins: [{ name: "vite-plus", specifier: "vite-plus/oxlint-plugin" }],
    categories: { correctness: "error" },
    rules: { "vite-plus/prefer-vite-plus-imports": "error" },
    ignorePatterns: ["**/dist/**", "packages/types/src/generated/**"],
  },
});
