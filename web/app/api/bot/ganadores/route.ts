import { nombrePremioMensual } from "@/lib/datos";
import { and, eq } from "drizzle-orm";
import { db, dbLista, CATEGORIA_MENSUAL } from "@/lib/db";
import { categorias, nominados } from "@/lib/schema";
import { error, esElBot, json } from "@/lib/api";

type Ganador = {
  texto: string;
  acusado?: string | null;
  acusado_id?: string | null;
  autor?: string | null;
  url?: string | null;
  channel_id?: string | null;
  message_id?: string | null;
  votos?: number;
};

const MESES = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];

// El bot manda acá a los ganadores de cada encuesta mensual → quedan nominados a Puto de Oro.
export async function POST(req: Request) {
  if (!esElBot(req)) return error("No autorizado", 401);
  const b = (await req.json().catch(() => null)) as { mes?: string; ganadores?: Ganador[] } | null;
  if (!b?.mes || !/^\d{4}-\d{2}$/.test(b.mes) || !Array.isArray(b.ganadores) || !b.ganadores.length) {
    return error("Faltan datos: mes (AAAA-MM) y ganadores.");
  }
  await dbLista();

  const [cat] = await db.select().from(categorias).where(eq(categorias.id, CATEGORIA_MENSUAL));
  if (!cat) {
    await db.insert(categorias).values({
      id: CATEGORIA_MENSUAL,
      titulo: "Puto de Oro",
      descripcion: "El que nadie quiere, pero todos anhelan. Compiten los ganadores de cada mes.",
      emoji: "👑",
      orden: 99,
    });
  }

  const mesNombre = MESES[Number(b.mes.slice(5)) - 1];
  let guardados = 0;
  for (const g of b.ganadores) {
    const datos = {
      nombre: g.acusado?.trim() || g.autor?.trim() || "Anónimo",
      descripcion: g.texto.trim(),
      emoji: "👑",
      discordUrl: g.url ?? null,
      discordChannelId: g.channel_id ?? null,
      discordMessageId: g.message_id ?? `${b.mes}-${guardados}`,
      mes: b.mes,
      autor: g.autor ?? null,
      votosEncuesta: g.votos ?? null,
      origen: "mensual",
      ...(g.acusado_id ? { discordUserId: g.acusado_id } : {}),
    };
    // Si el bot lo manda dos veces, actualiza en vez de duplicar
    const ya = await db
      .select({ id: nominados.id })
      .from(nominados)
      .where(and(eq(nominados.categoriaId, CATEGORIA_MENSUAL), eq(nominados.discordMessageId, datos.discordMessageId)));
    if (ya.length) {
      await db.update(nominados).set(datos).where(eq(nominados.id, ya[0].id));
    } else {
      await db.insert(nominados).values({ ...datos, categoriaId: CATEGORIA_MENSUAL, creadoEn: Date.now() });
    }
    guardados++;
  }
  return json({ ok: true, guardados, mensaje: `Ganadores de ${mesNombre} cargados en ${await nombrePremioMensual()}.` });
}
