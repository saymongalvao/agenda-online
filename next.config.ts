import type { NextConfig } from "next";

/**
 * Site 100% estático (pasta out/), servido pelo Firebase Hosting no plano gratuito.
 * Não há servidor Next.js: toda a lógica roda no navegador e os dados vêm do Firestore.
 */
const nextConfig: NextConfig = {
  output: "export",
  images: { unoptimized: true },
  devIndicators: false,
};

export default nextConfig;
