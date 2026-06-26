import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Fixa a raiz do projeto (evita o aviso de múltiplos lockfiles no Turbopack).
  turbopack: {
    root: import.meta.dirname,
  },
};

export default nextConfig;
