import type { NextRequest } from "next/server";
import { usuarioActual } from "@/lib/auth";
import { aniosConDatos, leerEstadisticas } from "@/lib/datos";
import { error, json } from "@/lib/api";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const u = await usuarioActual();
  if (!u) return error("Tenés que iniciar sesión.", 401);
  const anio = Number(req.nextUrl.searchParams.get("anio")) || new Date().getFullYear();
  const [datos, anios] = await Promise.all([leerEstadisticas(anio), aniosConDatos()]);
  // "El más anotado" es una categoría de la gala: el ranking de menciones solo lo ven los admins
  if (!u.esAdmin) return json({ ...datos, menciones: [], anios, mencionesSoloAdmins: true });
  return json({ ...datos, anios, mencionesSoloAdmins: true });
}
