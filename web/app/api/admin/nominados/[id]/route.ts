import { eq } from "drizzle-orm";
import { db, dbLista } from "@/lib/db";
import { nominados, votos } from "@/lib/schema";
import { error, json, soloAdmin } from "@/lib/api";

export async function PATCH(req: Request, ctx: RouteContext<"/api/admin/nominados/[id]">) {
  const a = await soloAdmin();
  if (a.error) return a.error;
  const id = Number((await ctx.params).id);
  const b = (await req.json().catch(() => ({}))) as {
    nombre?: string;
    descripcion?: string;
    emoji?: string;
    imagenUrl?: string | null;
    mes?: string | null;
    ganadorJurado?: boolean;
    discordUserId?: string | null;
  };
  const cambios: Partial<typeof nominados.$inferInsert> = {};
  if (b.nombre?.trim()) cambios.nombre = b.nombre.trim();
  if (b.descripcion !== undefined) cambios.descripcion = b.descripcion.trim();
  if (b.emoji?.trim()) cambios.emoji = b.emoji.trim();
  if (b.imagenUrl !== undefined) cambios.imagenUrl = b.imagenUrl?.trim() || null;
  if (b.mes !== undefined) {
    const mes = b.mes?.trim() || null;
    if (mes && !/^\d{4}-(0[1-9]|1[0-2])$/.test(mes)) return error("El mes tiene que ser año-mes, por ejemplo 2026-09.");
    cambios.mes = mes;
  }
  if (typeof b.ganadorJurado === "boolean") cambios.ganadorJurado = b.ganadorJurado ? 1 : 0;
  if (b.discordUserId !== undefined) cambios.discordUserId = b.discordUserId || null;
  if (!Object.keys(cambios).length) return error("No hay nada para cambiar.");
  await dbLista();
  await db.update(nominados).set(cambios).where(eq(nominados.id, id));
  return json({ ok: true });
}

export async function DELETE(_req: Request, ctx: RouteContext<"/api/admin/nominados/[id]">) {
  const a = await soloAdmin();
  if (a.error) return a.error;
  const id = Number((await ctx.params).id);
  await dbLista();
  await db.delete(votos).where(eq(votos.nominadoId, id));
  await db.delete(nominados).where(eq(nominados.id, id));
  return json({ ok: true });
}
