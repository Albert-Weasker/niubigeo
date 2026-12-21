import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { resolve } from "node:path";

export default defineConfig({
  root: resolve(__dirname, "src/web"),
  base: "./",
  plugins: [react()],
  publicDir: resolve(__dirname, "src/web/public"),
  build: {
    outDir: resolve(__dirname, "dist/web"),
    emptyOutDir: true,
    target: "es2022",
    sourcemap: false,
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes("node_modules/react") || id.includes("node_modules/scheduler")) {
            return "react-vendor";
          }
          if (id.includes("node_modules/lucide-react")) {
            return "icons";
          }
          if (id.includes("/showcase/R")) {
            return "showcase-cases";
          }
          return undefined;
        },
      },
    },
  },
  server: {
    port: 8787,
    strictPort: false,
  },
});
