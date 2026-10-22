import { sql } from "drizzle-orm";
import { db, dbLista } from "@/lib/db";
import { categorias } from "@/lib/schema";
import { error, json, slug, soloAdmin } from "@/lib/api";
import { CLAVES_AUTOMATICAS } from "@/lib/premios";

export async function POST(req: Request) {
  const a = await soloAdmin();
  if (a.error) return a.error;
  const b = (await req.json().catch(() => ({}))) as {
    titulo?: string;
    descripcion?: string;
    emoji?: string;
    tipo?: string;
    clave?: string;
  };
  const tipo = ["votacion", "jurado", "automatica"].includes(b.tipo ?? "") ? b.tipo! : "votacion";
  if (tipo === "automatica" && !(b.clave && b.clave in CLAVES_AUTOMATICAS)) return error("Elegí qué calcula la categoría automática.");
  const titulo = b.titulo?.trim();
  if (!titulo) return error("Ponele un nombre a la categoría.");
  await dbLista();
  let id = slug(titulo) || `categoria-${Date.now()}`;
  const existe = await db.select({ id: categorias.id }).from(categorias).where(sql`${categorias.id} = ${id}`);
  if (existe.length) id = `${id}-${Date.now().toString(36)}`;
  const [max] = await db.select({ m: sql<number>`coalesce(max(${categorias.orden}), 0)` }).from(categorias);
  await db.insert(categorias).values({
    id,
    titulo,
    descripcion: b.descripcion?.trim() ?? "",
    emoji: b.emoji?.trim() || "🏆",
    orden: Number(max?.m ?? 0) + 1,
    tipo,
    clave: tipo === "automatica" ? b.clave! : null,
  });
  return json({ ok: true, id });
}
