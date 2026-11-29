import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// Root on erik.quest: default `/`
// Subfolder e.g. erik.quest/mea/: BASE_PATH=/mea/ npm run build
const base = process.env.BASE_PATH || "/";

export default defineConfig({
  base,
  plugins: [react()],
  publicDir: "public",
});
