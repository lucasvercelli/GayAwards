import type { NextRequest } from "next/server";
import { usuarioActual } from "@/lib/auth";
import { error, json } from "@/lib/api";
import { leerConfig } from "@/lib/datos";
import { anioEdicion } from "@/lib/premios";
import { aniosDelArchivo } from "@/lib/archivo";
import { premiosDeLaGala } from "@/lib/ganadores";

export const dynamic = "force-dynamic";

// Salón de la Fama: los ganadores de un año. Este año, cuando se publican (o para admins); los anteriores, siempre.
export async function GET(req: NextRequest) {
  const u = await usuarioActual();
  if (!u) return error("Tenés que iniciar sesión.", 401);
  const actual = anioEdicion();
  const publicados = (await leerConfig()).resultadosPublicos;
  const verActual = publicados || u.esAdmin;
  const anios = [...new Set([...(verActual ? [actual] : []), ...(await aniosDelArchivo())])].sort((a, b) => b - a);
  const pedido = Number(req.nextUrl.searchParams.get("anio")) || anios[0] || actual;
  if (pedido === actual && !verActual) {
    return json({ anio: pedido, anios, publicados, premios: [] });
  }
  const gala = await premiosDeLaGala(pedido);
  return json({ anio: pedido, anios, publicados: pedido === actual ? publicados : true, premios: gala?.premios ?? [] });
}
