import { eq } from "drizzle-orm";
import { db, dbLista } from "@/lib/db";
import { categorias } from "@/lib/schema";
import { error, json, soloAdmin } from "@/lib/api";

// Orden de las categorías (es el orden en que se votan y se revelan en la gala)
export async function POST(req: Request) {
  const a = await soloAdmin();
  if (a.error) return a.error;
  const { ids } = (await req.json().catch(() => ({}))) as { ids?: string[] };
  if (!Array.isArray(ids) || !ids.length) return error("Faltan las categorías en orden.");
  await dbLista();
  for (const [i, id] of ids.entries()) {
    await db.update(categorias).set({ orden: i + 1 }).where(eq(categorias.id, id));
  }
  return json({ ok: true });
}
