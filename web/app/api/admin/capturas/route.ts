import { eq } from "drizzle-orm";
import { db, dbLista } from "@/lib/db";
import { config } from "@/lib/schema";
import { error, json, soloAdmin } from "@/lib/api";
import { anioEdicion, leerJson } from "@/lib/premios";

export const dynamic = "force-dynamic";

// Lo que sube el bot (todas las fotos del canal del año, cuenten o no)
export type CapturaBot = {
  message_id: string;
  canal_id: string;
  autor: string;
  autor_id: string;
  fecha: string;
  fotos: number;
  texto: string;
  url: string;
  no_cuenta: string | null; // motivo por el que el bot no la cuenta
};

type Marca = "ia" | "captura";

async function leerMarcas() {
  return (await leerJson<Record<string, Marca>>("fotos_marcadas")) ?? {};
}

export async function GET(req: Request) {
  const a = await soloAdmin();
  if (a.error) return a.error;
  const anio = Number(new URL(req.url).searchParams.get("anio")) || anioEdicion();
  const [capturas, marcas, [act]] = await Promise.all([
    leerJson<CapturaBot[]>(`capturas_${anio}`),
    leerMarcas(),
    db.select().from(config).where(eq(config.clave, `estadisticas_${anio}`)),
  ]);
  return json({ anio, capturas: capturas ? [...capturas].reverse() : null, marcas, actualizado: act?.valor ?? null });
}

// Marcar una foto: "ia" = no cuenta, "captura" = cuenta sí o sí, null = que decida el bot
export async function POST(req: Request) {
  const a = await soloAdmin();
  if (a.error) return a.error;
  const b = (await req.json().catch(() => null)) as { messageId?: string; marca?: Marca | null } | null;
  if (!b?.messageId || !/^\d{5,25}$/.test(b.messageId)) return error("Falta la foto.");
  if (b.marca && b.marca !== "ia" && b.marca !== "captura") return error("Marca desconocida.");
  await dbLista();
  const marcas = await leerMarcas();
  if (b.marca) marcas[b.messageId] = b.marca;
  else delete marcas[b.messageId];
  const valor = JSON.stringify(marcas);
  await db.insert(config).values({ clave: "fotos_marcadas", valor }).onConflictDoUpdate({ target: config.clave, set: { valor } });
  return json({ ok: true, marcas });
}
