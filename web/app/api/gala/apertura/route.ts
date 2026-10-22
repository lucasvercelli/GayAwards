import { and, eq, sql } from "drizzle-orm";
import { db, dbLista, CATEGORIA_MENSUAL } from "@/lib/db";
import { estadisticas, nominados } from "@/lib/schema";
import { error, json, soloAdmin } from "@/lib/api";
import { anioEdicion, leerJson, leerPersonas } from "@/lib/premios";

export const dynamic = "force-dynamic";

type Resumen = {
  mensajes: number;
  anotaciones: number;
  dialogos: number;
  por_mes?: Record<string, number>;
  por_hora?: Record<string, number>;
};

// Números del año para abrir la gala. Nada que adelante a un ganador.
export async function GET() {
  const a = await soloAdmin();
  if (a.error) return a.error;
  await dbLista();
  const anio = anioEdicion();
  const resumen = await leerJson<Resumen>(`resumen_${anio}`);
  const personas = (await leerPersonas(anio)) ?? {};
  const anotadas = Object.values(personas).filter((p) => p.anotado > 0).length;
  const frasesPersonas = Object.values(personas).reduce((s, p) => s + (p.anotado || 0), 0);
  const [cap] = await db
    .select({ n: sql<number>`coalesce(sum(${estadisticas.cantidad}), 0)` })
    .from(estadisticas)
    .where(and(eq(estadisticas.anio, anio), eq(estadisticas.tipo, "imagenes")));
  const [putoms] = await db
    .select({ n: sql<number>`count(distinct ${nominados.mes})` })
    .from(nominados)
    .where(and(eq(nominados.categoriaId, CATEGORIA_MENSUAL), sql`substr(${nominados.mes}, 1, 4) = ${String(anio)}`));

  const porMes = Array.from({ length: 12 }, (_, i) => Number(resumen?.por_mes?.[String(i + 1)] ?? 0));
  const porHora = Array.from({ length: 24 }, (_, i) => Number(resumen?.por_hora?.[String(i)] ?? 0));
  const frases = resumen?.anotaciones ?? frasesPersonas;
  if (!frases) return error("Todavía no hay datos del año: corré /estadisticas en Discord.", 404);

  return json({
    anio,
    mensajes: resumen?.mensajes ?? null,
    frases,
    dialogos: resumen?.dialogos ?? null,
    personas: anotadas,
    capturas: Number(cap?.n ?? 0),
    putoms: Number(putoms?.n ?? 0),
    porMes: porMes.some(Boolean) ? porMes : null,
    porHora: porHora.some(Boolean) ? porHora : null,
  });
}
