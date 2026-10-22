import { usuarioActual } from "@/lib/auth";
import { leerConfig, resultados } from "@/lib/datos";
import { error, json } from "@/lib/api";

export const dynamic = "force-dynamic";

// Resultados para la noche de la gala: los ve todo el que entró, pero solo cuando el admin los publica.
export async function GET() {
  const u = await usuarioActual();
  if (!u) return error("Tenés que iniciar sesión.", 401);
  const config = await leerConfig();
  if (!config.resultadosPublicos && !u.esAdmin) {
    return json({ publicados: false });
  }
  const r = await resultados();
  return json({ publicados: config.resultadosPublicos, ...r });
}
