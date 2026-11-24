import { desc, eq, inArray } from "drizzle-orm";
import { db, dbLista } from "@/lib/db";
import { config, ordenes } from "@/lib/schema";

// Lo que se puede pedirle al bot desde Admin
export const TIPOS_ORDEN = [
  "estadisticas", // recalcular y subir a la página
  "aviso", // publicar ya el aviso del día
  "probar_avisos", // vista previa por privado a quien lo pidió
  "cerrar_encuestas", // anunciar las encuestas que terminaron
  "encuesta_auto", // publicar la encuesta del mes con las más reaccionadas
  "candidatas", // traer las frases de un mes para elegir a mano
  "probar_encuesta", // la encuesta del mes por privado, de prueba
  "encuesta_manual", // publicar la encuesta con las frases elegidas
  "importar", // encuestas viejas: vista previa o cargar
  "mensaje", // mandar un mensaje como el bot
  "imagenes", // HTML con las capturas del año, por privado
  "roles", // roles de Discord para los ganadores (vista previa o entregar)
] as const;
export type TipoOrden = (typeof TIPOS_ORDEN)[number];

// Ajustes del bot que se cambian desde Admin (si no hay, el bot usa sus variables de entorno)
export type ConfigBot = {
  encuestaAuto: boolean;
  horaEncuesta: number | null;
  duracionEncuesta: number | null;
  horaAviso: number | null;
};

const CLAVES = {
  encuestaAuto: "bot_encuesta_auto",
  horaEncuesta: "bot_hora_encuesta",
  duracionEncuesta: "bot_duracion_encuesta",
  horaAviso: "bot_hora_aviso",
} as const;

export async function leerConfigBot(): Promise<ConfigBot> {
  await dbLista();
  const filas = await db.select().from(config).where(inArray(config.clave, Object.values(CLAVES)));
  const m = Object.fromEntries(filas.map((f) => [f.clave, f.valor]));
  const num = (v?: string) => (v === undefined || v === "" ? null : Number(v));
  return {
    encuestaAuto: m[CLAVES.encuestaAuto] !== "0", // prendida salvo que la apaguen
    horaEncuesta: num(m[CLAVES.horaEncuesta]),
    duracionEncuesta: num(m[CLAVES.duracionEncuesta]),
    horaAviso: num(m[CLAVES.horaAviso]),
  };
}

export async function guardarConfigBot(c: Partial<ConfigBot>) {
  await dbLista();
  const poner = (clave: string, valor: string) =>
    db.insert(config).values({ clave, valor }).onConflictDoUpdate({ target: config.clave, set: { valor } });
  if (c.encuestaAuto !== undefined) await poner(CLAVES.encuestaAuto, c.encuestaAuto ? "1" : "0");
  const rango = (v: number | null | undefined, min: number, max: number) =>
    v === null || v === undefined || Number.isNaN(v) ? "" : String(Math.min(max, Math.max(min, Math.round(v))));
  if (c.horaEncuesta !== undefined) await poner(CLAVES.horaEncuesta, rango(c.horaEncuesta, 0, 23));
  if (c.duracionEncuesta !== undefined) await poner(CLAVES.duracionEncuesta, rango(c.duracionEncuesta, 1, 168));
  if (c.horaAviso !== undefined) await poner(CLAVES.horaAviso, rango(c.horaAviso, 0, 23));
  return leerConfigBot();
}

export type EstadoBot = {
  version?: string;
  prendidoDesde?: string;
  servidor?: string | null;
  canalFrases?: { id: string; nombre: string } | null;
  canalAvisos?: { id: string; nombre: string } | null;
  canales?: { id: string; nombre: string }[];
  permisos?: { donde: string; que: string; ok: boolean }[];
  proximaEncuesta?: string | null;
  ultimasEstadisticas?: string | null;
  horas?: { encuesta: number; aviso: number; estadisticas: number; duracion: number };
};

export async function leerEstadoBot(): Promise<{ estado: EstadoBot | null; visto: number | null }> {
  await dbLista();
  const [f] = await db.select().from(config).where(eq(config.clave, "bot_estado"));
  if (!f) return { estado: null, visto: null };
  try {
    const x = JSON.parse(f.valor) as { estado: EstadoBot; visto: number };
    return { estado: x.estado, visto: x.visto };
  } catch {
    return { estado: null, visto: null };
  }
}

export async function guardarEstadoBot(estado: EstadoBot) {
  await dbLista();
  const valor = JSON.stringify({ estado, visto: Date.now() });
  await db.insert(config).values({ clave: "bot_estado", valor }).onConflictDoUpdate({ target: config.clave, set: { valor } });
}

export async function ultimasOrdenes(n = 25) {
  await dbLista();
  const filas = await db.select().from(ordenes).orderBy(desc(ordenes.id)).limit(n);
  return filas.map((o) => ({
    ...o,
    args: JSON.parse(o.args || "{}") as Record<string, unknown>,
    datos: o.datos ? (JSON.parse(o.datos) as unknown) : null,
  }));
}
