import { eq } from "drizzle-orm";
import { db, dbLista } from "@/lib/db";
import { ordenes } from "@/lib/schema";
import { error, esElBot, json } from "@/lib/api";

// El bot responde cómo le fue con una orden
export async function POST(req: Request, ctx: RouteContext<"/api/bot/ordenes/[id]">) {
  if (!esElBot(req)) return error("No autorizado", 401);
  const { id } = await ctx.params;
  const b = (await req.json().catch(() => null)) as { ok?: boolean; resultado?: string; datos?: unknown } | null;
  if (!b) return error("Falta el resultado.");
  await dbLista();
  await db
    .update(ordenes)
    .set({
      estado: b.ok === false ? "error" : "ok",
      resultado: (b.resultado ?? "").slice(0, 20000),
      datos: b.datos === undefined ? null : JSON.stringify(b.datos),
      actualizadoEn: Date.now(),
    })
    .where(eq(ordenes.id, Number(id)));
  return json({ ok: true });
}
