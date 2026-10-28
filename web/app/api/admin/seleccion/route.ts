import type { NextRequest } from "next/server";
import { error, json, soloAdmin } from "@/lib/api";
import { borrarSeleccion, guardarSeleccion, leerSeleccion, mesValido, type FraseElegida } from "@/lib/seleccion";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const a = await soloAdmin();
  if (a.error) return a.error;
  const mes = req.nextUrl.searchParams.get("mes");
  if (!mesValido(mes)) return error("Falta el mes (AAAA-MM).");
  return json({ seleccion: await leerSeleccion(mes) });
}

// Guardar las frases elegidas para el PUTOM de ese mes (de 2 a 10)
export async function PUT(req: Request) {
  const a = await soloAdmin();
  if (a.error) return a.error;
  const b = (await req.json().catch(() => null)) as { mes?: string; frases?: FraseElegida[] } | null;
  if (!mesValido(b?.mes)) return error("Falta el mes (AAAA-MM).");
  const frases = (b.frases ?? []).filter((f) => f && typeof f.id === "string").slice(0, 10);
  if (frases.length < 2) return error("Elegí al menos 2 frases.");
  await guardarSeleccion({ mes: b.mes, frases, guardadoPor: a.usuario.nombre ?? null, guardadoEn: Date.now() });
  return json({ ok: true, seleccion: await leerSeleccion(b.mes) });
}

export async function DELETE(req: Request) {
  const a = await soloAdmin();
  if (a.error) return a.error;
  const b = (await req.json().catch(() => null)) as { mes?: string } | null;
  if (!mesValido(b?.mes)) return error("Falta el mes (AAAA-MM).");
  await borrarSeleccion(b.mes);
  return json({ ok: true });
}
