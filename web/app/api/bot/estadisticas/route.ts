import { and, eq } from "drizzle-orm";
import { db, dbLista } from "@/lib/db";
import { config, estadisticas } from "@/lib/schema";
import { error, esElBot, json } from "@/lib/api";

const TIPOS = ["mensajes", "menciones", "imagenes"] as const;

// El bot sube acá los recuentos del año. Reemplaza lo que había para ese año.
export async function POST(req: Request) {
  if (!esElBot(req)) return error("No autorizado", 401);
  const b = (await req.json().catch(() => null)) as
    | ({ anio?: number } & Partial<Record<(typeof TIPOS)[number], Record<string, number>>>)
    | null;
  const anio = Number(b?.anio);
  if (!b || !anio) return error("Falta el año.");
  await dbLista();

  for (const tipo of TIPOS) {
    const datos = b[tipo];
    if (!datos) continue;
    await db.delete(estadisticas).where(and(eq(estadisticas.anio, anio), eq(estadisticas.tipo, tipo)));
    const filas = Object.entries(datos)
      .filter(([, n]) => Number(n) > 0)
      .map(([usuario, n]) => ({ anio, tipo, usuario, cantidad: Number(n) }));
    for (let i = 0; i < filas.length; i += 100) {
      await db.insert(estadisticas).values(filas.slice(i, i + 100));
    }
  }
  const ahora = new Date().toISOString();
  await db
    .insert(config)
    .values({ clave: `estadisticas_${anio}`, valor: ahora })
    .onConflictDoUpdate({ target: config.clave, set: { valor: ahora } });
  return json({ ok: true });
}
