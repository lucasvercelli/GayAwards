import type { NextRequest } from "next/server";
import { usuarioActual } from "@/lib/auth";
import { ganadoresDelAnio, leerConfig, resultados } from "@/lib/datos";
import { anioEdicion, buscarPersona, leerPersonas } from "@/lib/premios";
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
  const cuenta = u.esAdmin && pedido ? pedido : u.id;
  const personas = (await leerPersonas(anio)) ?? {};
  // Con una cuenta secundaria (misma persona, otra cuenta de Discord) se ve el año de la principal
  const [id, persona] = buscarPersona(personas, cuenta) ?? [cuenta, null];
  const misIds = new Set([id, ...(persona?.otros_ids ?? [])]);

  // Puesto en el ranking de "te anotaron"
  const ranking = Object.entries(personas)
    .filter(([, p]) => p.anotado > 0)
    .sort((a, b) => b[1].anotado - a[1].anotado);
  const puesto = ranking.findIndex(([k]) => k === id);
  const totalFrases = ranking.reduce((s, [, p]) => s + p.anotado, 0);
  // Y en el de "anotaste"
  const anotan = Object.entries(personas)
    .filter(([, p]) => p.anoto > 0)
    .sort((a, b) => b[1].anoto - a[1].anoto);
  const puestoAnoto = anotan.findIndex(([k]) => k === id);
  // El año pasado (si estaba)
  const antesTodas = (await leerPersonas(anio - 1)) ?? {};
  const antes = [...misIds].map((i) => buscarPersona(antesTodas, i)?.[1]).find(Boolean) ?? null;

  // Nombre real según la lista de Nombres de Admin ("onore" -> "Tomi")
  const apodos = await leerApodos();
  const real = (t: string) => normalClave(apodos.get(normalClave(t)) ?? t);

  const meses = persona
    ? (await ganadoresDelAnio(anio))
        // Por ID de Discord; si el ganador no está vinculado, por nombre
        .filter((g) => (g.discordUserId ? misIds.has(g.discordUserId) : real(g.nombre) === real(persona.nombre)))
        .map((g) => ({ mes: g.mes, frase: g.descripcion }))
    : [];

  // En qué categorías estuvo nominado. Si ganó, solo se dice cuando los resultados ya están publicados.
  const yo = persona ? real(persona.nombre) : null;
  const esYo = (f: { nombre: string; discordUserId?: string | null }) =>
    f.discordUserId
      ? misIds.has(f.discordUserId)
      : f.nombre
          .split(/\s*(?:&|,|\+|\s y\s)\s*/i)
          .some((n) => n.trim() && real(n.trim()) === yo);
  const nominaciones = persona
    ? (await resultados()).categorias
        .filter((c) => c.resultados.some(esYo))
        .map((c) => ({
          titulo: c.titulo,
          gano: config.resultadosPublicos ? c.resultados.some((f) => f.ganador && esYo(f)) : null,
        }))
    : [];

  return json({
    publicado: config.tuAnioPublico,
    anio,
    persona,
    puesto: puesto >= 0 ? puesto + 1 : null,
    deCuantos: ranking.length,
    puestoAnoto: puestoAnoto >= 0 ? puestoAnoto + 1 : null,
    deCuantosAnotan: anotan.length,
    anterior: antes ? { anotado: antes.anotado, anoto: antes.anoto } : null,
    nominaciones,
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
