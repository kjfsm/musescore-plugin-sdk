import cloudflareLint from "@cloudflare/oxlint-config/vite-plus";
import { defineConfig } from "vite-plus";

export default defineConfig({
  fmt: {
    printWidth: 100,
    sortImports: true,
    sortPackageJson: false,
    ignorePatterns: ["**/dist/**", "**/*.md", "packages/types/src/generated/**"],
  },
  lint: {
    overrides: [
      {
        // 生成した列挙型の名前を、手で書いた厳しい型で上書きして出している。
        files: ["packages/types/src/index.ts"],
        rules: { "import/export": "off" },
      },
      {
        // 端末で走らせる道具は、標準出力が利用者への口。
        files: ["scripts/**", "packages/types-generator/**", "examples/**"],
        rules: { "no-console": "off" },
      },
      {
        // 使う所だけを持つ偽物は型が緩い。検証を包んだ関数の中の expect も許す。
        files: ["**/tests/**", "**/*.test.ts"],
        rules: {
          "typescript/no-non-null-assertion": "off",
          "typescript/no-unsafe-argument": "off",
          "typescript/no-unsafe-assignment": "off",
          "typescript/no-unsafe-call": "off",
          "typescript/no-unsafe-member-access": "off",
          "typescript/no-unsafe-return": "off",
          "vitest/no-conditional-expect": "off",
          "vitest/no-standalone-expect": "off",
          "vitest/valid-title": "off",
        },
      },
    ],
    env: cloudflareLint.env,
    extends: [cloudflareLint],
    plugins: ["typescript", "unicorn", "oxc"],
    jsPlugins: [{ name: "vite-plus", specifier: "vite-plus/oxlint-plugin" }],
    categories: { correctness: "error" },
    rules: {
      // 列挙型の番人は、呼び出し元が渡した名前をそのまま読む Proxy。
      "quality/no-reflect-get": "off",
      // 次の空行までは、@cloudflare/oxlint-config のうち、このリポジトリでは得るものが無いので外すか緩めるルール。
      // `x != null` は null と undefined をまとめて見る決まった書き方なので許す。
      eqeqeq: ["error", "always", { null: "ignore" }],
      // JSON や DB の行を型へ寄せる境界と、絞り込みの `as` を残らず弾く。
      "typescript/no-unsafe-type-assertion": "off",
      "quality/no-chained-type-assertions": "off",
      "quality/no-unsafe-dictionary-type": "off",
      "quality/no-unknown-returns": "off",
      // 書き方の好みだけで、直しても読みやすくならない。
      "quality/no-array-filter-map": "off",
      "quality/no-conditional-empty-object-spread": "off",
      "unicorn/prefer-single-call": "off",
      // `0x80_00` のように、値で検索しても当たらなくなる。
      "unicorn/numeric-separators-style": "off",
      "no-promise-executor-return": "off",
      // 使う所のそばに置いた小さな関数を、外へ出させる。
      "unicorn/consistent-function-scoping": "off",
      // vitest の expect は第2引数に落ちたときの説明を取る。
      "vitest/valid-expect": ["error", { maxArgs: 2 }],
      "vitest/require-mock-type-parameters": "off",
      // MuseScore の QML エンジンで動く束は ES2017 まで。ES2020 以降の書き方へ直させない。
      "unicorn/prefer-string-replace-all": "off",
      "unicorn/prefer-at": "off",
      "unicorn/prefer-structured-clone": "off",
      "prefer-object-has-own": "off",
      "vite-plus/prefer-vite-plus-imports": "error",
    },
    ignorePatterns: [
      ...cloudflareLint.ignorePatterns,
      "**/dist/**",
      "packages/types/src/generated/**",
    ],
  },
});
