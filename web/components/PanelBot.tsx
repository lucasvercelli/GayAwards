"use client";
import { fraseEnUnaLinea, partesFrase } from "@/lib/frase";
import { useCallback, useEffect, useMemo, useState } from "react";
import { pedir } from "@/lib/cliente";

// Todo lo del bot de Discord desde Admin: estado, ajustes, acciones e historial.
// El bot pasa cada 30 segundos a buscar lo que se le pidió, así que las acciones tardan un ratito.

type Accion = (fn: () => Promise<unknown>, ok?: string) => Promise<void>;
type ConfigPagina = { avisoDiario: boolean; canalAvisos: string | null };

type Orden = {
  id: number;
  tipo: string;
  args: Record<string, unknown>;
  estado: "pendiente" | "en_curso" | "ok" | "error";
  resultado: string | null;
  datos: unknown;
  pedidoPorNombre: string | null;
  creadoEn: number;
  actualizadoEn: number;
};

type PlanRol = {
  premio: string;
  goty: boolean;
  rol_existe: boolean;
  rol?: string;
  recuerdo?: string | null;
  dar: string[];
  sacar: string[];
  sin_encontrar: string[];
};

type FraseGuardada = {
  id: string;
  texto: string;
  acusado: string | null;
  reacciones: number;
  url: string;
  opcion?: string | null;
  editado?: string | null;
};
type Seleccion = { mes: string; frases: FraseGuardada[]; guardadoPor: string | null; guardadoEn: number };

const MESES = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];
const putom = (mes: string) => `PUTOM ${MESES[Number(mes.slice(5)) - 1]?.toUpperCase() ?? ""}`;

type Candidata = {
  id: string;
  texto: string;
  opcion?: string;
  acusado: string | null;
  reacciones: number;
  url: string;
  fecha: string | null;
};

const LARGO_OPCION = 55; // Discord corta las opciones de las encuestas acá

/** Cómo sale en la encuesta (lo que arma el bot) si no la editaron: sin comillas, diálogos "Pipe: … / Zamora: …" */
function lineaOriginal(f: { opcion?: string | null; acusado: string | null; texto: string }) {
  if (f.opcion) return f.opcion;
  const p = partesFrase(f.texto);
  if (p.lineas.length > 1 || p.lineas[0]?.quien) return fraseEnUnaLinea(f.texto);
  const t = fraseEnUnaLinea(f.texto);
  return f.acusado ? `${f.acusado}: ${t}` : t;
}

/** Una frase de la encuesta con "Editar" para dejarla prolija (como va a salir la opción) */
function LineaEditable({
  original,
  editado,
  onGuardar,
}: {
  original: string;
  editado: string | null | undefined;
  onGuardar: (texto: string | null) => Promise<void> | void;
}) {
  const actual = editado || original;
  const [abierta, setAbierta] = useState(false);
  const [texto, setTexto] = useState(actual);
  const [guardando, setGuardando] = useState(false);
  const largo = texto.replace(/\s+/g, " ").trim().length;
  const guardar = async (t: string | null) => {
    setGuardando(true);
    try {
      await onGuardar(t);
      setAbierta(false);
    } catch (e) {
      alert((e as Error).message);
    } finally {
      setGuardando(false);
    }
  };
  if (!abierta)
    return (
      <span className="min-w-0">
        <span className={editado ? "text-crema" : ""}>{actual}</span>
        {editado && <span className="ml-2 text-xs text-oro">editada</span>}
        <button
          type="button"
          className="ml-2 text-xs underline text-chicle hover:text-crema"
          onClick={(e) => {
            e.preventDefault();
            setTexto(actual);
            setAbierta(true);
          }}
        >
          Editar
        </button>
      </span>
    );
  return (
    <span className="block space-y-1.5">
      <textarea
        className="w-full bg-noche border border-chicle/60 rounded-lg px-3 py-2 text-sm"
        rows={2}
        value={texto}
        autoFocus
        onChange={(e) => setTexto(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter" && !e.shiftKey) {
            e.preventDefault();
            void guardar(texto.trim() === original.trim() ? null : texto);
          }
          if (e.key === "Escape") setAbierta(false);
        }}
      />
      <span className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
        <span className={largo > LARGO_OPCION ? "text-oro" : "text-lila"}>
          {largo}/{LARGO_OPCION}
          {largo > LARGO_OPCION && " · en la opción se corta con “…” (en el mensaje de la encuesta sale entera)"}
        </span>
        <span className="ml-auto flex gap-3">
          {editado && (
            <button type="button" className="underline text-lila hover:text-crema" disabled={guardando} onClick={() => guardar(null)}>
              Volver a la original
            </button>
          )}
          <button type="button" className="underline text-lila hover:text-crema" onClick={() => setAbierta(false)}>
            Cancelar
          </button>
          <button
            type="button"
            className="font-bold text-chicle hover:text-crema"
            disabled={guardando || !largo}
            onClick={() => guardar(texto.trim() === original.trim() ? null : texto)}
          >
            {guardando ? "Guardando…" : "Guardar"}
          </button>
        </span>
      </span>
      <span className="block text-xs text-lila">
        Escribila como va a salir en la encuesta, con el nombre adelante (“Tomi: …”). Para diálogos: “Pipe: … / Zamora: …”.
      </span>
    </span>
  );
}

type DatosBot = {
  conectado: boolean;
  visto: number | null;
  config: { encuestaAuto: boolean; horaEncuesta: number | null; duracionEncuesta: number | null; horaAviso: number | null };
  estado: {
    version?: string;
    prendidoDesde?: string;
    servidor?: string | null;
    canalFrases?: { id: string; nombre: string } | null;
    canalAvisos?: { id: string; nombre: string } | null;
    canales?: { id: string; nombre: string }[];
    permisos?: { donde: string; que: string; ok: boolean }[];
    proximaEncuesta?: string | null;
    ultimasEstadisticas?: string | null;
    horas?: { encuesta: number; aviso: number; estadisticas: number; duracion: number };
  } | null;
  ordenes: Orden[];
};

const campo = "w-full bg-noche border border-lila/30 rounded-lg px-3 py-2 placeholder:text-lila/60";
const tarjeta = "rounded-2xl bg-terciopelo p-5 flex flex-col gap-3";

const NOMBRES: Record<string, string> = {
  estadisticas: "Recalcular estadísticas",
  aviso: "Publicar el aviso del día",
  probar_avisos: "Probar avisos por privado",
  cerrar_encuestas: "Anunciar encuestas terminadas",
  encuesta_auto: "Encuesta automática",
  candidatas: "Traer frases para elegir",
  probar_encuesta: "Probar la encuesta por privado",
  encuesta_manual: "Encuesta con frases elegidas",
  importar: "Encuestas viejas",
  mensaje: "Mandar mensaje",
  imagenes: "Capturas por privado",
};

function hace(ms: number) {
  const s = Math.max(0, Math.round((Date.now() - ms) / 1000));
  if (s < 60) return `hace ${s} s`;
  const m = Math.round(s / 60);
  if (m < 60) return `hace ${m} min`;
  const h = Math.round(m / 60);
  if (h < 48) return `hace ${h} h`;
  return `hace ${Math.round(h / 24)} días`;
}

const fecha = (iso?: string | null) =>
  iso ? new Date(iso).toLocaleString("es-AR", { weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }) : "—";

// El mes de la próxima encuesta: desde el 20 es el mes en curso (se vota el 1 del siguiente); antes, el anterior
function mesPasado() {
  const d = new Date();
  const enCurso = d.getDate() >= 20;
  d.setDate(1);
  if (!enCurso) d.setMonth(d.getMonth() - 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
}

function Interruptor({ titulo, texto, encendido, onCambiar }: { titulo: string; texto: string; encendido: boolean; onCambiar: (v: boolean) => void }) {
  return (
    <button
      role="switch"
      aria-checked={encendido}
      onClick={() => onCambiar(!encendido)}
      className={`text-left rounded-2xl p-4 border-2 transition-colors flex items-center gap-4 ${
        encendido ? "border-verde bg-verde/15" : "border-lila/20 bg-noche/40"
      }`}
    >
      <span className={`w-12 h-7 rounded-full p-1 transition-colors shrink-0 ${encendido ? "bg-[var(--franja-3)]" : "bg-lila/30"}`}>
        <span className={`block w-5 h-5 rounded-full bg-crema transition-transform ${encendido ? "translate-x-5" : ""}`} />
      </span>
      <span>
        <span className="block font-extrabold">{titulo}</span>
        <span className="block text-sm text-crema/75">{texto}</span>
      </span>
    </button>
  );
}

export function PanelBot({ config, accion, premio = "el premio del año" }: { config: ConfigPagina; accion: Accion; premio?: string }) {
  const [d, setD] = useState<DatosBot | null>(null);
  const [error, setError] = useState<string | null>(null);

  const cargar = useCallback(async () => {
    try {
      setD(await pedir<DatosBot>("/api/admin/bot"));
      setError(null);
    } catch (e) {
      setError((e as Error).message);
    }
  }, []);

  // Mientras hay algo en marcha se actualiza seguido; si no, cada tanto
  const ocupado = d?.ordenes.some((o) => o.estado === "pendiente" || o.estado === "en_curso");
  useEffect(() => {
    const primera = setTimeout(cargar, 0);
    const t = setInterval(cargar, ocupado ? 4000 : 20000);
    return () => {
      clearTimeout(primera);
      clearInterval(t);
    };
  }, [cargar, ocupado]);

  const ordenar = useCallback(
    async (tipo: string, args: Record<string, unknown> = {}) => {
      const r = await pedir<{ id: number }>("/api/admin/bot", { method: "POST", body: JSON.stringify({ tipo, args }) });
      await cargar();
      return r.id;
    },
    [cargar]
  );

  if (error && !d) return <p className="text-rojo">No se pudo cargar el estado del bot: {error}</p>;
  if (!d) return null;

  return (
    <section id="bot" className="space-y-6">
      <div className="flex flex-wrap items-center gap-4">
        <h2 className="text-2xl font-extrabold">Bot de Discord</h2>
        <Estado d={d} />
      </div>
      {!d.conectado && (
        <p className="rounded-xl border border-oro/40 bg-oro/10 px-4 py-3 text-sm text-oro">
          {d.visto
            ? `El bot no responde desde ${hace(d.visto)}. Lo que pidas queda en la fila y lo hace cuando vuelva.`
            : "El bot todavía no se conectó con el panel (puede ser que se esté actualizando). Lo que pidas queda en la fila."}
        </p>
      )}

      <Info d={d} />
      <Ajustes d={d} config={config} accion={accion} recargar={cargar} />
      <Acciones d={d} ordenar={ordenar} premio={premio} />
      <Historial ordenes={d.ordenes} />
    </section>
  );
}

function Estado({ d }: { d: DatosBot }) {
  return (
    <span
      className={`inline-flex items-center gap-2 rounded-full px-3 py-1 text-sm font-semibold ${
        d.conectado ? "bg-verde/20 text-[var(--franja-3)]" : "bg-rojo/20 text-rojo"
      }`}
    >
      <span className={`w-2.5 h-2.5 rounded-full ${d.conectado ? "bg-[var(--franja-3)] animate-pulse" : "bg-rojo"}`} aria-hidden />
      {d.conectado ? `Conectado (${hace(d.visto!)})` : "Desconectado"}
    </span>
  );
}

function Info({ d }: { d: DatosBot }) {
  const e = d.estado;
  if (!e) return null;
  const malos = (e.permisos ?? []).filter((p) => !p.ok);
  const filas: [string, string][] = [
    ["Servidor", e.servidor ?? "—"],
    ["Canal de frases", e.canalFrases ? `#${e.canalFrases.nombre}` : "No lo encuentra"],
    ["Próxima encuesta automática", d.config.encuestaAuto ? fecha(e.proximaEncuesta) : "Apagada"],
    ["Últimas estadísticas", e.ultimasEstadisticas ? fecha(e.ultimasEstadisticas) : `Todos los días a las ${e.horas?.estadisticas ?? 5}:00`],
    ["Prendido desde", fecha(e.prendidoDesde)],
    ["Versión", e.version ?? "—"],
  ];
  return (
    <div className="grid lg:grid-cols-[1fr_20rem] gap-4">
      <dl className="grid sm:grid-cols-2 lg:grid-cols-3 gap-x-6 gap-y-3 rounded-2xl bg-terciopelo p-5">
        {filas.map(([k, v]) => (
          <div key={k}>
            <dt className="text-xs text-lila">{k}</dt>
            <dd className="font-semibold">{v}</dd>
          </div>
        ))}
      </dl>
      <div className={`rounded-2xl p-5 ${malos.length ? "bg-rojo/15 border border-rojo/40" : "bg-terciopelo"}`}>
        <p className="font-bold">{malos.length ? "Le faltan permisos" : "Permisos en orden"}</p>
        {malos.length ? (
          <ul className="mt-2 space-y-1 text-sm">
            {malos.map((p) => (
              <li key={p.donde + p.que}>
                ✗ {p.que} <span className="text-lila">en {p.donde}</span>
              </li>
            ))}
            <li className="text-xs text-lila pt-1">Se arregla en Discord: Ajustes del servidor → Roles → el rol del bot.</li>
          </ul>
        ) : (
          <p className="mt-1 text-sm text-crema/75">Puede leer el canal, mandar mensajes, crear encuestas y mencionar @everyone.</p>
        )}
      </div>
    </div>
  );
}

function Ajustes({ d, config, accion, recargar }: { d: DatosBot; config: ConfigPagina; accion: Accion; recargar: () => Promise<void> }) {
  const horas = d.estado?.horas;
  const inicial = {
    horaEncuesta: d.config.horaEncuesta === null ? "" : String(d.config.horaEncuesta),
    duracionEncuesta: d.config.duracionEncuesta === null ? "" : String(d.config.duracionEncuesta),
    horaAviso: d.config.horaAviso === null ? "" : String(d.config.horaAviso),
    canal: config.canalAvisos ?? "",
  };
  const [f, setF] = useState(inicial);
  const cambio = JSON.stringify(f) !== JSON.stringify(inicial);
  const canales = (d.estado?.canales ?? []).filter((c) => c.id !== d.estado?.canalFrases?.id);
  const canalElegido = canales.find((c) => c.id === f.canal || c.nombre === f.canal.replace(/^#/, ""));

  const patchBot = (c: object, ok: string) =>
    accion(async () => {
      await pedir("/api/admin/bot", { method: "PATCH", body: JSON.stringify(c) });
      await recargar();
    }, ok);

  const horasOpciones = Array.from({ length: 24 }, (_, h) => h);

  return (
    <div className="rounded-2xl bg-terciopelo p-5 sm:p-6 space-y-5">
      <h3 className="font-extrabold text-lg">Ajustes</h3>
      <div className="grid sm:grid-cols-2 gap-4">
        <Interruptor
          titulo="Encuesta automática del día 1"
          texto={d.config.encuestaAuto ? "Publica sola la encuesta del mes anterior" : "Apagada: solo la publican ustedes"}
          encendido={d.config.encuestaAuto}
          onCambiar={(v) => patchBot({ encuestaAuto: v }, v ? "Encuesta automática prendida" : "Encuesta automática apagada")}
        />
        <Interruptor
          titulo="Aviso diario"
          texto={
            config.avisoDiario
              ? `Avisa con @everyone a las ${horas?.aviso ?? 20}:00 en ${canalElegido ? `#${canalElegido.nombre}` : "el canal elegido"}`
              : "Apagado: el bot no avisa nada"
          }
          encendido={config.avisoDiario}
          onCambiar={(v) =>
            accion(() => pedir("/api/admin", { method: "PATCH", body: JSON.stringify({ avisoDiario: v }) }), v ? "Aviso diario prendido" : "Aviso diario apagado")
          }
        />
      </div>
      <form
        className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3 items-end"
        onSubmit={(e) => {
          e.preventDefault();
          const n = (v: string) => (v === "" ? null : Number(v));
          accion(async () => {
            await pedir("/api/admin/bot", {
              method: "PATCH",
              body: JSON.stringify({ horaEncuesta: n(f.horaEncuesta), duracionEncuesta: n(f.duracionEncuesta), horaAviso: n(f.horaAviso) }),
            });
            await pedir("/api/admin", { method: "PATCH", body: JSON.stringify({ canalAvisos: f.canal }) });
            await recargar();
          }, "Ajustes del bot guardados");
        }}
      >
        <label className="text-sm text-lila grid gap-1">
          Hora de la encuesta del día 1
          <select className={campo} value={f.horaEncuesta} onChange={(e) => setF({ ...f, horaEncuesta: e.target.value })}>
            <option value="">Por defecto ({horas?.encuesta ?? 12}:00)</option>
            {horasOpciones.map((h) => (
              <option key={h} value={h}>
                {h}:00
              </option>
            ))}
          </select>
        </label>
        <label className="text-sm text-lila grid gap-1">
          Cuánto dura la encuesta (horas)
          <input
            type="number"
            min={1}
            max={168}
            className={campo}
            value={f.duracionEncuesta}
            placeholder={`Por defecto (${horas?.duracion ?? 24})`}
            onChange={(e) => setF({ ...f, duracionEncuesta: e.target.value })}
          />
        </label>
        <label className="text-sm text-lila grid gap-1">
          Hora del aviso diario
          <select className={campo} value={f.horaAviso} onChange={(e) => setF({ ...f, horaAviso: e.target.value })}>
            <option value="">Por defecto ({horas?.aviso ?? 20}:00)</option>
            {horasOpciones.map((h) => (
              <option key={h} value={h}>
                {h}:00
              </option>
            ))}
          </select>
        </label>
        <label className="text-sm text-lila grid gap-1">
          Canal del aviso diario
          {canales.length ? (
            <select className={campo} value={canalElegido?.id ?? ""} onChange={(e) => setF({ ...f, canal: e.target.value })}>
              <option value="">Elegí un canal…</option>
              {canales.map((c) => (
                <option key={c.id} value={c.id}>
                  #{c.nombre}
                </option>
              ))}
            </select>
          ) : (
            <input className={campo} value={f.canal} onChange={(e) => setF({ ...f, canal: e.target.value })} placeholder="nombre del canal o link" />
          )}
        </label>
        <div className="sm:col-span-2 lg:col-span-4 flex flex-wrap items-center gap-3">
          <button className="btn btn-fantasma py-2" disabled={!cambio}>
            Guardar ajustes
          </button>
          <span className="text-xs text-lila">El bot toma los cambios en menos de un minuto. El aviso nunca sale en el canal de frases.</span>
        </div>
      </form>
    </div>
  );
}

function Acciones({
  d,
  ordenar,
  premio,
}: {
  d: DatosBot;
  ordenar: (tipo: string, args?: Record<string, unknown>) => Promise<number>;
  premio: string;
}) {
  const anioActual = new Date().getFullYear();
  const [anioStats, setAnioStats] = useState(String(anioActual));
  const [mes, setMes] = useState(mesPasado());
  const [horasEnc, setHorasEnc] = useState("");
  const [forzar, setForzar] = useState(false);
  const [idCandidatas, setIdCandidatas] = useState<number | null>(null);
  const [elegidas, setElegidas] = useState<string[]>([]);
  const [ediciones, setEdiciones] = useState<Record<string, string>>({});
  const [guardada, setGuardada] = useState<Seleccion | null>(null);
  const cargarGuardada = useCallback(async (m: string) => {
    try {
      const r = await pedir<{ seleccion: Seleccion | null }>(`/api/admin/seleccion?mes=${m}`);
      setGuardada(r.seleccion);
    } catch {
      setGuardada(null);
    }
  }, []);
  useEffect(() => {
    const t = setTimeout(() => void cargarGuardada(mes), 0);
    return () => clearTimeout(t);
  }, [mes, cargarGuardada]);
  const [anioImp, setAnioImp] = useState(String(anioActual));
  const [pregunta, setPregunta] = useState("");
  const [idVista, setIdVista] = useState<number | null>(null);
  const [canalMsg, setCanalMsg] = useState("");
  const [texto, setTexto] = useState("");
  const [todos, setTodos] = useState(false);
  const [anioImg, setAnioImg] = useState(String(anioActual));
  const [enviando, setEnviando] = useState<string | null>(null);
  const [idRoles, setIdRoles] = useState<number | null>(null);

  const porId = useMemo(() => new Map(d.ordenes.map((o) => [o.id, o])), [d.ordenes]);
  const candidatas = idCandidatas ? porId.get(idCandidatas) : undefined;
  const vista = idVista ? porId.get(idVista) : undefined;
  const ordenRoles = idRoles ? porId.get(idRoles) : undefined;
  const planRoles = Array.isArray(ordenRoles?.datos) ? (ordenRoles.datos as PlanRol[]) : null;
  const esPruebaRoles = Boolean(ordenRoles?.args?.prueba || ordenRoles?.args?.quitar_prueba);
  const canales = d.estado?.canales ?? [];

  const pedirA = async (clave: string, tipo: string, args: Record<string, unknown> = {}) => {
    setEnviando(clave);
    try {
      return await ordenar(tipo, args);
    } catch (e) {
      alert((e as Error).message);
      return null;
    } finally {
      setEnviando(null);
    }
  };
  const boton = (clave: string, texto: string, onClick: () => void, extra = "btn-fantasma", disabled = false) => (
    <button type="button" className={`btn ${extra} py-2`} onClick={onClick} disabled={disabled || enviando === clave}>
      {enviando === clave ? "Pidiendo…" : texto}
    </button>
  );
  const enMarcha = (o?: Orden) => o && (o.estado === "pendiente" || o.estado === "en_curso");

  return (
    <div className="space-y-4">
      <h3 className="font-extrabold text-lg">Pedirle algo al bot</h3>
      <div className="grid md:grid-cols-2 xl:grid-cols-3 gap-4">
        <div className={tarjeta}>
          <p className="font-bold">Estadísticas</p>
          <p className="text-sm text-crema/75">Recalcula todo (rankings, premios automáticos, Tu año, diálogos y dudosas) y lo sube a la página.</p>
          <div className="flex gap-2 mt-auto">
            <input className={`${campo} w-28`} type="number" value={anioStats} onChange={(e) => setAnioStats(e.target.value)} aria-label="Año" />
            {boton("stats", "Recalcular", () => pedirA("stats", "estadisticas", { anio: Number(anioStats) }), "btn-chicle")}
          </div>
        </div>

        <div className={tarjeta}>
          <p className="font-bold">Avisos</p>
          <p className="text-sm text-crema/75">El aviso del día (votación o cuenta regresiva) con @everyone, o una prueba que te llega solo a vos por privado.</p>
          <div className="flex flex-wrap gap-2 mt-auto">
            {boton("aviso", "Publicar ahora", () => {
              if (confirm("¿Publicar ya el aviso con @everyone?")) void pedirA("aviso", "aviso");
            })}
            {boton("probar", "Probar por privado", () => pedirA("probar", "probar_avisos"), "btn-chicle")}
          </div>
        </div>

        <div className={tarjeta}>
          <p className="font-bold">Encuestas terminadas</p>
          <p className="text-sm text-crema/75">Anuncia ya a los ganadores de las encuestas que cerraron y los carga en {premio} (también lo hace solo cada 20 minutos).</p>
          <div className="mt-auto">{boton("cerrar", "Anunciar ganadores", () => pedirA("cerrar", "cerrar_encuestas"))}</div>
        </div>

        <div className={`${tarjeta} md:col-span-2 xl:col-span-3`}>
          <p className="font-bold">Encuesta del mes</p>
          <div className="flex flex-wrap items-end gap-3">
            <label className="text-sm text-lila grid gap-1">
              Mes de las frases
              <input type="month" className={campo} value={mes} onChange={(e) => setMes(e.target.value)} />
            </label>
            <label className="text-sm text-lila grid gap-1">
              Duración (horas)
              <input type="number" min={1} max={168} className={`${campo} w-32`} placeholder={`${d.estado?.horas?.duracion ?? 24}`} value={horasEnc} onChange={(e) => setHorasEnc(e.target.value)} />
            </label>
            <label className="flex items-center gap-2 text-sm pb-2">
              <input type="checkbox" checked={forzar} onChange={(e) => setForzar(e.target.checked)} /> Publicar aunque ya haya una de ese mes
            </label>
          </div>
          <div className="flex flex-wrap gap-2">
            {boton("cand", guardada ? "Cambiar las frases elegidas" : "Elegir las frases a mano", async () => {
              setElegidas(guardada?.frases.map((f) => f.id) ?? []);
              setEdiciones(Object.fromEntries((guardada?.frases ?? []).filter((f) => f.editado).map((f) => [f.id, f.editado as string])));
              const id = await pedirA("cand", "candidatas", { mes });
              if (id) setIdCandidatas(id);
            }, "btn-chicle")}
            {boton("pruebaEnc", "Probar por privado", () => pedirA("pruebaEnc", "probar_encuesta", { mes }))}
            {boton("auto", guardada ? "Publicar ahora (con las guardadas)" : "Publicar ahora (las 10 más reaccionadas)", () => {
              if (confirm(`¿Publicar ya ${putom(mes)} con @everyone?`))
                void pedirA("auto", "encuesta_auto", { mes, horas: horasEnc ? Number(horasEnc) : null, forzar });
            })}
          </div>
          {guardada ? (
            <div className="rounded-xl border border-oro/40 bg-oro/10 p-4 space-y-2">
              <div className="flex flex-wrap items-center gap-3">
                <p className="font-semibold text-oro">
                  Guardadas para {putom(mes)} ({guardada.frases.length})
                </p>
                <span className="text-xs text-lila">
                  {guardada.guardadoPor ? `por ${guardada.guardadoPor} · ` : ""}
                  {hace(guardada.guardadoEn)}
                </span>
                <button
                  type="button"
                  className="ml-auto text-sm underline text-lila hover:text-crema"
                  onClick={async () => {
                    if (!confirm("¿Vaciar la selección? El día 1 van a ir las 10 más reaccionadas.")) return;
                    await pedir("/api/admin/seleccion", { method: "DELETE", body: JSON.stringify({ mes }) });
                    setGuardada(null);
                  }}
                >
                  Vaciar
                </button>
              </div>
              <ol className="text-sm space-y-2 list-decimal pl-5">
                {guardada.frases.map((f) => (
                  <li key={f.id}>
                    <LineaEditable
                      original={lineaOriginal(f)}
                      editado={f.editado}
                      onGuardar={async (t) => {
                        const r = await pedir<{ seleccion: Seleccion }>("/api/admin/seleccion", {
                          method: "PATCH",
                          body: JSON.stringify({ mes, id: f.id, editado: t }),
                        });
                        setGuardada(r.seleccion);
                      }}
                    />
                  </li>
                ))}
              </ol>
              <p className="text-xs text-lila">El día 1 el bot publica {putom(mes)} con estas, en este orden. Si se borró alguna del canal, la saltea.</p>
            </div>
          ) : (
            <p className="text-sm text-lila">Si no eligen nada, el día 1 van las 10 frases más reaccionadas del mes.</p>
          )}
          {candidatas && enMarcha(candidatas) && <p className="text-sm text-lila">Buscando las frases de ese mes en el canal…</p>}
          {candidatas?.estado === "error" && <p className="text-sm text-rojo">{candidatas.resultado}</p>}
          {candidatas?.estado === "ok" && Array.isArray(candidatas.datos) && (
            <div className="space-y-3">
              <p className="text-sm text-lila">
                {candidatas.resultado} Van {elegidas.length} de 10.
              </p>
              <ul className="grid md:grid-cols-2 gap-2 max-h-[28rem] overflow-y-auto pr-1">
                {(candidatas.datos as Candidata[]).map((c) => {
                  const marcada = elegidas.includes(c.id);
                  return (
                    <li key={c.id} className={`rounded-xl border ${marcada ? "border-chicle bg-chicle/10" : "border-lila/15 hover:border-lila/40"}`}>
                      <label className="flex gap-3 px-3 py-2 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={marcada}
                          disabled={!marcada && elegidas.length >= 10}
                          onChange={() => setElegidas(marcada ? elegidas.filter((x) => x !== c.id) : [...elegidas, c.id])}
                        />
                        <span className="min-w-0 text-sm">
                          <span className="font-bold">{c.acusado ?? "?"}:</span> {c.texto}
                          <span className="block text-xs text-lila">
                            {c.reacciones} reacciones{c.fecha ? ` · ${c.fecha.split("-").reverse().join("/")}` : ""}
                          </span>
                        </span>
                      </label>
                      {marcada && (
                        <div className="px-3 pb-2 pl-10 text-sm">
                          <span className="text-xs text-lila block">En la encuesta:</span>
                          <LineaEditable
                            original={lineaOriginal(c)}
                            editado={ediciones[c.id]}
                            onGuardar={(t) =>
                              setEdiciones((x) => {
                                const n = { ...x };
                                if (t) n[c.id] = t;
                                else delete n[c.id];
                                return n;
                              })
                            }
                          />
                        </div>
                      )}
                    </li>
                  );
                })}
              </ul>
              <div className="flex flex-wrap gap-2">
                {boton("guardar", `Guardar para el día 1 (${elegidas.length})`, async () => {
                  const lista = candidatas.datos as Candidata[];
                  const frases = elegidas
                    .map((id) => lista.find((c) => c.id === id))
                    .filter(Boolean)
                    .map((c) => ({
                      id: c!.id,
                      texto: c!.texto,
                      acusado: c!.acusado,
                      reacciones: c!.reacciones,
                      url: c!.url,
                      opcion: c!.opcion ?? null,
                      editado: ediciones[c!.id] ?? null,
                    }));
                  setEnviando("guardar");
                  try {
                    const r = await pedir<{ seleccion: Seleccion }>("/api/admin/seleccion", {
                      method: "PUT",
                      body: JSON.stringify({ mes, frases }),
                    });
                    setGuardada(r.seleccion);
                    setIdCandidatas(null);
                  } catch (e) {
                    alert((e as Error).message);
                  } finally {
                    setEnviando(null);
                  }
                }, "btn-chicle", elegidas.length < 2)}
                {boton("manual", "Publicar ahora", () => {
                  if (confirm(`¿Publicar ya ${putom(mes)} con ${elegidas.length} frases y @everyone?`))
                    void pedirA("manual", "encuesta_manual", {
                      mes,
                      ids: elegidas,
                      textos: Object.fromEntries(elegidas.filter((i) => ediciones[i]).map((i) => [i, ediciones[i]])),
                      horas: horasEnc ? Number(horasEnc) : null,
                      forzar,
                    }).then(
                      (id) => id && setIdCandidatas(null)
                    );
                }, "btn-fantasma", elegidas.length < 2)}
              </div>
            </div>
          )}
        </div>

        <div className={`${tarjeta} md:col-span-2 xl:col-span-1`}>
          <p className="font-bold">Encuestas viejas</p>
          <p className="text-sm text-crema/75">Carga en {premio} a los ganadores de las encuestas que hicieron a mano. Primero mirá la vista previa.</p>
          <div className="flex gap-2">
            <input className={`${campo} w-28`} type="number" value={anioImp} onChange={(e) => setAnioImp(e.target.value)} aria-label="Año" />
            <input className={campo} value={pregunta} onChange={(e) => setPregunta(e.target.value)} placeholder="Filtrar por pregunta (opcional)" />
          </div>
          <div className="flex flex-wrap gap-2 mt-auto">
            {boton("vista", "Vista previa", async () => {
              const id = await pedirA("vista", "importar", { anio: Number(anioImp), pregunta, confirmar: false });
              if (id) setIdVista(id);
            })}
            {boton("cargar", "Cargar", () => {
              if (confirm("¿Cargar en la página lo de la vista previa? (No duplica; pisa los cambios a mano en esos meses.)"))
                void pedirA("cargar", "importar", { anio: Number(anioImp), pregunta, confirmar: true });
            }, "btn-chicle", vista?.estado !== "ok")}
          </div>
          {vista && enMarcha(vista) && <p className="text-sm text-lila">Leyendo las encuestas…</p>}
        </div>

        <div className={`${tarjeta} md:col-span-2 xl:col-span-1`}>
          <p className="font-bold">Mandar un mensaje como el bot</p>
          <select className={campo} value={canalMsg} onChange={(e) => setCanalMsg(e.target.value)} aria-label="Canal">
            <option value="">Elegí el canal…</option>
            {canales.map((c) => (
              <option key={c.id} value={c.id}>
                #{c.nombre}
              </option>
            ))}
          </select>
          <textarea className={`${campo} min-h-24`} value={texto} onChange={(e) => setTexto(e.target.value)} placeholder="Lo que va a decir el bot" maxLength={1900} />
          <div className="flex items-center gap-3 mt-auto">
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" checked={todos} onChange={(e) => setTodos(e.target.checked)} /> Con @everyone
            </label>
            {boton("msg", "Mandar", () => {
              const c = canales.find((x) => x.id === canalMsg);
              if (confirm(`¿Mandar el mensaje a #${c?.nombre}${todos ? " con @everyone" : ""}?`))
                void pedirA("msg", "mensaje", { canal: canalMsg, texto, everyone: todos }).then((id) => id && setTexto(""));
            }, "btn-chicle ml-auto", !canalMsg || !texto.trim())}
          </div>
        </div>

        <div className={`${tarjeta} md:col-span-2 xl:col-span-3`}>
          <p className="font-bold">Roles de los ganadores</p>
          <p className="text-sm text-crema/75">
            Cada ganador recibe en Discord un rol con el nombre del premio (se ve en su perfil). No llevan año: el año que
            viene se le saca al que lo tenía y pasa al nuevo. El de {premio} es “GAY DEL AÑO” con el año: el campeón
            aparece separado en la lista de miembros y los de años anteriores se lo quedan de recuerdo, sin separar.
            Primero mirá a quién le toca; después entregalos.
          </p>
          <div className="flex flex-wrap gap-2">
            {boton("rolesVer", "Ver a quién le toca", async () => {
              const id = await pedirA("rolesVer", "roles", { aplicar: false });
              if (id) setIdRoles(id);
            })}
            {boton(
              "roles",
              "Entregar roles",
              async () => {
                if (!confirm("¿Entregar los roles en Discord? A los que los tenían de antes (y no ganaron) se les sacan.")) return;
                const id = await pedirA("roles", "roles", { aplicar: true });
                if (id) setIdRoles(id);
              },
              "btn-chicle",
              !planRoles || esPruebaRoles
            )}
          </div>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm">
            <span className="text-lila">Probar antes:</span>
            <button
              type="button"
              className="underline text-chicle hover:text-crema disabled:opacity-50"
              disabled={enviando === "rolesPrueba"}
              onClick={async () => {
                if (!confirm("¿Darte todos los roles de premios a vos solo, para ver cómo quedan? Se crean en el servidor.")) return;
                const id = await pedirA("rolesPrueba", "roles", { prueba: true });
                if (id) setIdRoles(id);
              }}
            >
              Dármelos a mí
            </button>
            <button
              type="button"
              className="underline text-lila hover:text-crema disabled:opacity-50"
              disabled={enviando === "rolesQuitar"}
              onClick={async () => {
                const id = await pedirA("rolesQuitar", "roles", { quitar_prueba: true });
                if (id) setIdRoles(id);
              }}
            >
              Sacarme los de prueba
            </button>
          </div>
          {!planRoles && !enMarcha(ordenRoles) && (
            <p className="text-xs text-lila">Para entregar, primero tocá “Ver a quién le toca”.</p>
          )}
          {enMarcha(ordenRoles) && <p className="text-sm text-lila">El bot lo está armando… (tarda hasta 30 segundos)</p>}
          {ordenRoles?.resultado && !enMarcha(ordenRoles) && (
            <p className={`text-sm font-semibold ${ordenRoles.estado === "ok" ? "text-[var(--franja-3)]" : "text-oro"}`}>
              {ordenRoles.resultado}
            </p>
          )}
          {planRoles && (
            <ul className="divide-y divide-lila/10 rounded-xl border border-lila/15">
              {planRoles.map((r) => (
                <li key={r.premio} className="px-4 py-3 text-sm flex flex-wrap gap-x-6 gap-y-1">
                  <span className={`font-bold min-w-44 ${r.goty ? "text-oro" : "text-crema"}`}>
                    {r.premio}
                    {r.goty && r.rol && <span className="block text-xs font-semibold">rol “{r.rol}”, separado en la lista</span>}
                    {!r.rol_existe && <span className="ml-2 text-xs text-lila font-normal">(rol nuevo)</span>}
                  </span>
                  <span>
                    <span className="text-lila">Recibe:</span> {r.dar.length ? r.dar.join(", ") : "—"}
                  </span>
                  {r.recuerdo && (
                    <span className="text-lila">“{r.recuerdo}” queda de recuerdo (deja de verse separado)</span>
                  )}
                  {r.sacar.length > 0 && (
                    <span>
                      <span className="text-lila">Se le saca a:</span> {r.sacar.join(", ")}
                    </span>
                  )}
                  {r.sin_encontrar.length > 0 && (
                    <span className="text-oro">
                      No encontré: {r.sin_encontrar.join(", ")}
                      <span className="block text-xs text-lila font-normal">
                        Si el nominado tiene otro nombre, agregalo en Nombres y archivo → Nombres (por ejemplo
                        “felipe=Pipe”) y volvé a mirar.
                      </span>
                    </span>
                  )}
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className={`${tarjeta} md:col-span-2 xl:col-span-1`}>
          <p className="font-bold">Capturas del año</p>
          <p className="text-sm text-crema/75">Un archivo con todas las capturas del canal (sin las fotos IA del ganador). Te llega por privado en Discord.</p>
          <div className="flex gap-2 mt-auto">
            <input className={`${campo} w-28`} type="number" value={anioImg} onChange={(e) => setAnioImg(e.target.value)} aria-label="Año" />
            {boton("img", "Mandármelas", () => pedirA("img", "imagenes", { anio: Number(anioImg) }))}
          </div>
        </div>
      </div>
    </div>
  );
}

function Historial({ ordenes }: { ordenes: Orden[] }) {
  if (!ordenes.length) return null;
  const icono = (o: Orden) => (o.estado === "ok" ? "✅" : o.estado === "error" ? "❌" : o.estado === "en_curso" ? "⚙️" : "⏳");
  const estadoTexto = (o: Orden) =>
    o.estado === "pendiente" ? "Esperando al bot (pasa cada 30 s)" : o.estado === "en_curso" ? "El bot lo está haciendo…" : null;
  return (
    <div>
      <h3 className="font-extrabold text-lg">Últimos pedidos</h3>
      <ul className="mt-3 divide-y divide-lila/10 rounded-2xl bg-terciopelo">
        {ordenes.map((o) => (
          <li key={o.id} className="px-4 py-3">
            <details>
              <summary className="cursor-pointer list-none flex flex-wrap items-center gap-x-3 gap-y-1">
                <span aria-hidden className={o.estado === "en_curso" ? "inline-block animate-spin" : ""}>
                  {icono(o)}
                </span>
                <span className="font-semibold">{NOMBRES[o.tipo] ?? o.tipo}</span>
                <span className="text-sm text-lila">
                  {o.pedidoPorNombre ?? "?"} · {hace(o.creadoEn)}
                </span>
                <span className="text-sm text-crema/75 truncate basis-full sm:basis-auto sm:ml-auto max-w-full sm:max-w-md">
                  {estadoTexto(o) ?? (o.resultado ?? "").split("\n")[0]}
                </span>
              </summary>
              {o.resultado && <pre className="mt-3 whitespace-pre-wrap text-sm text-crema/85 font-sans">{o.resultado}</pre>}
            </details>
          </li>
        ))}
      </ul>
    </div>
  );
}
