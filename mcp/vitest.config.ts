import { defineConfig } from "vite-plus";

export default defineConfig({
  test: {
    include: ["test/**/*.test.ts"],
    globals: false,
    environment: "node",
    pool: "forks",
    isolate: true,
    reporters: ["default"],
  },
});
