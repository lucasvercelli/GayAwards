import { normalClave } from "@/lib/nombres";
import { and, eq, sql } from "drizzle-orm";
import { db, dbLista } from "./db";
import { ajustesAuto, config, estadisticas, nominados } from "./schema";
import { leerApodos } from "./apodos";

/** Año de la edición: la gala de enero/febrero es del año anterior */
export function anioEdicion(fecha = new Date()) {
  return fecha.getMonth() <= 1 ? fecha.getFullYear() - 1 : fecha.getFullYear();
}

// Lo que calcula el bot (ver frases.py → calcular_premios)
export type Premios = {
  stalker: { autor: string; acusado: string; cantidad: number }[];
  ovacion: { texto: string; acusado: string | null; autor: string; reacciones: number; url: string }[];
  reincidente: { usuario: string; cantidad: number }[];
  consecutivas: { usuario: string; cantidad: number; desde: string | null; hasta: string | null; url: string }[];
};

export type Persona = {
  nombre: string;
  anotado: number;
  anoto: number;
  fotos?: number;
  frase_top: { texto: string; reacciones: number; autor: string; url: string } | null;
  quien_mas: { nombre: string; cantidad: number } | null;
  a_quien_mas: { nombre: string; cantidad: number } | null;
  racha: number;
  finalista: number;
  // Desde noviembre de 2026 (los sube el bot): cuándo te anotan, tu primera frase y con quién aparecés en diálogos
  por_mes?: number[] | null;
  por_hora?: number[] | null;
  primera?: { texto: string; fecha: string; autor: string; url: string } | null;
  duo?: { nombre: string; cantidad: number } | null;
  // Otras cuentas de Discord de la misma persona (el bot las junta por nombre real)
  otros_ids?: string[];
};

/** La persona de ese ID de Discord, aunque sea una cuenta secundaria; devuelve también su ID principal */
export function buscarPersona(personas: Record<string, Persona>, id: string): [string, Persona] | null {
  if (personas[id]) return [id, personas[id]];
  const e = Object.entries(personas).find(([, p]) => p.otros_ids?.includes(id));
  return e ?? null;
}

export const CLAVES_AUTOMATICAS: Record<string, { nombre: string; explicacion: string }> = {
  stalker: { nombre: "Stalker de Oro", explicacion: "El que más anotó a una misma persona." },
  ovacion: { nombre: "Ovación de Oro", explicacion: "La frase con más reacciones." },
  reincidente: { nombre: "Reincidente", explicacion: "El que más veces llegó a la encuesta del mes." },
  consecutivas: { nombre: "Frases Consecutivas", explicacion: "Más frases seguidas sin que nadie se meta en el medio." },
  putoms: { nombre: "Más Putoms", explicacion: "El que más veces ganó la encuesta del mes (PUTOM)." },
  revelacion: { nombre: "Revelación del Año", explicacion: "El que más creció en anotaciones respecto del año anterior." },
  mas_anotado: { nombre: "El más anotado", explicacion: "Al que más mencionaron en frases." },
  mas_anota: { nombre: "El que más anota", explicacion: "El que más mensajes mandó al canal." },
};

export async function leerJson<T>(clave: string): Promise<T | null> {
  await dbLista();
  const [fila] = await db.select().from(config).where(eq(config.clave, clave));
  if (!fila) return null;
  try {
    return JSON.parse(fila.valor) as T;
  } catch {
    return null;
  }
}

export const leerPremios = (anio: number) => leerJson<Premios>(`premios_${anio}`);
export const leerPersonas = (anio: number) => leerJson<Record<string, Persona>>(`personas_${anio}`);

export type FilaAutomatica = {
  id: number;
  nombre: string;
  descripcion: string;
  emoji: string;
  discordUrl: string | null;
  valor: number;
  detalle: string;
  claveFila: string;
  editado: boolean;
  /** Para desempatar: entre los que empatan gana el que tiene el menor (por ejemplo, quién llegó primero) */
  desempate?: string | null;
};

export const NOMINADOS_AUTOMATICOS = 6;

const plural = (n: number, uno: string, varios: string) => `${n} ${n === 1 ? uno : varios}`;

async function rankingDe(anio: number, tipo: string) {
  await dbLista();
  const filas = await db.select().from(estadisticas).where(eq(estadisticas.anio, anio));
  return filas.filter((f) => f.tipo === tipo);
}

/**
 * Nominados y valores de una categoría automática (los 6 primeros, una vez cada persona).
 * `pendiente` explica por qué todavía no se puede calcular (por ejemplo Revelación el primer año).
 */
export async function filasAutomaticas(
  clave: string | null,
  anio: number,
  categoriaId?: string
): Promise<{ filas: FilaAutomatica[]; pendiente?: string; ocultos?: number }> {
  const p = await leerPremios(anio);
  let filas: Omit<FilaAutomatica, "id" | "emoji" | "claveFila" | "editado">[] = [];

  switch (clave) {
    case "stalker":
      filas = (p?.stalker ?? []).map((x) => ({
        nombre: x.autor,
        descripcion: `Anotó ${plural(x.cantidad, "vez", "veces")} a ${x.acusado}.`,
        discordUrl: null,
        valor: x.cantidad,
        detalle: `${x.cantidad} a ${x.acusado}`,
      }));
      break;
    case "ovacion":
      filas = (p?.ovacion ?? []).map((x) => ({
        nombre: x.acusado ?? "Alguien",
        descripcion: x.texto,
        discordUrl: x.url,
        valor: x.reacciones,
        detalle: plural(x.reacciones, "reacción", "reacciones"),
      }));
      break;
    case "reincidente":
      filas = (p?.reincidente ?? []).map((x) => ({
        nombre: x.usuario,
        descripcion: `Llegó ${plural(x.cantidad, "vez", "veces")} a la encuesta del mes.`,
        discordUrl: null,
        valor: x.cantidad,
        detalle: plural(x.cantidad, "vez finalista", "veces finalista"),
      }));
      break;
    case "consecutivas":
      filas = (p?.consecutivas ?? []).map((x) => ({
        nombre: x.usuario,
        descripcion: `${x.cantidad} frases seguidas${x.desde && x.hasta ? `, del ${fechaCorta(x.desde)} al ${fechaCorta(x.hasta)}` : ""}.`,
        discordUrl: x.url,
        valor: x.cantidad,
        detalle: `${x.cantidad} seguidas`,
        // Con empate gana el que llegó primero a esa racha
        desempate: x.hasta ?? null,
      }));
      break;
    case "putoms": {
      // Ganadores de cada mes del año (como en Putoms), contados por persona
      const filasMes = await db
        .select({ nombre: nominados.nombre, mes: nominados.mes, discordUserId: nominados.discordUserId })
        .from(nominados)
        .where(and(eq(nominados.origen, "mensual"), sql`substr(${nominados.mes}, 1, 4) = ${String(anio)}`));
      const apodos = await leerApodos();
      const porPersona = new Map<string, { nombre: string; meses: string[] }>();
      for (const f of filasMes) {
        if (!f.mes) continue;
        const real = apodos.get(normalClave(f.nombre)) ?? f.nombre;
        const k = f.discordUserId ?? normalClave(real);
        const p = porPersona.get(k) ?? { nombre: real, meses: [] };
        if (!p.meses.includes(f.mes)) p.meses.push(f.mes);
        porPersona.set(k, p);
      }
      const MESES = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];
      filas = [...porPersona.values()].map((x) => {
        const meses = x.meses.sort();
        const nombres = meses.map((m) => MESES[Number(m.slice(5)) - 1]);
        const lista = nombres.length > 1 ? `${nombres.slice(0, -1).join(", ")} y ${nombres.at(-1)}` : nombres[0];
        return {
          nombre: x.nombre,
          descripcion: `Ganó el PUTOM de ${lista}.`,
          discordUrl: null,
          valor: meses.length,
          detalle: plural(meses.length, "PUTOM", "PUTOMs"),
          // Con empate gana el que llegó primero a esa cantidad
          desempate: meses[meses.length - 1],
        };
      });
      break;
    }
    case "mas_anotado":
    case "mas_anota": {
      const r = await rankingDe(anio, clave === "mas_anotado" ? "menciones" : "mensajes");
      filas = r.map((x) => ({
        nombre: x.usuario,
        descripcion: clave === "mas_anotado" ? `Lo anotaron ${plural(x.cantidad, "vez", "veces")}.` : `Mandó ${plural(x.cantidad, "mensaje", "mensajes")}.`,
        discordUrl: null,
        valor: x.cantidad,
        detalle: clave === "mas_anotado" ? plural(x.cantidad, "vez", "veces") : plural(x.cantidad, "mensaje", "mensajes"),
      }));
      break;
    }
    case "revelacion": {
      const antes = await rankingDe(anio - 1, "menciones");
      if (!antes.length) {
        return { filas: [], pendiente: `Necesita los datos de ${anio - 1} para comparar: se puede calcular desde ${anio + 1}.` };
      }
      const previo = new Map(antes.map((x) => [x.usuario, x.cantidad]));
      const ahora = await rankingDe(anio, "menciones");
      filas = ahora
        .map((x) => {
          const prev = previo.get(x.usuario) ?? 0;
          return {
            nombre: x.usuario,
            descripcion: `Pasó de ${prev} a ${x.cantidad} anotaciones.`,
            discordUrl: null,
            valor: x.cantidad - prev,
            detalle: `+${x.cantidad - prev}`,
          };
        })
        .filter((x) => x.valor > 0);
      break;
    }
    default:
      return { filas: [], pendiente: "Esta categoría automática no tiene un cálculo elegido." };
  }

  filas.sort((a, b) => b.valor - a.valor);
  // Cada persona aparece una sola vez (con su mejor marca) y se nominan 6, así la terna queda pareja
  const vistos = new Set<string>();
  const unicas = filas.filter((f) => {
    const k = normalClave(f.nombre);
    if (vistos.has(k)) return false;
    vistos.add(k);
    return true;
  });
  // Cambios hechos a mano en Admin: sacar a alguien o corregir el nombre o el texto
  const ajustes = categoriaId
    ? await db.select().from(ajustesAuto).where(eq(ajustesAuto.categoriaId, categoriaId))
    : [];
  const porClave = new Map(ajustes.map((a) => [a.claveFila, a]));
  const visibles = unicas
    .map((f) => ({ ...f, claveFila: normalClave(f.nombre) }))
    .filter((f) => !porClave.get(f.claveFila)?.oculto);
  const ocultos = unicas.length - visibles.length;
  const top = visibles.slice(0, NOMINADOS_AUTOMATICOS).map((f, i) => {
    const a = porClave.get(f.claveFila);
    return {
      ...f,
      nombre: a?.nombre || f.nombre,
      descripcion: a?.descripcion ?? f.descripcion,
      editado: Boolean(a && (a.nombre || a.descripcion !== null)),
      id: -(i + 1),
      emoji: "🏅",
    };
  });
  if (!top.length) return { filas: [], ocultos, pendiente: ocultos ? "Sacaron a todos los nominados." : "Todavía no hay datos: el bot los sube todos los días a las 5:00 (o con /estadisticas)." };
  return { filas: top, ocultos };
}

function fechaCorta(iso: string) {
  const [, m, d] = iso.split("-");
  return `${Number(d)}/${Number(m)}`;
}
