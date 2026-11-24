import type { NextRequest } from "next/server";
import { aniosConDatos, leerEstadisticas, nombrePremioMensual } from "@/lib/datos";
import { json, soloAdmin } from "@/lib/api";

export const dynamic = "force-dynamic";

// Rankings del año (menciones, mensajes, imágenes) y ganadores con votos: solo para admins
export async function GET(req: NextRequest) {
  const a = await soloAdmin();
  if (a.error) return a.error;
  const anio = Number(req.nextUrl.searchParams.get("anio")) || new Date().getFullYear();
  const [datos, anios, premio] = await Promise.all([leerEstadisticas(anio), aniosConDatos(), nombrePremioMensual()]);
  return json({ ...datos, anios, premio });
}
