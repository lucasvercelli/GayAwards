import { usuarioActual } from "@/lib/auth";
import { categoriasConNominados, leerConfig, votosDe } from "@/lib/datos";
import { error, json } from "@/lib/api";

export const dynamic = "force-dynamic";

// Todo lo que necesita la pantalla de votación
export async function GET() {
  const u = await usuarioActual();
  if (!u) return error("Tenés que iniciar sesión.", 401);
  const [categorias, config, misVotos] = await Promise.all([
    categoriasConNominados(),
    leerConfig(),
    votosDe(u.id),
  ]);
  return json({
    usuario: u,
    config,
    misVotos,
    // Solo mostramos categorías que tengan algo para votar
    categorias: categorias.filter((c) => c.tipo === "votacion" && c.nominados.length > 0),
  });
}
