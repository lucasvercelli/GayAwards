import { and, eq } from "drizzle-orm";
import { db, dbLista, CATEGORIA_MENSUAL } from "@/lib/db";
import { apodos, nominados } from "@/lib/schema";
import { error, json, soloAdmin } from "@/lib/api";
import { normalClave, parsearApodos } from "@/lib/apodos";

export const dynamic = "force-dynamic";

export async function GET() {
  const a = await soloAdmin();
  if (a.error) return a.error;
  await dbLista();
  const filas = await db.select().from(apodos);
  return json({ apodos: filas.sort((a, b) => a.nombre.localeCompare(b.nombre)) });
}

// Reemplaza la lista entera con lo que viene en el texto ("onore=Tomi" por línea)
export async function PUT(req: Request) {
  const a = await soloAdmin();
  if (a.error) return a.error;
  const b = (await req.json().catch(() => null)) as { texto?: string } | null;
  if (typeof b?.texto !== "string") return error("Falta la lista.");
  const { pares, malas } = parsearApodos(b.texto);
  if (malas.length) return error(`No entendí estas líneas: ${malas.slice(0, 3).join(" · ")}. Tienen que ser "nombre de discord=nombre real".`);
  await dbLista();

  await db.delete(apodos);
  const unicos = new Map(pares.map((p) => [p.clave, p.nombre]));
  for (const [clave, nombre] of unicos) await db.insert(apodos).values({ clave, nombre });

  // Los ganadores de cada mes que quedaron con el nombre de Discord pasan al nombre real
  const mensuales = await db.select().from(nominados).where(eq(nominados.categoriaId, CATEGORIA_MENSUAL));
  let renombrados = 0;
  for (const n of mensuales) {
    const nuevo = unicos.get(normalClave(n.nombre));
    if (nuevo && nuevo !== n.nombre) {
      await db.update(nominados).set({ nombre: nuevo }).where(and(eq(nominados.id, n.id)));
      renombrados++;
    }
  }
  return json({ ok: true, guardados: unicos.size, renombrados });
}
