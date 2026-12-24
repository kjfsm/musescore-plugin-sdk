import { defineConfig } from "vite-plus";

export default defineConfig({
  test: {
    include: ["tests/**/*.test.ts"],
    reporters: process.env.CI ? ["dot"] : ["verbose"],
  },
});
