import { db, dbLista, CATEGORIA_MENSUAL } from "@/lib/db";
import { config } from "@/lib/schema";
import { error, esElBot, json } from "@/lib/api";
import { resultados } from "@/lib/datos";
import { leerJson, leerPersonas } from "@/lib/premios";
import { leerApodos, normalClave } from "@/lib/apodos";
import { leerArchivo } from "@/lib/archivo";

export const dynamic = "force-dynamic";

// Roles de Discord para los ganadores: uno por premio, sin año, que pasa de mano cada gala.
// El de GOTY (la categoría donde caen los ganadores de cada mes) se muestra separado en la lista.
// Lo que ya se entregó: categoriaId → { rol: id del rol en Discord, ids: quiénes lo tienen }
type Entregados = Record<string, { rol: string | null; ids: string[] }>;

/** "Saba & Tomi" → ["Saba", "Tomi"] */
function personasDe(nombre: string) {
  return nombre
    .split(/\s*(?:&|,|\+|\s y\s)\s*/i)
    .map((s) => s.trim())
    .filter(Boolean);
}

export async function GET(req: Request) {
  if (!esElBot(req)) return error("No autorizado", 401);
  const todas = new URL(req.url).searchParams.get("todas") === "1";
  await dbLista();
  const r = await resultados();
  const [personas, apodos, entregados] = await Promise.all([
    leerPersonas(r.anio),
    leerApodos(),
    leerJson<Entregados>("roles_entregados"),
  ]);
  // Nombre (real o de Discord) → ID de Discord, con lo que sabe Tu año
  const idPorNombre = new Map<string, string>();
  for (const [id, p] of Object.entries(personas ?? {})) idPorNombre.set(normalClave(p.nombre), id);
  for (const [clave, real] of apodos) {
    const id = idPorNombre.get(normalClave(real));
    if (id) idPorNombre.set(clave, id);
  }

  const premios = r.categorias
    .map((c) => {
      const ganadores = c.resultados
        .filter((f) => f.ganador)
        .flatMap((f) =>
          f.discordUserId
            ? [{ nombre: f.nombre, id: f.discordUserId }]
            : personasDe(f.nombre).map((n) => ({ nombre: n, id: idPorNombre.get(normalClave(n)) ?? null }))
        );
      // Sin repetir a la misma persona (puede ganar con dos frases empatadas)
      const vistos = new Set<string>();
      const unicos = ganadores.filter((g) => {
        const k = g.id ?? `n:${normalClave(g.nombre)}`;
        if (vistos.has(k)) return false;
        vistos.add(k);
        return true;
      });
      return { categoria_id: c.id, titulo: c.titulo, goty: c.id === CATEGORIA_MENSUAL, ganadores: unicos };
    })
    // Con ?todas=1 (prueba de roles) van también las que todavía no tienen ganador
    .filter((p) => todas || p.ganadores.length);

  // Antes de la primera entrega, el rol del campeón ya existía a mano ("GAY DEL AÑO 2025"): lo tiene el que ganó
  // el año pasado, así que se le saca a él cuando se entregue
  const anteriores: Entregados = { ...(entregados ?? {}) };
  if (!anteriores[CATEGORIA_MENSUAL]) {
    const archivo = await leerArchivo(r.anio - 1);
    const campeon = archivo?.premios.find((p) => p.categoriaId === CATEGORIA_MENSUAL || /puto de oro|goty/i.test(p.titulo));
    const ids = (campeon?.ganadores ?? []).map((g) => idPorNombre.get(normalClave(g.nombre))).filter((x): x is string => Boolean(x));
    if (ids.length) anteriores[CATEGORIA_MENSUAL] = { rol: null, ids };
  }

  return json({ anio: r.anio, premios, entregados: anteriores });
}

// El bot avisa qué entregó, para sacárselo al que lo tenía cuando gane otro
export async function POST(req: Request) {
  if (!esElBot(req)) return error("No autorizado", 401);
  const b = (await req.json().catch(() => null)) as { entregados?: Entregados } | null;
  if (!b?.entregados) return error("Faltan los roles.");
  await dbLista();
  const anteriores = (await leerJson<Entregados>("roles_entregados")) ?? {};
  const valor = JSON.stringify({ ...anteriores, ...b.entregados });
  await db.insert(config).values({ clave: "roles_entregados", valor }).onConflictDoUpdate({ target: config.clave, set: { valor } });
  return json({ ok: true });
}
