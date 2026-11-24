import { db, dbLista } from "@/lib/db";
import { apodos, correcciones } from "@/lib/schema";
import { leerJson } from "@/lib/premios";
import { error, esElBot, json } from "@/lib/api";

export const dynamic = "force-dynamic";

// El bot pide acá las frases corregidas a mano y los nombres reales antes de calcular
export async function GET(req: Request) {
  if (!esElBot(req)) return error("No autorizado", 401);
  await dbLista();
  const filas = await db.select().from(correcciones);
  const nombres = await db.select().from(apodos);
  return json({
    // Admin → Capturas: message_id → "ia" (no cuenta) / "captura" (cuenta sí o sí)
    fotos: (await leerJson<Record<string, string>>("fotos_marcadas")) ?? {},
    apodos: Object.fromEntries(nombres.map((n) => [n.clave, n.nombre])),
    correcciones: filas.map((c) => ({ message_id: c.messageId, acusado_id: c.acusadoId, acusado_nombre: c.acusadoNombre })),
  });
}
