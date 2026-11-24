import { and, asc, eq, sql } from "drizzle-orm";
import { CATEGORIA_MENSUAL, db, dbLista } from "./db";
import { categorias, config, estadisticas, nominados, votos } from "./schema";
import { anioEdicion, filasAutomaticas } from "./premios";
import { fraseEnUnaLinea } from "./frase";
import { leerApodos, normalClave } from "./apodos";

export type Config = {
  votacionAbierta: boolean;
  resultadosPublicos: boolean;
  tuAnioPublico: boolean;
  // Cuenta regresiva en el inicio (se prende desde Admin)
  cuentaRegresiva: boolean;
  // El bot avisa en Discord todos los días (quiénes votaron / cuántos días faltan). Apagado por defecto.
  avisoDiario: boolean;
  canalAvisos: string | null; // canal de Discord para esos avisos: nombre, link o ID
  fechaGala: string | null; // ISO
  cierreVotacion: string | null; // ISO
};

export async function leerConfig(): Promise<Config> {
  await dbLista();
  const filas = await db.select().from(config);
  const m = Object.fromEntries(filas.map((f) => [f.clave, f.valor]));
  return {
    votacionAbierta: m.votacion_abierta === "1",
    resultadosPublicos: m.resultados_publicos === "1",
    tuAnioPublico: m.tu_anio_publico === "1",
    cuentaRegresiva: m.cuenta_regresiva === "1",
    avisoDiario: m.aviso_diario === "1",
    canalAvisos: m.canal_avisos || null,
    fechaGala: m.fecha_gala || null,
    cierreVotacion: m.cierre_votacion || null,
  };
}

export async function guardarConfig(cambios: Partial<Config>) {
  await dbLista();
  const pares: [string, boolean | undefined][] = [
    ["votacion_abierta", cambios.votacionAbierta],
    ["resultados_publicos", cambios.resultadosPublicos],
    ["tu_anio_publico", cambios.tuAnioPublico],
    ["cuenta_regresiva", cambios.cuentaRegresiva],
    ["aviso_diario", cambios.avisoDiario],
  ];
  const textos: [string, string | null | undefined][] = [
    ["fecha_gala", cambios.fechaGala],
    ["cierre_votacion", cambios.cierreVotacion],
  ];
  const guardar = (clave: string, valor: string) =>
    db.insert(config).values({ clave, valor }).onConflictDoUpdate({ target: config.clave, set: { valor } });
  for (const [clave, v] of pares) {
    if (v !== undefined) await guardar(clave, v ? "1" : "0");
  }
  if (cambios.canalAvisos !== undefined) await guardar("canal_avisos", (cambios.canalAvisos ?? "").trim().slice(0, 200));
  for (const [clave, v] of textos) {
    if (v === undefined) continue;
    const fecha = v ? new Date(v) : null;
    await guardar(clave, fecha && !Number.isNaN(fecha.getTime()) ? fecha.toISOString() : "");
  }
  return leerConfig();
}

type FilaNominado = typeof nominados.$inferSelect;

export function nominadoPublico(n: FilaNominado) {
  let imagen: string | null = null;
  if (n.tieneImagenDiscord && n.discordChannelId && n.discordMessageId) imagen = `/api/imagen/${n.id}`;
  else if (n.imagenUrl) imagen = n.imagenUrl;
  return {
    id: n.id,
    categoriaId: n.categoriaId,
    nombre: n.nombre,
    descripcion: n.descripcion,
    emoji: n.emoji,
    imagen,
    discordUrl: n.discordUrl,
    mes: n.mes,
    autor: n.autor,
    votosEncuesta: n.votosEncuesta,
    origen: n.origen,
    ganadorJurado: Boolean(n.ganadorJurado),
    discordUserId: n.discordUserId,
  };
}
export type Nominado = ReturnType<typeof nominadoPublico>;

/** Los ganadores mensuales de otros años (cargados para Putoms) no compiten en la gala de este año */
const deEsteAnio = (n: { origen: string | null; mes: string | null }, anio = anioEdicion()) =>
  n.origen !== "mensual" || !n.mes || n.mes.startsWith(`${anio}-`);

export async function categoriasConNominados() {
  await dbLista();
  const cats = await db.select().from(categorias).orderBy(asc(categorias.orden), asc(categorias.titulo));
  const noms = (await db.select().from(nominados).orderBy(asc(nominados.mes), asc(nominados.id))).filter((n) => deEsteAnio(n));
  // Quién la anotó o la subió, con el nombre real de Admin → Nombres (se guardó el de Discord)
  const apodos = await leerApodos();
  const real = (n: FilaNominado) => (n.autor ? { ...n, autor: apodos.get(normalClave(n.autor)) ?? n.autor } : n);
  return cats.map((c) => ({
    ...c,
    nominados: noms.filter((n) => n.categoriaId === c.id).map((n) => nominadoPublico(real(n))),
  }));
}
export type CategoriaConNominados = Awaited<ReturnType<typeof categoriasConNominados>>[number];

export async function votosDe(votanteId: string) {
  await dbLista();
  const filas = await db.select().from(votos).where(eq(votos.votanteId, votanteId));
  return Object.fromEntries(filas.map((v) => [v.categoriaId, v.nominadoId])) as Record<string, number>;
}

/** Guarda los votos de una persona. Valida que cada nominado sea de su categoría. */
export async function guardarVotos(votante: { id: string; nombre: string }, elegidos: Record<string, number>) {
  await dbLista();
  const noms = (
    await db.select({ id: nominados.id, categoriaId: nominados.categoriaId, origen: nominados.origen, mes: nominados.mes }).from(nominados)
  ).filter((n) => deEsteAnio(n));
  const categoriaDe = new Map(noms.map((n) => [n.id, n.categoriaId]));
  const deVotacion = new Set(
    (await db.select({ id: categorias.id, tipo: categorias.tipo }).from(categorias)).filter((c) => c.tipo === "votacion").map((c) => c.id)
  );
  for (const categoriaId of Object.keys(elegidos)) {
    if (!deVotacion.has(categoriaId)) throw new Error(`La categoría ${categoriaId} no se vota.`);
  }
  const ahora = Date.now();
  let guardados = 0;
  for (const [categoriaId, nominadoId] of Object.entries(elegidos)) {
    if (categoriaDe.get(Number(nominadoId)) !== categoriaId) {
      throw new Error(`El nominado ${nominadoId} no es de la categoría ${categoriaId}`);
    }
  }
  for (const [categoriaId, nominadoId] of Object.entries(elegidos)) {
    await db
      .insert(votos)
      .values({ votanteId: votante.id, votanteNombre: votante.nombre, categoriaId, nominadoId: Number(nominadoId), actualizadoEn: ahora })
      .onConflictDoUpdate({
        target: [votos.votanteId, votos.categoriaId],
        set: { nominadoId: Number(nominadoId), votanteNombre: votante.nombre, actualizadoEn: ahora },
      });
    guardados++;
  }
  return guardados;
}

/** Cómo se llama hoy la categoría donde caen los ganadores de cada mes (antes "Puto de Oro", ahora "GOTY") */
export async function nombrePremioMensual() {
  await dbLista();
  const [c] = await db.select({ titulo: categorias.titulo }).from(categorias).where(eq(categorias.id, CATEGORIA_MENSUAL));
  return c?.titulo ?? "Puto de Oro";
}

export async function borrarVoto(votanteId: string, categoriaId: string) {
  await dbLista();
  await db.delete(votos).where(and(eq(votos.votanteId, votanteId), eq(votos.categoriaId, categoriaId)));
}

/** Ganador elegido a mano en cada categoría empatada: categoriaId → id del nominado (o claveFila si es automática) */
export async function desempatesElegidos() {
  await dbLista();
  const filas = (await db.select().from(config)).filter((f) => f.clave.startsWith("desempate_"));
  return Object.fromEntries(filas.filter((f) => f.valor).map((f) => [f.clave.slice("desempate_".length), f.valor])) as Record<string, string>;
}

export async function guardarDesempate(categoriaId: string, clave: string | null) {
  await dbLista();
  const k = `desempate_${categoriaId}`;
  if (!clave) await db.delete(config).where(eq(config.clave, k));
  else await db.insert(config).values({ clave: k, valor: clave }).onConflictDoUpdate({ target: config.clave, set: { valor: clave } });
}

/** Resultados por categoría, ordenados de más a menos votado. Incluye las de jurado y las automáticas. */
export async function resultados() {
  const cats = await categoriasConNominados();
  const conteo = await db
    .select({ nominadoId: votos.nominadoId, categoriaId: votos.categoriaId, n: sql<number>`count(*)` })
    .from(votos)
    .groupBy(votos.categoriaId, votos.nominadoId);
  const votantes = await db.select({ n: sql<number>`count(distinct ${votos.votanteId})` }).from(votos);
  const anio = anioEdicion();
  const elegidos = await desempatesElegidos();

  const categoriasOut = await Promise.all(
    cats.map(async (c) => {
      const base = { id: c.id, titulo: c.titulo, emoji: c.emoji, descripcion: c.descripcion, tipo: c.tipo, clave: c.clave };

      if (c.tipo === "jurado") {
        return {
          ...base,
          totalVotos: 0,
          empate: [] as { clave: string; nombre: string }[],
          desempateElegido: null as string | null,
          resultados: c.nominados.map((n) => ({ ...n, votos: 0, porcentaje: 0, detalle: "", ganador: n.ganadorJurado })),
        };
      }

      if (c.tipo === "automatica") {
        const { filas, pendiente, ocultos } = await filasAutomaticas(c.clave, anio, c.id);
        const max = filas[0]?.valor ?? 0;
        // Desempate: si todos los empatados tienen con qué desempatar, gana el menor (el que llegó primero)
        const empatados = filas.filter((f) => f.valor === max);
        const primero =
          empatados.length > 1 && empatados.every((f) => f.desempate)
            ? empatados.map((f) => f.desempate as string).sort()[0]
            : null;
        // Si un admin eligió a mano entre los empatados, gana ese (pisa el desempate automático)
        const aMano = max > 0 && empatados.length > 1 ? empatados.find((f) => f.claveFila === elegidos[c.id]) : undefined;
        const gana = (f: (typeof filas)[number]) =>
          aMano ? f === aMano : max > 0 && f.valor === max && (primero === null || f.desempate === primero);
        return {
          ...base,
          totalVotos: 0,
          pendiente: pendiente ?? null,
          ocultos: ocultos ?? 0,
          empate: max > 0 && empatados.length > 1 ? empatados.map((f) => ({ clave: f.claveFila, nombre: f.nombre })) : [],
          desempateElegido: aMano ? aMano.claveFila : null,
          resultados: filas.map((f) => ({
            id: f.id,
            categoriaId: c.id,
            nombre: f.nombre,
            descripcion: f.descripcion,
            emoji: f.emoji,
            imagen: null,
            discordUrl: f.discordUrl,
            mes: null,
            autor: null,
            votosEncuesta: null,
            origen: "automatica",
            ganadorJurado: false,
            discordUserId: null,
            votos: f.valor,
            porcentaje: max ? Math.round((f.valor / max) * 100) : 0,
            detalle: f.detalle,
            claveFila: f.claveFila,
            editado: f.editado,
            ganador: gana(f),
          })),
        };
      }

      // Solo cuentan los votos a nominados de este año
      const ids = new Set(c.nominados.map((n) => n.id));
      const total = conteo.filter((x) => x.categoriaId === c.id && ids.has(x.nominadoId)).reduce((a, x) => a + Number(x.n), 0);
      const filas = c.nominados
        .map((n) => {
          const v = Number(conteo.find((x) => x.nominadoId === n.id && x.categoriaId === c.id)?.n ?? 0);
          return { ...n, votos: v, porcentaje: total ? Math.round((v / total) * 100) : 0, detalle: "" };
        })
        .sort((a, b) => b.votos - a.votos);
      const max = filas[0]?.votos ?? 0;
      const empatados = max > 0 ? filas.filter((f) => f.votos === max) : [];
      // Empate: si un admin eligió a mano a uno de los empatados, gana solo ese
      const aMano = empatados.length > 1 ? empatados.find((f) => String(f.id) === elegidos[c.id]) : undefined;
      return {
        ...base,
        totalVotos: total,
        empate: empatados.length > 1 ? empatados.map((f) => ({ clave: String(f.id), nombre: f.origen === "mensual" ? `${f.nombre}: ${fraseEnUnaLinea(f.descripcion)}` : f.nombre })) : [],
        desempateElegido: aMano ? String(aMano.id) : null,
        resultados: filas.map((f) => ({ ...f, ganador: aMano ? f === aMano : max > 0 && f.votos === max })),
      };
    })
  );

  return { votantes: Number(votantes[0]?.n ?? 0), anio, categorias: categoriasOut };
}
export type Resultados = Awaited<ReturnType<typeof resultados>>;
export type CategoriaResultado = Resultados["categorias"][number];
export type FilaResultado = CategoriaResultado["resultados"][number];

export async function quienVotoQue() {
  await dbLista();
  const [filas, apodos] = await Promise.all([
    db.select({ votante: votos.votanteNombre, categoriaId: votos.categoriaId, actualizadoEn: votos.actualizadoEn }).from(votos),
    leerApodos(),
  ]);
  // Se guarda el nombre de Discord: se muestra el real de Admin → Nombres
  return filas.map((f) => ({ ...f, votante: apodos.get(normalClave(f.votante)) ?? f.votante }));
}

export async function leerEstadisticas(anio: number) {
  await dbLista();
  const filas = await db.select().from(estadisticas).where(eq(estadisticas.anio, anio));
  const por = (tipo: string) =>
    filas
      .filter((f) => f.tipo === tipo)
      .sort((a, b) => b.cantidad - a.cantidad)
      .map((f) => ({ usuario: f.usuario, cantidad: f.cantidad }));
  const act = await db.select().from(config).where(eq(config.clave, `estadisticas_${anio}`));
  const ganadores = (
    await db
      .select()
      .from(nominados)
      .where(and(eq(nominados.origen, "mensual"), sql`substr(${nominados.mes}, 1, 4) = ${String(anio)}`))
      .orderBy(asc(nominados.mes))
  ).map(nominadoPublico);
  return {
    anio,
    actualizado: act[0]?.valor ?? null,
    mensajes: por("mensajes"),
    menciones: por("menciones"),
    imagenes: por("imagenes"),
    ganadores,
  };
}

export async function aniosConDatos() {
  await dbLista();
  const filas = await db.selectDistinct({ anio: estadisticas.anio }).from(estadisticas);
  const anios = new Set(filas.map((f) => f.anio));
  anios.add(new Date().getFullYear());
  return [...anios].sort((a, b) => b - a);
}

/** Ganadoras de la encuesta de cada mes de un año (lo que muestra la página Putoms) */
export async function ganadoresDelAnio(anio: number) {
  await dbLista();
  return (
    await db
      .select()
      .from(nominados)
      .where(and(eq(nominados.origen, "mensual"), sql`substr(${nominados.mes}, 1, 4) = ${String(anio)}`))
      .orderBy(asc(nominados.mes), asc(nominados.id))
  ).map(nominadoPublico);
}

export async function aniosConGanadores() {
  await dbLista();
  const filas = await db
    .selectDistinct({ anio: sql<string>`substr(${nominados.mes}, 1, 4)` })
    .from(nominados)
    .where(eq(nominados.origen, "mensual"));
  const anios = new Set(filas.map((f) => Number(f.anio)).filter(Boolean));
  anios.add(new Date().getFullYear());
  return [...anios].sort((a, b) => b - a);
}
