import { eq } from "drizzle-orm";
import { db, dbLista, CATEGORIA_MENSUAL } from "@/lib/db";
import { categorias, nominados } from "@/lib/schema";
import { error, json, soloAdmin } from "@/lib/api";
import { nombreDe, parsearLinkDiscord, primeraImagen, separarFrase, traerMensaje } from "@/lib/discord";

// Agregar un nominado. Si pegás un link a un mensaje de Discord, se completa solo
// (frase, quién la dijo, imagen si tiene).
export async function POST(req: Request) {
  const a = await soloAdmin();
  if (a.error) return a.error;
  const b = (await req.json().catch(() => ({}))) as {
    categoriaId?: string;
    nombre?: string;
    descripcion?: string;
    emoji?: string;
    imagenUrl?: string;
    discordUrl?: string;
    mes?: string; // con "mensual": ganadora de ese mes cargada a mano (Putoms)
    mensual?: boolean;
  };
  if (b.mensual) {
    if (!b.mes || !/^\d{4}-(0[1-9]|1[0-2])$/.test(b.mes)) return error("Falta el mes (año-mes).");
    b.categoriaId = CATEGORIA_MENSUAL;
  }
  if (!b.categoriaId) return error("Elegí una categoría.");
  await dbLista();
  const [cat] = await db.select().from(categorias).where(eq(categorias.id, b.categoriaId));
  if (!cat) return error("Esa categoría no existe.");

  const nuevo: typeof nominados.$inferInsert = {
    categoriaId: cat.id,
    nombre: b.nombre?.trim() ?? "",
    descripcion: b.descripcion?.trim() ?? "",
    emoji: b.emoji?.trim() || "✨",
    imagenUrl: b.imagenUrl?.trim() || null,
    creadoEn: Date.now(),
    origen: b.mensual ? "mensual" : "manual",
    ...(b.mensual ? { mes: b.mes, emoji: "👑" } : {}),
  };

  if (b.discordUrl?.trim()) {
    const link = parsearLinkDiscord(b.discordUrl);
    if (!link) return error("Ese link no parece de un mensaje de Discord. Copialo con click derecho → Copiar enlace del mensaje.");
    nuevo.discordUrl = b.discordUrl.trim();
    nuevo.discordChannelId = link.channelId;
    nuevo.discordMessageId = link.messageId;
    const m = await traerMensaje(link.channelId, link.messageId);
    if (!m && !process.env.DISCORD_BOT_TOKEN) {
      return error("Para leer links de Discord falta configurar DISCORD_BOT_TOKEN en la página.");
    }
    if (!m) return error("No pude leer ese mensaje. ¿El bot tiene acceso a ese canal?");
    const { acusado, frase } = separarFrase(m);
    if (!nuevo.nombre) nuevo.nombre = acusado ?? nombreDe(m.author);
    if (!nuevo.descripcion) nuevo.descripcion = frase;
    nuevo.autor = nombreDe(m.author);
    nuevo.tieneImagenDiscord = primeraImagen(m) ? 1 : 0;
    if (!b.mensual) nuevo.mes = m.timestamp.slice(0, 7);
  }

  if (!nuevo.nombre) return error("Ponele un nombre al nominado.");
  try {
    const [fila] = await db.insert(nominados).values(nuevo).returning({ id: nominados.id });
    return json({ ok: true, id: fila.id });
  } catch {
    return error("Ese mensaje ya está nominado en esta categoría.");
  }
}
