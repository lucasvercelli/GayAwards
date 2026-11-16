import type { NextRequest } from "next/server";
import { error, json, soloAdmin } from "@/lib/api";
import { archivoATexto, guardarArchivo, leerArchivo, parsearArchivo } from "@/lib/archivo";
import { anioEdicion } from "@/lib/premios";

export const dynamic = "force-dynamic";

// Ganadores de galas anteriores: "Categoría: Ganador" por línea
export async function GET(req: NextRequest) {
  const a = await soloAdmin();
  if (a.error) return a.error;
  const anio = Number(req.nextUrl.searchParams.get("anio")) || anioEdicion() - 1;
  const ar = await leerArchivo(anio);
  return json({ anio, texto: ar ? archivoATexto(ar) : "" });
}

export async function PUT(req: Request) {
  const a = await soloAdmin();
  if (a.error) return a.error;
  const b = (await req.json().catch(() => null)) as { anio?: number; texto?: string } | null;
  const anio = Number(b?.anio);
  if (!anio || anio < 2015 || anio >= anioEdicion()) return error("Elegí un año anterior al de esta gala.");
  const { premios, malas } = parsearArchivo(b?.texto ?? "");
  if (malas.length) return error(`No entendí: ${malas.slice(0, 3).join(" · ")}. Tiene que ser "Categoría: Ganador".`);
  await guardarArchivo({ anio, premios });
  return json({ ok: true, premios: premios.length });
}
