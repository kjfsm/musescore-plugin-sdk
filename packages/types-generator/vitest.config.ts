import { defineConfig } from "vite-plus";

export default defineConfig({
  test: {
    include: ["tests/**/*.test.ts"],
    reporter: process.env.CI ? ["dot"] : ["verbose"],
  },
});
