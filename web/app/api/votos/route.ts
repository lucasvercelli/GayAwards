import { usuarioActual } from "@/lib/auth";
import { borrarVoto, guardarVotos, leerConfig } from "@/lib/datos";
import { error, json } from "@/lib/api";

export async function POST(req: Request) {
  const u = await usuarioActual();
  if (!u) return error("Tenés que iniciar sesión para votar.", 401);

  const config = await leerConfig();
  if (!config.votacionAbierta) return error("La votación está cerrada.", 403);

  const body = (await req.json().catch(() => null)) as { votos?: Record<string, number> } | null;
  const elegidos = body?.votos;
  if (!elegidos || typeof elegidos !== "object" || Object.keys(elegidos).length === 0) {
    return error("No elegiste a nadie. Volvé y votá en al menos una categoría.");
  }

  try {
    const n = await guardarVotos(u, elegidos);
    return json({ ok: true, guardados: n });
  } catch (e) {
    return error((e as Error).message);
  }
}

// Sacar el voto de una categoría (se guarda cada toque, así que también hay que poder deshacerlo)
export async function DELETE(req: Request) {
  const u = await usuarioActual();
  if (!u) return error("Tenés que iniciar sesión para votar.", 401);
  const config = await leerConfig();
  if (!config.votacionAbierta) return error("La votación está cerrada.", 403);
  const body = (await req.json().catch(() => null)) as { categoriaId?: string } | null;
  if (!body?.categoriaId) return error("Falta la categoría.");
  await borrarVoto(u.id, body.categoriaId);
  return json({ ok: true });
}
