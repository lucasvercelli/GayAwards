import { eq, like } from "drizzle-orm";
import { db, dbLista } from "@/lib/db";
import { config } from "@/lib/schema";

// Ganadores de galas de otros años, para el Salón de la Fama y sus diplomas
export type PremioArchivo = { categoriaId: string; titulo: string; ganadores: { nombre: string; frase: string | null }[] };
export type Archivo = { anio: number; premios: PremioArchivo[] };

const clave = (anio: number) => `archivo_${anio}`;

export const slug = (t: string) =>
  t
    .normalize("NFD")
    .replace(/\p{Mn}/gu, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");

/** "Llorón de Oro: Nico" por línea; con empate "Saba, Tomi"; con frase: "Puto de Oro: Feli - frase" */
export function parsearArchivo(texto: string): { premios: PremioArchivo[]; malas: string[] } {
  const premios: PremioArchivo[] = [];
  const malas: string[] = [];
  for (const linea of texto.split(/\r?\n/)) {
    const l = linea.trim();
    if (!l) continue;
    const m = l.match(/^(.+?)\s*:\s*(.+)$/);
    if (!m) {
      malas.push(l);
      continue;
    }
    const [quien, ...resto] = m[2].split(/\s+[-–—]\s+/);
    const frase = resto.join(" - ").trim().replace(/^["“]|["”]$/g, "") || null;
    const ganadores = quien
      .split(/\s*,\s*/)
      .map((n) => n.trim())
      .filter(Boolean)
      .map((nombre) => ({ nombre, frase }));
    premios.push({ categoriaId: slug(m[1]), titulo: m[1].trim(), ganadores });
  }
  return { premios, malas };
}

export function archivoATexto(a: Archivo) {
  return a.premios
    .map((p) => `${p.titulo}: ${p.ganadores.map((g) => g.nombre).join(", ")}${p.ganadores[0]?.frase ? ` - ${p.ganadores[0].frase}` : ""}`)
    .join("\n");
}

export async function leerArchivo(anio: number): Promise<Archivo | null> {
  await dbLista();
  const [f] = await db.select().from(config).where(eq(config.clave, clave(anio)));
  if (!f?.valor) return null;
  try {
    return JSON.parse(f.valor) as Archivo;
  } catch {
    return null;
  }
}

export async function guardarArchivo(a: Archivo) {
  await dbLista();
  const valor = JSON.stringify(a);
  await db.insert(config).values({ clave: clave(a.anio), valor }).onConflictDoUpdate({ target: config.clave, set: { valor } });
}

export async function aniosDelArchivo(): Promise<number[]> {
  await dbLista();
  const filas = await db.select({ clave: config.clave }).from(config).where(like(config.clave, "archivo_%"));
  return filas.map((f) => Number(f.clave.slice(8))).filter((n) => n > 2000).sort((a, b) => b - a);
}
