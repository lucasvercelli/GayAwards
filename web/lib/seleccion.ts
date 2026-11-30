import { eq } from "drizzle-orm";
import { db, dbLista } from "@/lib/db";
import { config } from "@/lib/schema";

// Frases elegidas a mano para el PUTOM de un mes: el bot las usa el día 1 en vez de las más reaccionadas
export type FraseElegida = {
  id: string;
  texto: string;
  acusado: string | null;
  reacciones: number;
  url: string;
  // Cómo sale en la encuesta según el bot ("Tomi: me la como") y, si la dejaron prolija a mano, el texto editado
  opcion?: string | null;
  editado?: string | null;
};

/** Texto editado a mano: un renglón, sin espacios de más, hasta 300 letras (Discord corta la opción en 55) */
export const limpiarEditado = (t: unknown) =>
  typeof t === "string" && t.trim() ? t.replace(/\s+/g, " ").trim().slice(0, 300) : null;
export type Seleccion = { mes: string; frases: FraseElegida[]; guardadoPor: string | null; guardadoEn: number };

const clave = (mes: string) => `seleccion_${mes}`;
export const mesValido = (mes: unknown): mes is string => typeof mes === "string" && /^\d{4}-\d{2}$/.test(mes);

export async function leerSeleccion(mes: string): Promise<Seleccion | null> {
  await dbLista();
  const [f] = await db.select().from(config).where(eq(config.clave, clave(mes)));
  if (!f?.valor) return null;
  try {
    return JSON.parse(f.valor) as Seleccion;
  } catch {
    return null;
  }
}

export async function guardarSeleccion(s: Seleccion) {
  await dbLista();
  const valor = JSON.stringify(s);
  await db.insert(config).values({ clave: clave(s.mes), valor }).onConflictDoUpdate({ target: config.clave, set: { valor } });
}

export async function borrarSeleccion(mes: string) {
  await dbLista();
  await db.delete(config).where(eq(config.clave, clave(mes)));
}
