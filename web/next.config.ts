import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Las fuentes de la tarjeta de Tu año (imagen) se leen del disco: que viajen con la función
  outputFileTracingIncludes: {
    "/api/bot/tu-anio/[id]": ["./assets/fuentes/**"],
    "/api/diploma/[categoria]": ["./assets/fuentes/**"],
  },
  // La página de estadísticas ahora se llama Putoms
  async redirects() {
    return [{ source: "/estadisticas", destination: "/putoms", permanent: false }];
  },
};

export default nextConfig;
