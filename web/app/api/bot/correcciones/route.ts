import { db, dbLista } from "@/lib/db";
import { correcciones } from "@/lib/schema";
import { error, esElBot, json } from "@/lib/api";

export const dynamic = "force-dynamic";

// El bot pide acá las frases corregidas a mano antes de calcular
export async function GET(req: Request) {
  if (!esElBot(req)) return error("No autorizado", 401);
  await dbLista();
  const filas = await db.select().from(correcciones);
  return json({
    correcciones: filas.map((c) => ({ message_id: c.messageId, acusado_id: c.acusadoId, acusado_nombre: c.acusadoNombre })),
  });
}
