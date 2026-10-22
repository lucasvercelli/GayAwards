import { db } from "@/lib/db";
import { apodos } from "@/lib/schema";
import { normalClave } from "@/lib/nombres";

export { normalClave, parsearApodos } from "@/lib/nombres";

export async function leerApodos(): Promise<Map<string, string>> {
  const filas = await db.select().from(apodos);
  return new Map(filas.map((f) => [normalClave(f.clave), f.nombre]));
}
