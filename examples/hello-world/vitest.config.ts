import { defineConfig } from "vite-plus";

export default defineConfig({
  test: {
    include: ["src/**/*.test.ts"],
    reporters: process.env.CI ? ["dot"] : ["verbose"],
  },
});
