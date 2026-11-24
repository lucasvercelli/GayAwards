import { sql } from "drizzle-orm";
import { db, dbLista } from "@/lib/db";
import { votos } from "@/lib/schema";
import { error, esElBot, json } from "@/lib/api";
import { categoriasConNominados, leerConfig } from "@/lib/datos";
import { leerApodos, normalClave } from "@/lib/apodos";

export const dynamic = "force-dynamic";

// Para el aviso diario del bot: si se puede votar y quiénes ya votaron (no qué votaron)
export async function GET(req: Request) {
  if (!esElBot(req)) return error("No autorizado", 401);
  await dbLista();
  const config = await leerConfig();
  const filas = await db
    .select({
      id: votos.votanteId,
      nombre: votos.votanteNombre,
      categorias: sql<number>`count(distinct ${votos.categoriaId})`,
      ultimo: sql<number>`max(${votos.actualizadoEn})`,
    })
    .from(votos)
    .groupBy(votos.votanteId);
  const apodos = await leerApodos();
  const categorias = (await categoriasConNominados()).filter((c) => c.tipo === "votacion" && c.nominados.length > 0).length;
  return json({
    abierta: config.votacionAbierta,
    avisar: config.avisoDiario,
    canal: config.canalAvisos,
    url: process.env.NEXTAUTH_URL ?? null,
    categorias,
    cierre: config.cierreVotacion,
    fechaGala: config.cuentaRegresiva ? config.fechaGala : null,
    votantes: filas
      .sort((a, b) => Number(a.ultimo) - Number(b.ultimo))
      .map((f) => ({ id: f.id, nombre: apodos.get(normalClave(f.nombre)) ?? f.nombre, categorias: Number(f.categorias) })),
  });
}
