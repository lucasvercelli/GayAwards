import { guardarDesempate } from "@/lib/datos";
import { error, json, soloAdmin } from "@/lib/api";

// Elegir a mano el ganador de una categoría empatada.
// clave = id del nominado (categorías que se votan) o claveFila (automáticas). Sin clave: vuelve el empate.
export async function POST(req: Request) {
  const a = await soloAdmin();
  if (a.error) return a.error;
  const b = (await req.json().catch(() => null)) as { categoriaId?: string; clave?: string | null } | null;
  if (!b?.categoriaId) return error("Falta la categoría.");
  await guardarDesempate(b.categoriaId, b.clave ? String(b.clave).slice(0, 200) : null);
  return json({ ok: true });
}
