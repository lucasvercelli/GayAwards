import { eq } from "drizzle-orm";
import { db, dbLista, CATEGORIA_MENSUAL } from "@/lib/db";
import { categorias, nominados, votos } from "@/lib/schema";
import { error, json, soloAdmin } from "@/lib/api";
import { CLAVES_AUTOMATICAS } from "@/lib/premios";

export async function PATCH(req: Request, ctx: RouteContext<"/api/admin/categorias/[id]">) {
  const a = await soloAdmin();
  if (a.error) return a.error;
  const { id } = await ctx.params;
  const b = (await req.json().catch(() => ({}))) as {
    titulo?: string;
    descripcion?: string;
    emoji?: string;
    orden?: number;
    tipo?: string;
    clave?: string | null;
  };
  const cambios: Partial<typeof categorias.$inferInsert> = {};
  if (b.titulo?.trim()) cambios.titulo = b.titulo.trim();
  if (b.descripcion !== undefined) cambios.descripcion = b.descripcion.trim();
  if (b.emoji?.trim()) cambios.emoji = b.emoji.trim();
  if (typeof b.orden === "number") cambios.orden = b.orden;
  if (b.tipo !== undefined) {
    if (!["votacion", "jurado", "automatica"].includes(b.tipo)) return error("Tipo de categoría desconocido.");
    if (id === CATEGORIA_MENSUAL && b.tipo !== "votacion") return error("Esta categoría se vota: ahí caen los ganadores de cada mes.");
    cambios.tipo = b.tipo;
  }
  if (b.clave !== undefined) {
    if (b.clave && !(b.clave in CLAVES_AUTOMATICAS)) return error("Cálculo automático desconocido.");
    cambios.clave = b.clave || null;
  }
  if (cambios.tipo === "automatica" && !cambios.clave) return error("Elegí qué calcula la categoría automática.");
  if (!Object.keys(cambios).length) return error("No hay nada para cambiar.");
  await dbLista();
  await db.update(categorias).set(cambios).where(eq(categorias.id, id));
  return json({ ok: true });
}

export async function DELETE(_req: Request, ctx: RouteContext<"/api/admin/categorias/[id]">) {
  const a = await soloAdmin();
  if (a.error) return a.error;
  const { id } = await ctx.params;
  if (id === CATEGORIA_MENSUAL) return error("Esta categoría no se puede borrar: ahí caen los ganadores de cada mes. Si querés, cambiale el nombre.");
  await dbLista();
  await db.delete(votos).where(eq(votos.categoriaId, id));
  await db.delete(nominados).where(eq(nominados.categoriaId, id));
  await db.delete(categorias).where(eq(categorias.id, id));
  return json({ ok: true });
}
