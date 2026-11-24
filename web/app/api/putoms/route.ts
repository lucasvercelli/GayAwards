import type { NextRequest } from "next/server";
import { usuarioActual } from "@/lib/auth";
import { aniosConGanadores, ganadoresDelAnio, nombrePremioMensual } from "@/lib/datos";
import { error, json } from "@/lib/api";

export const dynamic = "force-dynamic";

// Las frases ganadoras de cada mes (sin votos: solo quién y qué)
export async function GET(req: NextRequest) {
  const u = await usuarioActual();
  if (!u) return error("Tenés que iniciar sesión.", 401);
  const anio = Number(req.nextUrl.searchParams.get("anio")) || new Date().getFullYear();
  const [ganadores, anios, premio] = await Promise.all([ganadoresDelAnio(anio), aniosConGanadores(), nombrePremioMensual()]);
  return json({
    anio,
    anios,
    premio,
    ganadores: ganadores.map((g) => ({ id: g.id, nombre: g.nombre, descripcion: g.descripcion, mes: g.mes, discordUrl: g.discordUrl })),
  });
}
