import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // La página de estadísticas ahora se llama Putoms
  async redirects() {
    return [{ source: "/estadisticas", destination: "/putoms", permanent: false }];
  },
};

export default nextConfig;
