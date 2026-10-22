import { db, dbLista } from "@/lib/db";
import { ordenes } from "@/lib/schema";
import { error, json, soloAdmin } from "@/lib/api";
import { guardarConfigBot, leerConfigBot, leerEstadoBot, TIPOS_ORDEN, ultimasOrdenes, type ConfigBot } from "@/lib/bot";

export const dynamic = "force-dynamic";

// Estado del bot, su configuración y las últimas órdenes
export async function GET() {
  const a = await soloAdmin();
  if (a.error) return a.error;
  const [{ estado, visto }, config, lista] = await Promise.all([leerEstadoBot(), leerConfigBot(), ultimasOrdenes()]);
  return json({
    estado,
    visto,
    conectado: visto !== null && Date.now() - visto < 2.5 * 60_000,
    config,
    ordenes: lista,
  });
}

// Pedirle algo al bot
export async function POST(req: Request) {
  const a = await soloAdmin();
  if (a.error) return a.error;
  const b = (await req.json().catch(() => null)) as { tipo?: string; args?: Record<string, unknown> } | null;
  if (!b?.tipo || !(TIPOS_ORDEN as readonly string[]).includes(b.tipo)) return error("No sé qué pedirle al bot.");
  await dbLista();
  const ahora = Date.now();
  const [o] = await db
    .insert(ordenes)
    .values({
      tipo: b.tipo,
      args: JSON.stringify(b.args ?? {}),
      pedidoPor: a.usuario.id,
      pedidoPorNombre: a.usuario.nombre ?? null,
      creadoEn: ahora,
      actualizadoEn: ahora,
    })
    .returning({ id: ordenes.id });
  return json({ ok: true, id: o.id });
}

// Cambiar la configuración del bot
export async function PATCH(req: Request) {
  const a = await soloAdmin();
  if (a.error) return a.error;
  const b = (await req.json().catch(() => ({}))) as Partial<ConfigBot>;
  return json({ config: await guardarConfigBot(b) });
}
