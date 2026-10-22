import { and, eq, lt } from "drizzle-orm";
import { db, dbLista } from "@/lib/db";
import { ordenes } from "@/lib/schema";
import { error, esElBot, json } from "@/lib/api";
import { guardarEstadoBot, leerConfigBot, type EstadoBot } from "@/lib/bot";
import { leerConfig } from "@/lib/datos";

export const dynamic = "force-dynamic";

// El bot avisa que está vivo cada 30 segundos y se lleva las órdenes pendientes y su configuración
export async function POST(req: Request) {
  if (!esElBot(req)) return error("No autorizado", 401);
  const b = (await req.json().catch(() => ({}))) as { estado?: EstadoBot };
  await dbLista();
  if (b.estado) await guardarEstadoBot(b.estado);

  // Si una orden quedó "en curso" más de 15 minutos (el bot se reinició en el medio), se da por fallada
  const ahora = Date.now();
  await db
    .update(ordenes)
    .set({ estado: "error", resultado: "El bot se reinició antes de terminar. Probá de nuevo.", actualizadoEn: ahora })
    .where(and(eq(ordenes.estado, "en_curso"), lt(ordenes.actualizadoEn, ahora - 15 * 60_000)));

  const pendientes = await db.select().from(ordenes).where(eq(ordenes.estado, "pendiente")).orderBy(ordenes.id).limit(5);
  for (const o of pendientes) {
    await db.update(ordenes).set({ estado: "en_curso", actualizadoEn: ahora }).where(eq(ordenes.id, o.id));
  }
  const [bot, web] = await Promise.all([leerConfigBot(), leerConfig()]);
  return json({
    ordenes: pendientes.map((o) => ({ id: o.id, tipo: o.tipo, args: JSON.parse(o.args || "{}"), pedido_por: o.pedidoPor })),
    config: {
      encuesta_auto: bot.encuestaAuto,
      hora_encuesta: bot.horaEncuesta,
      duracion_encuesta: bot.duracionEncuesta,
      hora_aviso: bot.horaAviso,
      canal_avisos: web.canalAvisos,
      aviso_diario: web.avisoDiario,
    },
  });
}
