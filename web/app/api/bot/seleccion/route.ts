import type { NextRequest } from "next/server";
import { error, esElBot, json } from "@/lib/api";
import { leerSeleccion, mesValido } from "@/lib/seleccion";

export const dynamic = "force-dynamic";

// El bot pregunta, antes de publicar el PUTOM, si eligieron las frases a mano
export async function GET(req: NextRequest) {
  if (!esElBot(req)) return error("No autorizado", 401);
  const mes = req.nextUrl.searchParams.get("mes");
  if (!mesValido(mes)) return error("Falta el mes (AAAA-MM).");
  const s = await leerSeleccion(mes);
  return json({ ids: s?.frases.map((f) => f.id) ?? [] });
}
