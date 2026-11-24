import { createClient, type Client } from "@libsql/client";
import { drizzle, type LibSQLDatabase } from "drizzle-orm/libsql";
import * as schema from "./schema";
import { normalClave, parsearApodos } from "./nombres";

// En tu PC usa un archivo local (premios.db). En producción, Turso.
const url = process.env.TURSO_DATABASE_URL || "file:premios.db";
const authToken = process.env.TURSO_AUTH_TOKEN || undefined;

type Globals = { client?: Client; db?: LibSQLDatabase<typeof schema>; listo?: Promise<void> };
const g = globalThis as unknown as { __premios?: Globals };
g.__premios ??= {};

const client = (g.__premios.client ??= createClient({ url, authToken }));
export const db = (g.__premios.db ??= drizzle(client, { schema }));

// Las tablas se crean solas la primera vez: no hace falta correr migraciones.
const TABLAS = [
  `CREATE TABLE IF NOT EXISTS categorias (
    id TEXT PRIMARY KEY,
    titulo TEXT NOT NULL,
    descripcion TEXT NOT NULL DEFAULT '',
    emoji TEXT NOT NULL DEFAULT '🏆',
    orden INTEGER NOT NULL DEFAULT 0
  )`,
  `CREATE TABLE IF NOT EXISTS nominados (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    categoria_id TEXT NOT NULL,
    nombre TEXT NOT NULL,
    descripcion TEXT NOT NULL DEFAULT '',
    emoji TEXT NOT NULL DEFAULT '✨',
    imagen_url TEXT,
    discord_channel_id TEXT,
    discord_message_id TEXT,
    discord_url TEXT,
    tiene_imagen_discord INTEGER NOT NULL DEFAULT 0,
    mes TEXT,
    autor TEXT,
    votos_encuesta INTEGER,
    origen TEXT NOT NULL DEFAULT 'manual',
    creado_en INTEGER NOT NULL
  )`,
  `CREATE UNIQUE INDEX IF NOT EXISTS nominado_mensaje_unico ON nominados (categoria_id, discord_message_id)`,
  `CREATE TABLE IF NOT EXISTS votos (
    votante_id TEXT NOT NULL,
    votante_nombre TEXT NOT NULL,
    categoria_id TEXT NOT NULL,
    nominado_id INTEGER NOT NULL,
    actualizado_en INTEGER NOT NULL,
    PRIMARY KEY (votante_id, categoria_id)
  )`,
  `CREATE TABLE IF NOT EXISTS estadisticas (
    anio INTEGER NOT NULL,
    tipo TEXT NOT NULL,
    usuario TEXT NOT NULL,
    cantidad INTEGER NOT NULL,
    PRIMARY KEY (anio, tipo, usuario)
  )`,
  `CREATE TABLE IF NOT EXISTS config (
    clave TEXT PRIMARY KEY,
    valor TEXT NOT NULL
  )`,
];

// Categorías iniciales (las que tenías en la página). Se cargan solo si la base está vacía.
const CATEGORIAS_INICIALES = [
  {
    id: "duo-gay",
    titulo: "Dúo Gay del Año",
    descripcion: "Elegí a la parejita más llora pija del año.",
    emoji: "👯‍♂️",
    nominados: [
      { nombre: "Saba & Tomi", descripcion: "La lucha de LP es para tapar su amor.", emoji: "💅" },
      { nombre: "Tomi & Facu", descripcion: "Mucha tensión gay de roles Oso-Twink.", emoji: "🔥" },
      { nombre: "Feli & Nico", descripcion: "Vecinos con derecho.", emoji: "🐍" },
      { nombre: "Lucas & Gulli", descripcion: "Yo puto no soy.", emoji: "✨" },
    ],
  },
  {
    id: "inventor",
    titulo: "Inventor del Año",
    descripcion: "El chupa pija que anota frases que nunca pasaron.",
    emoji: "🧠",
    nominados: [
      { nombre: "Felipe", descripcion: "Encima está colorado el hijo de puta.", emoji: "🛌" },
      { nombre: "Lucas", descripcion: "Si me van a votar se van a tener que parar de mano.", emoji: "🤡" },
    ],
  },
  {
    id: "escritor",
    titulo: "Escritor del Año",
    descripcion: "No deja pasar una el muy hijo de puta.",
    emoji: "✍️",
    nominados: [
      { nombre: "Lucas", descripcion: "Y sí.", emoji: "📜" },
      { nombre: "Gulli", descripcion: "Como debe ser.", emoji: "✒️" },
    ],
  },
  {
    id: "screenshot",
    titulo: "Mejor Screenshot",
    descripcion: "Putazo captado in fraganti.",
    emoji: "📸",
    nominados: [],
  },
  {
    id: "puto-de-oro",
    titulo: "Puto de Oro",
    descripcion: "El que nadie quiere, pero todos anhelan. Compiten los ganadores de cada mes.",
    emoji: "👑",
    nominados: [],
  },
];

export const CATEGORIA_MENSUAL = "puto-de-oro";

// Columnas que se agregaron después: se suman solas a bases viejas
const COLUMNAS_NUEVAS = [
  "ALTER TABLE categorias ADD COLUMN tipo TEXT NOT NULL DEFAULT 'votacion'",
  "ALTER TABLE categorias ADD COLUMN clave TEXT",
  "ALTER TABLE nominados ADD COLUMN ganador_jurado INTEGER NOT NULL DEFAULT 0",
  "ALTER TABLE nominados ADD COLUMN discord_user_id TEXT",
  `CREATE TABLE IF NOT EXISTS correcciones (
    message_id TEXT PRIMARY KEY,
    acusado_id TEXT,
    acusado_nombre TEXT,
    texto TEXT,
    url TEXT,
    actualizado_en INTEGER NOT NULL
  )`,
  "CREATE TABLE IF NOT EXISTS apodos (clave TEXT PRIMARY KEY, nombre TEXT NOT NULL)",
  `CREATE TABLE IF NOT EXISTS ordenes (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    tipo TEXT NOT NULL,
    args TEXT NOT NULL DEFAULT '{}',
    estado TEXT NOT NULL DEFAULT 'pendiente',
    resultado TEXT,
    datos TEXT,
    pedido_por TEXT,
    pedido_por_nombre TEXT,
    creado_en INTEGER NOT NULL,
    actualizado_en INTEGER NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS ajustes_auto (
    categoria_id TEXT NOT NULL,
    clave_fila TEXT NOT NULL,
    nombre TEXT,
    descripcion TEXT,
    oculto INTEGER NOT NULL DEFAULT 0,
    PRIMARY KEY (categoria_id, clave_fila)
  )`,
];

// Categorías que calcula el bot. Se crean una sola vez (si las borrás, no vuelven).
const CATEGORIAS_AUTOMATICAS = [
  { id: "stalker-de-oro", titulo: "Stalker de Oro", emoji: "👀", clave: "stalker", descripcion: "El que más anotó a una misma persona." },
  { id: "ovacion-de-oro", titulo: "Ovación de Oro", emoji: "👏", clave: "ovacion", descripcion: "La frase con más reacciones del año." },
  { id: "reincidente", titulo: "Reincidente", emoji: "🔁", clave: "reincidente", descripcion: "El que más veces llegó a la encuesta del mes." },
  { id: "frases-consecutivas", titulo: "Frases Consecutivas", emoji: "💬", clave: "consecutivas", descripcion: "Más frases anotadas seguidas, sin que nadie más se meta en el medio." },
  { id: "revelacion-del-anio", titulo: "Revelación del Año", emoji: "🌟", clave: "revelacion", descripcion: "El que más creció en anotaciones respecto del año pasado." },
];

async function preparar() {
  for (const sql of TABLAS) await client.execute(sql);
  for (const sql of COLUMNAS_NUEVAS) {
    try {
      await client.execute(sql);
    } catch {
      // la columna ya existía
    }
  }

  // Base nueva: categorías iniciales
  const hay = await client.execute("SELECT COUNT(*) AS n FROM categorias");
  if (Number(hay.rows[0].n) === 0) {
    const ahora = Date.now();
    for (const [i, c] of CATEGORIAS_INICIALES.entries()) {
      await client.execute({
        sql: "INSERT INTO categorias (id, titulo, descripcion, emoji, orden) VALUES (?, ?, ?, ?, ?)",
        args: [c.id, c.titulo, c.descripcion, c.emoji, i + 1],
      });
      for (const n of c.nominados) {
        await client.execute({
          sql: "INSERT INTO nominados (categoria_id, nombre, descripcion, emoji, creado_en) VALUES (?, ?, ?, ?, ?)",
          args: [c.id, n.nombre, n.descripcion, n.emoji, ahora],
        });
      }
    }
    await client.execute(
      "INSERT OR IGNORE INTO config (clave, valor) VALUES ('votacion_abierta', '0'), ('resultados_publicos', '0'), ('tu_anio_publico', '0')"
    );
  }

  // Categorías automáticas: se agregan al final, una sola vez
  const auto = await client.execute("SELECT valor FROM config WHERE clave = 'categorias_automaticas_v1'");
  if (!auto.rows.length) {
    const max = await client.execute("SELECT COALESCE(MAX(orden), 0) AS m FROM categorias");
    let orden = Number(max.rows[0].m);
    for (const c of CATEGORIAS_AUTOMATICAS) {
      await client.execute({
        sql: "INSERT OR IGNORE INTO categorias (id, titulo, descripcion, emoji, orden, tipo, clave) VALUES (?, ?, ?, ?, ?, 'automatica', ?)",
        args: [c.id, c.titulo, c.descripcion, c.emoji, ++orden, c.clave],
      });
    }
    await client.execute("INSERT OR REPLACE INTO config (clave, valor) VALUES ('categorias_automaticas_v1', '1')");
  }

  await cargarNombresIniciales();
  await cargarGala2025();
  await crearPutomaniaco();
  await correccionesNoviembre();
  await felipeEsPipe();
  await esMati();
}

// Categoría automática que pidió Lucas el 15/11/2026: el que más PUTOM ganó en el año. Se crea una sola vez.
async function crearPutomaniaco() {
  const ya = await client.execute("SELECT valor FROM config WHERE clave = 'categoria_putomaniaco_v1'");
  if (ya.rows.length) return;
  const max = await client.execute("SELECT COALESCE(MAX(orden), 0) AS m FROM categorias");
  await client.execute({
    sql: "INSERT OR IGNORE INTO categorias (id, titulo, descripcion, emoji, orden, tipo, clave) VALUES (?, ?, ?, ?, ?, 'automatica', 'putoms')",
    args: ["putomaniaco", "Putomaníaco", "El que más veces ganó el PUTOM del mes.", "🔁", Number(max.rows[0].m) + 1],
  });
  await client.execute("INSERT OR REPLACE INTO config (clave, valor) VALUES ('categoria_putomaniaco_v1', '1')");
}

// Los ganadores de la gala 2025 que pasó Lucas el 15/11/2026. Se cargan una sola vez; después se editan en Admin.
async function cargarGala2025() {
  const ya = await client.execute("SELECT valor FROM config WHERE clave IN ('archivo_2025', 'archivo_2025_v1')");
  if (ya.rows.length) return;
  const premios = [
    ["jorge-luis-borgay", "Jorge Luis Borgay", ["Asterius"]],
    ["nicola-tesla", "Nicola Tesla", ["Felipe"]],
    ["lloron-de-oro", "Llorón de Oro", ["Nico"]],
    ["duo-gay", "Dúo Gay", ["Asterius & Tomi"]],
    ["bolas-de-oro", "Bolas de Oro", ["Laucha"]],
    ["frases-consecutivas", "Frases Consecutivas", ["Laucha"]],
    ["contenido-audiovisual", "Contenido Audiovisual", ["Nico"]],
    ["puto-de-oro", "Puto de Oro", ["Felipe"]],
  ].map(([categoriaId, titulo, nombres]) => ({
    categoriaId,
    titulo,
    ganadores: (nombres as string[]).map((nombre) => ({ nombre, frase: null })),
  }));
  await client.execute({
    sql: "INSERT OR IGNORE INTO config (clave, valor) VALUES ('archivo_2025', ?)",
    args: [JSON.stringify({ anio: 2025, premios })],
  });
  await client.execute("INSERT OR REPLACE INTO config (clave, valor) VALUES ('archivo_2025_v1', '1')");
}

// Nombres reales que pasó Lucas el 22/10/2026. Se cargan una sola vez; después se editan en Admin → Nombres.
const NOMBRES_INICIALES = `onore=Tomi
cataputxkiller=Ilan
enrique neira=Zamora
fawkes=Focandu
growtik=Laucha
juanceto01=Asterius
lks=Lucas
maxiposco=Maxi
nicoco=Nico
siicked=Juan berga
zemix=Ignacio`;

async function cargarNombresIniciales() {
  const ya = await client.execute("SELECT valor FROM config WHERE clave = 'apodos_v1'");
  if (ya.rows.length) return;
  const hay = await client.execute("SELECT COUNT(*) AS n FROM apodos");
  if (Number(hay.rows[0].n) === 0) {
    const { pares } = parsearApodos(NOMBRES_INICIALES);
    const mapa = new Map(pares.map((p) => [p.clave, p.nombre]));
    for (const [clave, nombre] of mapa) {
      await client.execute({ sql: "INSERT OR IGNORE INTO apodos (clave, nombre) VALUES (?, ?)", args: [clave, nombre] });
    }
    const mensuales = await client.execute({ sql: "SELECT id, nombre FROM nominados WHERE categoria_id = ?", args: [CATEGORIA_MENSUAL] });
    for (const r of mensuales.rows) {
      const nuevo = mapa.get(normalClave(String(r.nombre)));
      if (nuevo) await client.execute({ sql: "UPDATE nominados SET nombre = ? WHERE id = ?", args: [nuevo, r.id] });
    }
  }
  await client.execute("INSERT OR REPLACE INTO config (clave, valor) VALUES ('apodos_v1', '1')");
}

/**
 * Una sola vez (pedido de Lucas, 24/11/2026): nombres que faltaban ("Zemixs" es Ignacio, MatiBar y Choiwee son
 * la misma persona) y las parejas de Dúo Gay escritas todas igual ("Facu y Maxi" → "Facu & Maxi").
 */
async function correccionesNoviembre() {
  const ya = await client.execute("SELECT valor FROM config WHERE clave = 'correcciones_nov_v1'");
  if (ya.rows.length) return;
  for (const [clave, nombre] of [
    ["zemixs", "Ignacio"],
    ["matibar", "Choiwee"],
  ]) {
    await client.execute({ sql: "INSERT OR IGNORE INTO apodos (clave, nombre) VALUES (?, ?)", args: [clave, nombre] });
  }
  await client.execute(
    `UPDATE nominados SET nombre = replace(nombre, ' y ', ' & ')
     WHERE nombre LIKE '% y %' AND categoria_id IN (SELECT id FROM categorias WHERE lower(titulo) LIKE '%dúo%' OR lower(titulo) LIKE '%duo%')`
  );
  await client.execute("INSERT OR REPLACE INTO config (clave, valor) VALUES ('correcciones_nov_v1', '1')");
}

/** Una sola vez: MatiBar y Choiwee son la misma persona y se llama Mati */
async function esMati() {
  const ya = await client.execute("SELECT valor FROM config WHERE clave = 'apodo_mati_v1'");
  if (ya.rows.length) return;
  for (const clave of ["matibar", "choiwee"]) {
    await client.execute({ sql: "INSERT OR REPLACE INTO apodos (clave, nombre) VALUES (?, 'Mati')", args: [clave] });
  }
  await client.execute("UPDATE apodos SET nombre = 'Mati' WHERE nombre IN ('Choiwee', 'MatiBar', 'Matibar')");
  await client.execute("UPDATE nominados SET nombre = 'Mati' WHERE lower(nombre) IN ('choiwee', 'matibar')");
  await client.execute("INSERT OR REPLACE INTO config (clave, valor) VALUES ('apodo_mati_v1', '1')");
}

/** Una sola vez: Felipe (nominado y campeón 2025) es Pipe en Discord */
async function felipeEsPipe() {
  const ya = await client.execute("SELECT valor FROM config WHERE clave = 'apodo_felipe_v1'");
  if (ya.rows.length) return;
  await client.execute({ sql: "INSERT OR IGNORE INTO apodos (clave, nombre) VALUES (?, ?)", args: ["felipe", "Pipe"] });
  await client.execute("INSERT OR REPLACE INTO config (clave, valor) VALUES ('apodo_felipe_v1', '1')");
}

/** Llamar antes de usar la base. Crea las tablas la primera vez. */
export function dbLista() {
  g.__premios!.listo ??= preparar().catch((e) => {
    g.__premios!.listo = undefined; // reintentar en el próximo pedido
    throw e;
  });
  return g.__premios!.listo;
}
