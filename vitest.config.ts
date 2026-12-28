import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    include: ["tests/sdk/**/*.test.ts", "tests/cli/**/*.test.ts", "tests/mcp/**/*.test.ts"],
    environment: "node",
    testTimeout: 15000,
  },
});
