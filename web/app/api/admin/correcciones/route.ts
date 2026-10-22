import { eq } from "drizzle-orm";
import { db, dbLista } from "@/lib/db";
import { config, correcciones } from "@/lib/schema";
import { error, json, soloAdmin } from "@/lib/api";
import { anioEdicion, leerPersonas } from "@/lib/premios";
import { parsearLinkDiscord } from "@/lib/discord";

export const dynamic = "force-dynamic";

type Dialogo = {
  message_id: string;
  url: string;
  texto: string;
  autor: string;
  fecha: string;
  hablantes: { id: string; nombre: string }[];
  acusado_id: string | null;
};

// Frases con varias personas (las sube el bot) + correcciones hechas + lista de personas
export async function GET() {
  const a = await soloAdmin();
  if (a.error) return a.error;
  await dbLista();
  const anio = anioEdicion();
  const [fila] = await db.select().from(config).where(eq(config.clave, `dialogos_${anio}`));
  let dialogos: Dialogo[] = [];
  try {
    dialogos = fila ? (JSON.parse(fila.valor) as Dialogo[]) : [];
  } catch {
    dialogos = [];
  }
  const hechas = await db.select().from(correcciones);
  const personas = Object.entries((await leerPersonas(anio)) ?? {})
    .map(([id, p]) => ({ id, nombre: p.nombre }))
    .sort((x, y) => x.nombre.localeCompare(y.nombre));
  return json({ anio, dialogos: dialogos.reverse(), correcciones: hechas, personas });
}

// Elegir para quién cuenta una frase. acusadoId null = no cuenta.
export async function POST(req: Request) {
  const a = await soloAdmin();
  if (a.error) return a.error;
  const b = (await req.json().catch(() => ({}))) as {
    messageId?: string;
    link?: string;
    acusadoId?: string | null;
    acusadoNombre?: string | null;
    texto?: string;
    url?: string;
  };
  let messageId = b.messageId;
  let url = b.url ?? null;
  if (!messageId && b.link) {
    const l = parsearLinkDiscord(b.link);
    if (!l) return error("Ese link no parece de un mensaje de Discord. Copialo con click derecho → Copiar enlace del mensaje.");
    messageId = l.messageId;
    url = b.link.trim();
  }
  if (!messageId || !/^\d+$/.test(messageId)) return error("Falta el mensaje.");
  await dbLista();
  const valores = {
    messageId,
    acusadoId: b.acusadoId || null,
    acusadoNombre: b.acusadoId ? b.acusadoNombre ?? null : null,
    texto: b.texto ?? null,
    url,
    actualizadoEn: Date.now(),
  };
  await db
    .insert(correcciones)
    .values(valores)
    .onConflictDoUpdate({ target: correcciones.messageId, set: valores });
  return json({ ok: true });
}

// Volver a lo automático
export async function DELETE(req: Request) {
  const a = await soloAdmin();
  if (a.error) return a.error;
  const { messageId } = (await req.json().catch(() => ({}))) as { messageId?: string };
  if (!messageId) return error("Falta el mensaje.");
  await dbLista();
  await db.delete(correcciones).where(eq(correcciones.messageId, messageId));
  return json({ ok: true });
}
