import type { NextRequest } from "next/server";
import { usuarioActual } from "@/lib/auth";
import { ganadoresDelAnio, leerConfig } from "@/lib/datos";
import { anioEdicion, leerPersonas } from "@/lib/premios";
import { error, json } from "@/lib/api";
import { leerApodos, normalClave } from "@/lib/apodos";

export const dynamic = "force-dynamic";


// El resumen del año de quien entra (los admins pueden ver el de cualquiera con ?id=)
export async function GET(req: NextRequest) {
  const u = await usuarioActual();
  if (!u) return error("Tenés que iniciar sesión.", 401);
  const config = await leerConfig();
  if (!config.tuAnioPublico && !u.esAdmin) return json({ publicado: false });

  const anio = Number(req.nextUrl.searchParams.get("anio")) || anioEdicion();
  const pedido = req.nextUrl.searchParams.get("id");
  const id = u.esAdmin && pedido ? pedido : u.id;
  const personas = (await leerPersonas(anio)) ?? {};
  const persona = personas[id] ?? null;

  // Puesto en el ranking de "te anotaron"
  const ranking = Object.entries(personas)
    .filter(([, p]) => p.anotado > 0)
    .sort((a, b) => b[1].anotado - a[1].anotado);
  const puesto = ranking.findIndex(([k]) => k === id);
  const totalFrases = ranking.reduce((s, [, p]) => s + p.anotado, 0);

  // Nombre real según la lista de Nombres de Admin ("onore" -> "Tomi")
  const apodos = await leerApodos();
  const real = (t: string) => normalClave(apodos.get(normalClave(t)) ?? t);

  const meses = persona
    ? (await ganadoresDelAnio(anio))
        // Por ID de Discord; si el ganador no está vinculado, por nombre
        .filter((g) => (g.discordUserId ? g.discordUserId === id : real(g.nombre) === real(persona.nombre)))
        .map((g) => ({ mes: g.mes, frase: g.descripcion }))
    : [];

  return json({
    publicado: config.tuAnioPublico,
    anio,
    persona,
    puesto: puesto >= 0 ? puesto + 1 : null,
    deCuantos: ranking.length,
    totalFrases,
    meses,
    // para que los admins puedan elegir a quién mirar
    personas: u.esAdmin
      ? Object.entries(personas)
          .map(([k, p]) => ({ id: k, nombre: p.nombre }))
          .sort((a, b) => a.nombre.localeCompare(b.nombre))
      : undefined,
  });
}
