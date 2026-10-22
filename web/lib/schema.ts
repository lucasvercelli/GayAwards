import { sqliteTable, text, integer, primaryKey, uniqueIndex } from "drizzle-orm/sqlite-core";

// Categorías (ternas) de los premios
export const categorias = sqliteTable("categorias", {
  id: text("id").primaryKey(), // slug, ej: "puto-de-oro"
  titulo: text("titulo").notNull(),
  descripcion: text("descripcion").notNull().default(""),
  emoji: text("emoji").notNull().default("🏆"),
  orden: integer("orden").notNull().default(0),
  // votacion: la vota todo el grupo | jurado: el ganador lo eligen los admins | automatica: la calcula el bot
  tipo: text("tipo").notNull().default("votacion"),
  clave: text("clave"), // para las automáticas: stalker, ovacion, reincidente, consecutivas, revelacion...
});

// Nominados de cada categoría
export const nominados = sqliteTable(
  "nominados",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    categoriaId: text("categoria_id").notNull(),
    nombre: text("nombre").notNull(),
    descripcion: text("descripcion").notNull().default(""),
    emoji: text("emoji").notNull().default("✨"),
    // Imagen: o un link externo, o un mensaje de Discord con adjunto (se refresca solo)
    imagenUrl: text("imagen_url"),
    discordChannelId: text("discord_channel_id"),
    discordMessageId: text("discord_message_id"),
    discordUrl: text("discord_url"),
    tieneImagenDiscord: integer("tiene_imagen_discord").notNull().default(0),
    // Datos extra de las frases ganadoras del mes
    mes: text("mes"), // "2026-09"
    autor: text("autor"), // quién la anotó
    votosEncuesta: integer("votos_encuesta"),
    origen: text("origen").notNull().default("manual"), // manual | mensual
    ganadorJurado: integer("ganador_jurado").notNull().default(0), // en categorías de jurado
    discordUserId: text("discord_user_id"), // a quién corresponde (para "Tu año"), si se sabe
    creadoEn: integer("creado_en").notNull(),
  },
  (t) => [uniqueIndex("nominado_mensaje_unico").on(t.categoriaId, t.discordMessageId)]
);

// Votos: uno por persona por categoría
export const votos = sqliteTable(
  "votos",
  {
    votanteId: text("votante_id").notNull(),
    votanteNombre: text("votante_nombre").notNull(),
    categoriaId: text("categoria_id").notNull(),
    nominadoId: integer("nominado_id").notNull(),
    actualizadoEn: integer("actualizado_en").notNull(),
  },
  (t) => [primaryKey({ columns: [t.votanteId, t.categoriaId] })]
);

// Estadísticas que sube el bot (mensajes, menciones, imágenes por persona)
export const estadisticas = sqliteTable(
  "estadisticas",
  {
    anio: integer("anio").notNull(),
    tipo: text("tipo").notNull(), // mensajes | menciones | imagenes
    usuario: text("usuario").notNull(),
    cantidad: integer("cantidad").notNull(),
  },
  (t) => [primaryKey({ columns: [t.anio, t.tipo, t.usuario] })]
);

// Frases corregidas a mano: para quién cuenta (o null = no cuenta)
export const correcciones = sqliteTable("correcciones", {
  messageId: text("message_id").primaryKey(),
  acusadoId: text("acusado_id"),
  acusadoNombre: text("acusado_nombre"),
  texto: text("texto"),
  url: text("url"),
  actualizadoEn: integer("actualizado_en").notNull(),
});

// Cambios a mano en los nominados de las categorías automáticas (la fila se identifica por el nombre original)
export const ajustesAuto = sqliteTable(
  "ajustes_auto",
  {
    categoriaId: text("categoria_id").notNull(),
    claveFila: text("clave_fila").notNull(),
    nombre: text("nombre"),
    descripcion: text("descripcion"),
    oculto: integer("oculto", { mode: "boolean" }).notNull().default(false),
  },
  (t) => [primaryKey({ columns: [t.categoriaId, t.claveFila] })]
);

// Nombres reales: "onore" (usuario o apodo de Discord) -> "Tomi"
export const apodos = sqliteTable("apodos", {
  clave: text("clave").primaryKey(),
  nombre: text("nombre").notNull(),
});

// Órdenes para el bot desde el panel de admin: el bot las busca cada 30 segundos, las hace y responde
export const ordenes = sqliteTable("ordenes", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  tipo: text("tipo").notNull(),
  args: text("args").notNull().default("{}"), // JSON
  estado: text("estado").notNull().default("pendiente"), // pendiente | en_curso | ok | error
  resultado: text("resultado"), // texto para mostrar
  datos: text("datos"), // JSON (por ejemplo, las frases candidatas)
  pedidoPor: text("pedido_por"), // ID de Discord del admin
  pedidoPorNombre: text("pedido_por_nombre"),
  creadoEn: integer("creado_en").notNull(),
  actualizadoEn: integer("actualizado_en").notNull(),
});

// Configuración clave/valor (votación abierta, resultados públicos, etc.)
export const config = sqliteTable("config", {
  clave: text("clave").primaryKey(),
  valor: text("valor").notNull(),
});
