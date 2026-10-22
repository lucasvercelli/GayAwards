import { eq } from "drizzle-orm";
import { db, dbLista } from "@/lib/db";
import { nominados } from "@/lib/schema";
import { primeraImagen, traerMensaje } from "@/lib/discord";

// Los links de imágenes de Discord vencen a las 24 h. Esta ruta pide el mensaje
// otra vez con el bot y redirige al link fresco, así nunca se rompen.
const cache = new Map<number, { url: string; vence: number }>();

export async function GET(_req: Request, ctx: RouteContext<"/api/imagen/[id]">) {
  const { id: idTexto } = await ctx.params;
  const id = Number(idTexto);
  const c = cache.get(id);
  if (c && c.vence > Date.now()) return Response.redirect(c.url, 302);

  await dbLista();
  const [n] = await db.select().from(nominados).where(eq(nominados.id, id));
  if (!n) return new Response("No existe", { status: 404 });

  let url: string | null = null;
  if (n.discordChannelId && n.discordMessageId) {
    const m = await traerMensaje(n.discordChannelId, n.discordMessageId);
    if (m) url = primeraImagen(m);
  }
  url ??= n.imagenUrl;
  if (!url) return new Response("Sin imagen", { status: 404 });

  cache.set(id, { url, vence: Date.now() + 6 * 60 * 60 * 1000 });
  return new Response(null, {
    status: 302,
    headers: { Location: url, "Cache-Control": "public, max-age=3600" },
  });
}
