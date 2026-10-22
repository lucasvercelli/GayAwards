import type { NextRequest } from "next/server";
import { aniosConDatos, leerEstadisticas } from "@/lib/datos";
import { json, soloAdmin } from "@/lib/api";

export const dynamic = "force-dynamic";

// Rankings del año (menciones, mensajes, imágenes) y ganadores con votos: solo para admins
export async function GET(req: NextRequest) {
  const a = await soloAdmin();
  if (a.error) return a.error;
  const anio = Number(req.nextUrl.searchParams.get("anio")) || new Date().getFullYear();
  const [datos, anios] = await Promise.all([leerEstadisticas(anio), aniosConDatos()]);
  return json({ ...datos, anios });
}
