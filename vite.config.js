import { defineConfig } from "vite";

export default defineConfig({
  base: process.env.GITHUB_PAGES ? "/adventure/" : "/",
  server: { port: 5174, strictPort: true },
});
