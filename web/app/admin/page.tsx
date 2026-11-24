"use client";
import Link from "next/link";
import { useSession } from "next-auth/react";
import { useCallback, useEffect, useState } from "react";
import { Cargando, Marco } from "@/components/Marco";
import { Entrada } from "@/components/Entrada";
import { Aviso } from "@/components/Aviso";
import { COLORES_ORGULLO, FRANJA_CLARA, nombreMes, pedir } from "@/lib/cliente";
import type { CategoriaConNominados, CategoriaResultado, Nominado } from "@/lib/datos";
import { fraseEnUnaLinea } from "@/lib/frase";
import { PanelBot } from "@/components/PanelBot";
import { SeccionCapturas } from "@/components/SeccionCapturas";
import { Captura } from "@/components/Captura";

type Panel = {
  config: {
    votacionAbierta: boolean;
    resultadosPublicos: boolean;
    tuAnioPublico: boolean;
    cuentaRegresiva: boolean;
    avisoDiario: boolean;
    canalAvisos: string | null;
    fechaGala: string | null;
    cierreVotacion: string | null;
  };
  resultados: { votantes: number; anio: number; categorias: CategoriaResultado[] };
  categorias: CategoriaConNominados[];
  votantes: { nombre: string; categorias: number; ultimo: number }[];
  discordConfigurado: boolean;
};

type Persona = { id: string; nombre: string };
type Correcciones = {
  anio: number;
  dialogos: {
    message_id: string;
    url: string;
    texto: string;
    autor: string;
    fecha: string;
    tipo?: "dialogo" | "dudosa" | "corregida";
    hablantes: Persona[];
    acusado_id: string | null;
  }[];
  correcciones: { messageId: string; acusadoId: string | null; acusadoNombre: string | null; texto: string | null; url: string | null }[];
  personas: Persona[];
};

const PESTANAS = [
  ["inicio", "Antes de la gala"],
  ["categorias", "Categorías"],
  ["bot", "Bot y avisos"],
  ["frases", "Frases y fotos"],
  ["archivo", "Nombres y archivo"],
] as const;
type Pestana = (typeof PESTANAS)[number][0];

const TIPOS: Record<string, string> = {
  votacion: "Se vota",
  jurado: "Elige el jurado",
  automatica: "Automática",
};

const CALCULOS: Record<string, string> = {
  stalker: "Stalker: quién más anotó a una misma persona",
  ovacion: "Ovación: frase con más reacciones",
  reincidente: "Reincidente: más veces en la encuesta del mes",
  consecutivas: "Frases consecutivas: más frases seguidas",
  putoms: "Más Putoms: el que más veces ganó la encuesta del mes",
  revelacion: "Revelación: el que más creció vs. el año anterior",
  mas_anotado: "El más anotado: más menciones",
  mas_anota: "El que más anota: más mensajes",
};

export default function Admin() {
  const { data, status } = useSession();
  if (status === "loading") return <Cargando />;
  if (status === "unauthenticated") return <Entrada />;
  if (!data?.user?.esAdmin) {
    return (
      <Marco>
        <Aviso
          titulo="Esto es solo para admins"
          texto={`El panel lo ven solo los admins de la página. Si tenés que ser uno, pasale tu ID de Discord a quien maneja la página: ${data?.user?.id ?? "?"}`}
          accion={<Link href="/" className="btn btn-fantasma">Volver a votar</Link>}
        />
      </Marco>
    );
  }
  return (
    <Marco>
      <PanelAdmin />
    </Marco>
  );
}

function PanelAdmin() {
  const [p, setP] = useState<Panel | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);
  const [corr, setCorr] = useState<Correcciones | null>(null);
  // Pestaña actual en la dirección (#bot, #categorias…): se puede recargar o pasar el link sin perderla
  const [pestana, setPestana] = useState<Pestana>(() => {
    const h = typeof window !== "undefined" ? window.location.hash.slice(1) : "";
    return (PESTANAS.find(([id]) => id === h)?.[0] ?? "inicio") as Pestana;
  });
  const elegirPestana = (id: Pestana) => {
    setPestana(id);
    history.replaceState(null, "", `#${id}`);
    window.scrollTo({ top: 0 });
  };

  const cargar = useCallback(async () => {
    try {
      const [panel, c] = await Promise.all([pedir<Panel>("/api/admin"), pedir<Correcciones>("/api/admin/correcciones")]);
      setP(panel);
      setCorr(c);
    } catch (e) {
      setError((e as Error).message);
    }
  }, []);
  useEffect(() => {
    Promise.all([pedir<Panel>("/api/admin"), pedir<Correcciones>("/api/admin/correcciones")])
      .then(([panel, c]) => {
        setP(panel);
        setCorr(c);
      })
      .catch((e: Error) => setError(e.message));
  }, []);

  const accion = async (fn: () => Promise<unknown>, ok?: string) => {
    try {
      await fn();
      if (ok) setAviso(ok);
      await cargar();
    } catch (e) {
      setAviso((e as Error).message);
    }
  };

  if (error) return <Aviso titulo="No se pudo cargar el panel" texto={error} />;
  if (!p) return <Cargando />;

  const cambiarConfig = (c: Partial<Panel["config"]>) =>
    accion(() => pedir("/api/admin", { method: "PATCH", body: JSON.stringify(c) }));

  const mover = (indice: number, delta: number) => {
    const ids = p.categorias.map((c) => c.id);
    const destino = indice + delta;
    if (destino < 0 || destino >= ids.length) return;
    [ids[indice], ids[destino]] = [ids[destino], ids[indice]];
    accion(() => pedir("/api/admin/categorias/orden", { method: "POST", body: JSON.stringify({ ids }) }));
  };

  const pendientes = tareasPendientes(p).filter((t) => !t.ok).length;
  const premioMensual = p.categorias.find((c) => c.id === "puto-de-oro")?.titulo ?? "el premio del año";
  const deVotacion = p.resultados.categorias.filter((c) => c.tipo === "votacion" && c.resultados.length);

  return (
    <div className="pt-6 space-y-12">
      <div className="flex flex-wrap items-end gap-4">
        <h1 className="disco text-5xl holo mr-auto">Panel de admin</h1>
        <Link href="/gala/pantalla" className="btn btn-chicle">
          Abrir modo pantalla
        </Link>
      </div>

      {aviso && (
        <div role="status" className="fixed bottom-5 left-1/2 -translate-x-1/2 z-50 bg-crema text-noche font-semibold rounded-full px-5 py-3 shadow-lg flex gap-4 items-center">
          {aviso}
          <button onClick={() => setAviso(null)} aria-label="Cerrar" className="text-noche/60">✕</button>
        </div>
      )}

      <nav aria-label="Secciones del panel" className="sticky top-0 z-30 -mx-4 sm:-mx-6 px-4 sm:px-6 py-3 bg-noche/90 backdrop-blur border-b border-lila/15 flex gap-2 overflow-x-auto">
        {PESTANAS.map(([id, texto]) => (
          <button
            key={id}
            onClick={() => elegirPestana(id)}
            aria-current={pestana === id ? "page" : undefined}
            className={`whitespace-nowrap rounded-full px-4 py-2 text-sm font-semibold ${
              pestana === id ? "bg-crema text-noche" : "bg-terciopelo text-lila hover:text-crema"
            }`}
          >
            {texto}
            {id === "inicio" && pendientes > 0 && (
              <span className="ml-2 inline-grid place-items-center min-w-5 h-5 px-1 rounded-full bg-oro text-noche text-xs">{pendientes}</span>
            )}
          </button>
        ))}
      </nav>

      {pestana === "inicio" && (
        <>
          <Checklist p={p} irA={elegirPestana} />
      {/* Estado */}
      <section className="grid sm:grid-cols-3 gap-4">
        <Interruptor
          titulo="Votación"
          encendido={p.config.votacionAbierta}
          textoOn="Abierta: la gente puede votar"
          textoOff="Cerrada: nadie puede votar"
          onCambiar={(v) => cambiarConfig({ votacionAbierta: v })}
        />
        <Interruptor
          titulo="Resultados"
          encendido={p.config.resultadosPublicos}
          textoOn="Publicados: todos ven la gala"
          textoOff="Ocultos: solo los admins los ven"
          onCambiar={(v) => cambiarConfig({ resultadosPublicos: v })}
        />
        <Interruptor
          titulo="Tu año"
          encendido={p.config.tuAnioPublico}
          textoOn="Publicado: cada uno ve su resumen"
          textoOff="Oculto: solo lo ven los admins"
          onCambiar={(v) => cambiarConfig({ tuAnioPublico: v })}
        />
      </section>

      {/* Resultados */}
      <section>
        <div className="flex flex-wrap items-baseline gap-4">
          <h2 className="text-2xl font-extrabold">Cómo viene la votación</h2>
          <span className="text-lila">{p.resultados.votantes === 1 ? "Votó 1 persona" : `Votaron ${p.resultados.votantes} personas`}</span>
          <Link href="/gala" className="ml-auto text-sm underline text-lila hover:text-crema">
            Ver la gala como la van a ver todos
          </Link>
        </div>
        <div className="mt-6 grid md:grid-cols-2 gap-8">
          {deVotacion.map((c, i) => (
            <div key={c.id}>
              <p className="font-bold" style={{ color: FRANJA_CLARA[i % 6] }}>
                {c.titulo} <span className="text-lila font-normal text-sm">({c.totalVotos} {c.totalVotos === 1 ? "voto" : "votos"})</span>
              </p>
              {c.empate.length > 1 && (
                <p className="text-xs text-oro mt-0.5">
                  {c.desempateElegido ? "Empate desempatado a mano" : "Empate: elegí el ganador en la pestaña Categorías"}
                </p>
              )}
              <ul className="mt-2 space-y-1.5">
                {c.resultados.slice(0, 5).map((f) => (
                  <li key={f.id} className="text-sm">
                    <div className="flex justify-between items-center gap-3">
                      {f.imagen && <Captura src={f.imagen} alt="" className="w-10 h-7 rounded shrink-0" />}
                      <span className={`truncate mr-auto ${f.ganador ? "text-oro font-semibold" : ""}`}>
                        {f.origen === "mensual" ? `${f.nombre}: ${fraseEnUnaLinea(f.descripcion)}` : f.nombre}
                      </span>
                      <span className="text-lila shrink-0">{f.votos}</span>
                    </div>
                    <div className="h-1.5 rounded-full bg-terciopelo mt-1">
                      <div
                        className="h-full rounded-full"
                        style={{ width: `${f.porcentaje}%`, background: f.ganador ? "var(--color-oro)" : COLORES_ORGULLO[i % 6] }}
                      />
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </section>

      {/* Quién votó */}
      <section>
        <h2 className="text-2xl font-extrabold">Quién votó</h2>
        <p className="text-lila mt-1">Se ve quién votó y en cuántas categorías, no a quién.</p>
        {p.votantes.length === 0 ? (
          <p className="mt-4 text-crema/70">Todavía nadie.</p>
        ) : (
          <ul className="mt-4 flex flex-wrap gap-2">
            {p.votantes.map((v) => (
              <li key={v.nombre} className="bg-terciopelo rounded-full px-3 py-1.5 text-sm">
                {v.nombre} <span className="text-lila">{v.categorias}</span>
              </li>
            ))}
          </ul>
        )}
      </section>

        </>
      )}

      {pestana === "categorias" && (
        <>
      {/* Categorías */}
      <section>
        <h2 className="text-2xl font-extrabold">Categorías</h2>
        <div className="text-lila mt-1 max-w-2xl space-y-2">
          <p>
            Están en el orden en que se votan y se revelan en la gala; cambialo con las flechas. Hay tres tipos:{" "}
            <strong className="text-crema">Se vota</strong> (la vota todo el grupo),{" "}
            <strong className="text-crema">Elige el jurado</strong> (ustedes marcan el ganador y se revela en la gala) y{" "}
            <strong className="text-crema">Automática</strong> (la calcula el bot con los datos del canal).
          </p>
          <p>
            Los ganadores de cada encuesta mensual entran solos a {premioMensual}. Para una captura o frase, pegá el link del
            mensaje de Discord (click derecho en el mensaje → Copiar enlace del mensaje) y se completa solo.
          </p>
        </div>
        {!p.discordConfigurado && (
          <p className="mt-3 text-sm text-oro">
            Falta DISCORD_BOT_TOKEN en la configuración de la página: sin eso no se pueden usar links de Discord.
          </p>
        )}
        <div className="mt-8 space-y-4">
          {p.categorias.map((c, i) => (
            <EditorCategoria
              key={c.id}
              cat={c}
              resultado={p.resultados.categorias.find((r) => r.id === c.id)}
              anio={p.resultados.anio}
              color={FRANJA_CLARA[i % 6]}
              accion={accion}
              personas={corr?.personas ?? []}
              onSubir={i > 0 ? () => mover(i, -1) : undefined}
              onBajar={i < p.categorias.length - 1 ? () => mover(i, 1) : undefined}
            />
          ))}
        </div>
        <NuevaCategoria accion={accion} />
      </section>

        </>
      )}

      {pestana === "bot" && (
        <>
      <CuentaRegresivaAdmin config={p.config} accion={accion} />

      <PanelBot config={p.config} accion={accion} premio={premioMensual} />

        </>
      )}

      {pestana === "frases" && (
        <>
      {/* Para quién cuenta cada frase */}
      {corr && <SeccionCorrecciones c={corr} accion={accion} />}

      {/* Fotos: cuáles cuentan como capturas y nominarlas */}
      <SeccionCapturas categorias={p.categorias} accion={accion} />

        </>
      )}

      {pestana === "archivo" && (
        <>
      {/* Nombres reales */}
      <SeccionNombres accion={accion} />

      {/* Ganadores de galas anteriores */}
      <SeccionArchivo accion={accion} />

          <CopiaDeSeguridad />
      {/* Borrar */}
      <section className="border-2 border-rojo/40 rounded-2xl p-6">
        <h2 className="text-xl font-extrabold text-[var(--franja-0)]">Empezar una edición nueva</h2>
        <p className="text-crema/80 mt-1">Borra todos los votos. Los nominados y las categorías quedan.</p>
        <button
          className="btn mt-4 bg-rojo text-crema"
          onClick={() => {
            const t = prompt("Esto no se puede deshacer. Escribí BORRAR para confirmar.");
            if (t === "BORRAR")
              accion(
                () => pedir("/api/admin", { method: "DELETE", body: JSON.stringify({ confirmar: "BORRAR" }) }),
                "Votos borrados"
              );
          }}
        >
          Borrar todos los votos
        </button>
      </section>
        </>
      )}
    </div>
  );
}

function Interruptor({
  titulo,
  encendido,
  textoOn,
  textoOff,
  onCambiar,
}: {
  titulo: string;
  encendido: boolean;
  textoOn: string;
  textoOff: string;
  onCambiar: (v: boolean) => void;
}) {
  return (
    <button
      role="switch"
      aria-checked={encendido}
      onClick={() => onCambiar(!encendido)}
      className={`text-left rounded-2xl p-5 border-2 transition-colors flex items-center gap-4 ${
        encendido ? "border-verde bg-verde/15" : "border-lila/20 bg-terciopelo"
      }`}
    >
      <span className={`w-12 h-7 rounded-full p-1 transition-colors shrink-0 ${encendido ? "bg-[var(--franja-3)]" : "bg-lila/30"}`}>
        <span className={`block w-5 h-5 rounded-full bg-crema transition-transform ${encendido ? "translate-x-5" : ""}`} />
      </span>
      <span>
        <span className="block font-extrabold text-lg">{titulo}</span>
        <span className="block text-sm text-crema/75">{encendido ? textoOn : textoOff}</span>
      </span>
    </button>
  );
}

type Accion = (fn: () => Promise<unknown>, ok?: string) => Promise<void>;

const campo = "w-full bg-noche border border-lila/30 rounded-lg px-3 py-2 placeholder:text-lila/60";

function EditorCategoria({
  cat,
  resultado,
  anio,
  color,
  accion,
  personas,
  onSubir,
  onBajar,
}: {
  cat: CategoriaConNominados;
  resultado?: CategoriaResultado;
  anio: number;
  color: string;
  accion: Accion;
  personas: Persona[];
  onSubir?: () => void;
  onBajar?: () => void;
}) {
  const [abierta, setAbierta] = useState(false);
  const [editando, setEditando] = useState(false);
  const inicial = { titulo: cat.titulo, descripcion: cat.descripcion, emoji: cat.emoji, tipo: cat.tipo, clave: cat.clave ?? "" };
  const [t, setT] = useState(inicial);
  const ganadoresJurado = cat.nominados.filter((n) => n.ganadorJurado).length;

  let resumen = `${cat.nominados.length} ${cat.nominados.length === 1 ? "nominado" : "nominados"}`;
  if (cat.tipo === "jurado") resumen += ganadoresJurado ? ", ganador elegido" : ", falta elegir ganador";
  if (cat.tipo === "automatica") resumen = resultado?.resultados.length ? `ganador: ${resultado.resultados.filter((r) => r.ganador).map((r) => r.nombre).join(" y ")}` : "sin datos todavía";
  const hayEmpate = (resultado?.empate.length ?? 0) > 1;
  const variosGanadores = (resultado?.resultados.filter((r) => r.ganador).length ?? 0) > 1;
  if (hayEmpate)
    resumen += resultado?.desempateElegido ? " · empate desempatado a mano" : variosGanadores ? " · ¡empate! elegí el ganador" : " · empate (se desempató solo)";

  return (
    <div className="flex gap-2 items-start">
      <div className="flex flex-col gap-1 pt-3">
        <button
          className="w-8 h-8 rounded-lg bg-terciopelo text-lila hover:text-crema disabled:opacity-25"
          onClick={onSubir}
          disabled={!onSubir}
          aria-label={`Subir ${cat.titulo}`}
        >
          ↑
        </button>
        <button
          className="w-8 h-8 rounded-lg bg-terciopelo text-lila hover:text-crema disabled:opacity-25"
          onClick={onBajar}
          disabled={!onBajar}
          aria-label={`Bajar ${cat.titulo}`}
        >
          ↓
        </button>
      </div>
      <details open={abierta} onToggle={(e) => setAbierta((e.target as HTMLDetailsElement).open)} className="rounded-2xl bg-terciopelo flex-1 min-w-0">
        <summary className="cursor-pointer list-none px-5 py-4 flex flex-wrap items-center gap-x-3 gap-y-1">
          <span className="text-2xl" aria-hidden>{cat.emoji}</span>
          <span className="font-extrabold text-lg" style={{ color }}>{cat.titulo}</span>
          <span
            className={`text-xs font-bold rounded-full px-2.5 py-1 ${
              cat.tipo === "votacion" ? "bg-chicle/20 text-chicle" : cat.tipo === "jurado" ? "bg-oro/20 text-oro" : "bg-[var(--franja-4)]/20 text-[var(--franja-4)]"
            }`}
          >
            {TIPOS[cat.tipo] ?? cat.tipo}
          </span>
          <span className={`text-sm ${(cat.tipo === "jurado" && !ganadoresJurado) || (hayEmpate && variosGanadores) ? "text-oro" : "text-lila"}`}>{resumen}</span>
          <span className="ml-auto text-lila" aria-hidden>{abierta ? "−" : "+"}</span>
        </summary>
        <div className="px-5 pb-5 space-y-5">
          {editando ? (
            <form
              className="grid sm:grid-cols-[5rem_1fr_12rem] gap-3"
              onSubmit={(e) => {
                e.preventDefault();
                const cuerpo = { ...t, clave: t.tipo === "automatica" ? t.clave : null };
                accion(() => pedir(`/api/admin/categorias/${cat.id}`, { method: "PATCH", body: JSON.stringify(cuerpo) }), "Categoría guardada").then(() =>
                  setEditando(false)
                );
              }}
            >
              <input className={campo} value={t.emoji} onChange={(e) => setT({ ...t, emoji: e.target.value })} aria-label="Emoji" />
              <input className={campo} value={t.titulo} onChange={(e) => setT({ ...t, titulo: e.target.value })} aria-label="Nombre" />
              <select className={campo} value={t.tipo} onChange={(e) => setT({ ...t, tipo: e.target.value })} aria-label="Tipo">
                {Object.entries(TIPOS).map(([v, l]) => (
                  <option key={v} value={v}>{l}</option>
                ))}
              </select>
              <input className={`${campo} sm:col-span-3`} value={t.descripcion} onChange={(e) => setT({ ...t, descripcion: e.target.value })} aria-label="Descripción" placeholder="Descripción" />
              {t.tipo === "automatica" && (
                <select className={`${campo} sm:col-span-3`} value={t.clave} onChange={(e) => setT({ ...t, clave: e.target.value })} aria-label="Qué calcula">
                  <option value="">Elegí qué calcula…</option>
                  {Object.entries(CALCULOS).map(([v, l]) => (
                    <option key={v} value={v}>{l}</option>
                  ))}
                </select>
              )}
              <div className="sm:col-span-3 flex gap-2">
                <button className="btn btn-chicle py-2" disabled={t.tipo === "automatica" && !t.clave}>Guardar</button>
                <button
                  type="button"
                  className="btn btn-fantasma py-2"
                  onClick={() => {
                    setT(inicial);
                    setEditando(false);
                  }}
                >
                  Cancelar
                </button>
              </div>
            </form>
          ) : (
            <div className="flex flex-wrap gap-3 items-center">
              <p className="text-crema/80 mr-auto">{cat.descripcion}</p>
              <button
                className="text-sm underline text-lila hover:text-crema"
                onClick={() => {
                  setT(inicial);
                  setEditando(true);
                }}
              >
                Editar categoría
              </button>
              <button
                className="text-sm underline text-[var(--franja-0)]"
                onClick={() => {
                  if (confirm(`¿Borrar "${cat.titulo}" con todos sus nominados y votos?`))
                    accion(() => pedir(`/api/admin/categorias/${cat.id}`, { method: "DELETE" }), "Categoría borrada");
                }}
              >
                Borrar
              </button>
            </div>
          )}

          {resultado && hayEmpate && <Desempate resultado={resultado} accion={accion} />}

          {cat.tipo === "automatica" ? (
            <VistaAutomatica resultado={resultado} anio={anio} categoriaId={cat.id} accion={accion} />
          ) : (
            <>
              {cat.tipo === "jurado" && (
                <p className="text-sm text-oro">
                  Tocá <strong>Elegir ganador</strong> en el que gana. Si hay empate, podés marcar más de uno. Nadie lo ve
                  hasta que se revela en la gala.
                </p>
              )}
              <ul className="divide-y divide-lila/10">
                {cat.nominados.map((n) => (
                  <FilaNominado key={n.id} n={n} jurado={cat.tipo === "jurado"} accion={accion} personas={personas} />
                ))}
              </ul>
              <NuevoNominado categoriaId={cat.id} accion={accion} />
            </>
          )}
        </div>
      </details>
    </div>
  );
}

function Desempate({ resultado, accion }: { resultado: CategoriaResultado; accion: Accion }) {
  const elegir = (clave: string | null, ok: string) =>
    accion(() => pedir("/api/admin/desempate", { method: "POST", body: JSON.stringify({ categoriaId: resultado.id, clave }) }), ok);
  const elegido = resultado.desempateElegido;
  const ganadores = resultado.resultados.filter((r) => r.ganador);
  const soloSe = !elegido && ganadores.length === 1; // se desempató solo (el que llegó primero)
  return (
    <div className={`rounded-xl border-2 p-4 ${soloSe || elegido ? "border-lila/30 bg-noche/40" : "border-oro/50 bg-oro/10"}`}>
      <p className={`font-bold ${soloSe || elegido ? "text-crema" : "text-oro"}`}>Empate entre {resultado.empate.length}</p>
      <p className="text-sm text-crema/80 mt-0.5">
        {elegido
          ? "Ya elegiste quién gana. En la gala y en el Salón aparece solo ese. Podés cambiarlo o volver al empate."
          : soloSe
            ? `Se desempata solo: gana ${ganadores[0].nombre}, que llegó primero. Si querés otro, elegilo.`
            : "Elegí quién se lleva el premio. Si no elegís, en la gala ganan todos los empatados."}
      </p>
      <div className="mt-3 flex flex-wrap gap-2">
        {resultado.empate.map((e) => (
          <button
            key={e.clave}
            className={`rounded-full px-4 py-1.5 text-sm font-semibold border-2 max-w-full truncate ${
              elegido === e.clave ? "bg-oro text-noche border-oro" : "border-oro/40 text-crema hover:border-oro"
            }`}
            onClick={() => elegir(e.clave, `Gana ${e.nombre}`)}
            aria-pressed={elegido === e.clave}
            title={e.nombre}
          >
            {elegido === e.clave && "👑 "}
            {e.nombre}
          </button>
        ))}
        {elegido && (
          <button className="text-sm underline text-lila hover:text-crema px-2" onClick={() => elegir(null, "Volvió el empate")}>
            Dejar el empate
          </button>
        )}
      </div>
    </div>
  );
}

function VistaAutomatica({
  resultado,
  anio,
  categoriaId,
  accion,
}: {
  resultado?: CategoriaResultado;
  anio: number;
  categoriaId: string;
  accion: Accion;
}) {
  if (!resultado) return null;
  const ocultos = "ocultos" in resultado ? Number(resultado.ocultos ?? 0) : 0;
  const mostrarTodos = ocultos > 0 && (
    <button
      className="text-sm underline text-lila hover:text-crema"
      onClick={() =>
        accion(() => pedir("/api/admin/ajustes", { method: "DELETE", body: JSON.stringify({ categoriaId }) }), "Volvieron todos")
      }
    >
      Volver a mostrar {ocultos === 1 ? "al que sacaron" : `a los ${ocultos} que sacaron`}
    </button>
  );
  if (!resultado.resultados.length) {
    return (
      <div className="space-y-2">
        <p className="text-sm text-lila">{("pendiente" in resultado && resultado.pendiente) || "Todavía no hay datos."}</p>
        {mostrarTodos}
      </div>
    );
  }
  return (
    <div>
      <p className="text-sm text-lila mb-3">
        Nominados de {anio} según los datos del bot (se actualiza todos los días). En la gala gana el primero. Pueden
        corregir el nombre o el texto, o sacar a alguien: entra el siguiente.
      </p>
      <ol className="divide-y divide-lila/10">
        {resultado.resultados.map((r, i) => (
          <FilaAutomatica key={r.id} r={r} puesto={i + 1} categoriaId={categoriaId} accion={accion} />
        ))}
      </ol>
      <div className="mt-3">{mostrarTodos}</div>
    </div>
  );
}

function FilaAutomatica({
  r,
  puesto,
  categoriaId,
  accion,
}: {
  r: CategoriaResultado["resultados"][number];
  puesto: number;
  categoriaId: string;
  accion: Accion;
}) {
  const claveFila = "claveFila" in r ? String(r.claveFila) : "";
  const editado = "editado" in r && Boolean(r.editado);
  const [editando, setEditando] = useState(false);
  const [f, setF] = useState({ nombre: r.nombre, descripcion: r.descripcion });
  const ajustar = (cuerpo: object, ok: string) =>
    accion(() => pedir("/api/admin/ajustes", { method: "POST", body: JSON.stringify({ categoriaId, claveFila, ...cuerpo }) }), ok);

  if (editando) {
    return (
      <li className="py-3">
        <form
          className="grid gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            ajustar({ nombre: f.nombre, descripcion: f.descripcion }, "Nominado corregido").then(() => setEditando(false));
          }}
        >
          <input className={campo} value={f.nombre} onChange={(e) => setF({ ...f, nombre: e.target.value })} aria-label="Nombre" />
          <textarea
            className={`${campo} min-h-20`}
            value={f.descripcion}
            onChange={(e) => setF({ ...f, descripcion: e.target.value })}
            aria-label="Texto"
          />
          <p className="text-xs text-lila">
            Para un diálogo, una persona por renglón: <code>@Laucha : frase</code>. Lo que va después de las comillas se
            muestra como comentario.
          </p>
          <div className="flex gap-3">
            <button className="btn btn-chicle py-2">Guardar</button>
            <button type="button" className="btn btn-fantasma py-2" onClick={() => setEditando(false)}>
              Cancelar
            </button>
          </div>
        </form>
      </li>
    );
  }

  return (
    <li className="py-3 flex gap-3 items-start">
      <span className="text-lila text-sm w-5 text-right pt-0.5">{puesto}</span>
      <div className="min-w-0 flex-1">
        <p>
          <span className={`font-bold ${r.ganador ? "text-oro" : ""}`}>{r.nombre}</span>
          <span className="text-sm text-lila ml-3">{r.detalle}</span>
          {editado && <span className="text-xs text-oro ml-3">editado</span>}
        </p>
        <p className="text-sm text-crema/75 line-clamp-2">{fraseEnUnaLinea(r.descripcion)}</p>
      </div>
      <div className="flex flex-wrap justify-end gap-x-4 gap-y-1 shrink-0 text-sm">
        <button
          className="text-lila hover:text-crema"
          onClick={() => {
            setF({ nombre: r.nombre, descripcion: r.descripcion });
            setEditando(true);
          }}
        >
          Editar
        </button>
        {editado && (
          <button
            className="text-lila hover:text-crema"
            onClick={() => ajustar({ nombre: null, descripcion: null }, "Volvió al original")}
          >
            Original
          </button>
        )}
        <button className="text-lila hover:text-rojo" onClick={() => ajustar({ oculto: true }, `Sacaste a ${r.nombre}`)}>
          Sacar
        </button>
      </div>
    </li>
  );
}

function FilaNominado({ n, jurado, accion, personas }: { n: Nominado; jurado: boolean; accion: Accion; personas: Persona[] }) {
  const [editando, setEditando] = useState(false);
  const imagenPropia = n.imagen && !n.imagen.startsWith("/api/imagen/") ? n.imagen : "";
  const inicial = { nombre: n.nombre, descripcion: n.descripcion, emoji: n.emoji, imagenUrl: imagenPropia, mes: n.mes ?? "" };
  const [f, setF] = useState(inicial);

  if (editando) {
    return (
      <li className="py-4">
        <form
          className="grid sm:grid-cols-[1fr_9rem] gap-3"
          onSubmit={(e) => {
            e.preventDefault();
            accion(
              () => pedir(`/api/admin/nominados/${n.id}`, { method: "PATCH", body: JSON.stringify(f) }),
              "Cambios guardados"
            ).then(() => setEditando(false));
          }}
        >
          <input className={campo} value={f.nombre} onChange={(e) => setF({ ...f, nombre: e.target.value })} aria-label="Nombre (quién la dijo)" placeholder="Nombre" />
          <input
            className={campo}
            value={f.mes}
            onChange={(e) => setF({ ...f, mes: e.target.value })}
            aria-label="Mes (AAAA-MM)"
            placeholder="Mes: 2026-09"
            pattern="\d{4}-\d{2}"
            title="Año y mes, por ejemplo 2026-09. Vacío si no corresponde."
          />
          <textarea
            className={`${campo} sm:col-span-2 min-h-20`}
            value={f.descripcion}
            onChange={(e) => setF({ ...f, descripcion: e.target.value })}
            aria-label="Frase o descripción"
            placeholder="Frase o descripción"
          />
          {!n.imagen?.startsWith("/api/imagen/") && (
            <input
              className={`${campo} sm:col-span-2`}
              value={f.imagenUrl}
              onChange={(e) => setF({ ...f, imagenUrl: e.target.value })}
              aria-label="Link a una imagen"
              placeholder="Link a una imagen (opcional)"
            />
          )}
          <div className="sm:col-span-2 flex gap-2">
            <button className="btn btn-chicle py-2" disabled={!f.nombre.trim()}>Guardar</button>
            <button
              type="button"
              className="btn btn-fantasma py-2"
              onClick={() => {
                setF(inicial);
                setEditando(false);
              }}
            >
              Cancelar
            </button>
          </div>
        </form>
      </li>
    );
  }

  return (
    <li className={`py-3 flex gap-3 items-start ${n.ganadorJurado ? "bg-oro/10 -mx-3 px-3 rounded-xl" : ""}`}>
      {n.imagen && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={n.imagen} alt="" className="w-16 h-16 object-cover rounded-lg shrink-0" />
      )}
      <div className="min-w-0 flex-1">
        <p className="font-bold">
          {n.nombre}
          {n.ganadorJurado && <span className="ml-2 text-oro text-sm">👑 Ganador</span>}
        </p>
        <p className="text-sm text-crema/75 line-clamp-2">{n.descripcion}</p>
        <p className="text-xs text-lila mt-1">
          {n.origen === "mensual" ? `Ganadora de ${nombreMes(n.mes)}` : "Cargado a mano"}
          {n.autor ? `, anotó ${n.autor}` : ""}
        </p>
        {n.origen === "mensual" && (
          <label className={`mt-2 flex flex-wrap items-center gap-2 text-xs ${n.discordUserId ? "text-lila" : "text-oro"}`}>
            {n.discordUserId ? "Es de" : "Sin vincular a nadie (Tu año no la encuentra). Es de"}
            <select
              className="bg-noche border border-lila/30 rounded-md px-2 py-1 text-crema"
              value={n.discordUserId ?? ""}
              onChange={(e) =>
                accion(
                  () => pedir(`/api/admin/nominados/${n.id}`, { method: "PATCH", body: JSON.stringify({ discordUserId: e.target.value || null }) }),
                  "Ganadora vinculada"
                )
              }
            >
              <option value="">Elegí a quién…</option>
              {n.discordUserId && !personas.some((p) => p.id === n.discordUserId) && (
                <option value={n.discordUserId}>{n.nombre}</option>
              )}
              {personas.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.nombre}
                </option>
              ))}
            </select>
          </label>
        )}
      </div>
      <div className="flex flex-wrap justify-end gap-x-4 gap-y-1 shrink-0">
        {jurado && (
          <button
            className={`text-sm font-semibold ${n.ganadorJurado ? "text-oro" : "text-lila hover:text-oro"}`}
            onClick={() =>
              accion(
                () => pedir(`/api/admin/nominados/${n.id}`, { method: "PATCH", body: JSON.stringify({ ganadorJurado: !n.ganadorJurado }) }),
                n.ganadorJurado ? "Ya no es ganador" : "Ganador elegido"
              )
            }
          >
            {n.ganadorJurado ? "Quitar ganador" : "Elegir ganador"}
          </button>
        )}
        <button
          className="text-sm text-lila hover:text-crema"
          aria-label={`Editar a ${n.nombre}`}
          onClick={() => {
            setF(inicial);
            setEditando(true);
          }}
        >
          Editar
        </button>
        <button
          className="text-sm text-lila hover:text-[var(--franja-0)]"
          aria-label={`Sacar a ${n.nombre}`}
          onClick={() => {
            if (confirm(`¿Sacar a "${n.nombre}"? Se borran sus votos.`))
              accion(() => pedir(`/api/admin/nominados/${n.id}`, { method: "DELETE" }), "Nominado sacado");
          }}
        >
          Sacar
        </button>
      </div>
    </li>
  );
}

function NuevoNominado({ categoriaId, accion }: { categoriaId: string; accion: Accion }) {
  const vacio = { nombre: "", descripcion: "", emoji: "", discordUrl: "", imagenUrl: "" };
  const [f, setF] = useState(vacio);
  return (
    <form
      className="grid sm:grid-cols-[1fr_2fr] gap-3 pt-2 border-t border-lila/10"
      onSubmit={(e) => {
        e.preventDefault();
        accion(
          () => pedir("/api/admin/nominados", { method: "POST", body: JSON.stringify({ ...f, categoriaId }) }),
          "Nominado agregado"
        ).then(() => setF(vacio));
      }}
    >
      <p className="sm:col-span-2 text-sm font-semibold text-lila pt-3">Agregar nominado</p>
      <input className={`${campo} sm:col-span-2`} placeholder="Link de un mensaje de Discord (opcional, completa lo demás)" value={f.discordUrl} onChange={(e) => setF({ ...f, discordUrl: e.target.value })} />
      <input className={campo} placeholder="Nombre" value={f.nombre} onChange={(e) => setF({ ...f, nombre: e.target.value })} aria-label="Nombre" />
      <input className={campo} placeholder="Descripción o frase" value={f.descripcion} onChange={(e) => setF({ ...f, descripcion: e.target.value })} aria-label="Descripción" />
      <input className={campo} placeholder="Link a una imagen (opcional)" value={f.imagenUrl} onChange={(e) => setF({ ...f, imagenUrl: e.target.value })} aria-label="Imagen" />
      <button className="btn btn-chicle py-2" disabled={!f.nombre && !f.discordUrl}>Agregar</button>
    </form>
  );
}

function NuevaCategoria({ accion }: { accion: Accion }) {
  const vacio = { titulo: "", descripcion: "", emoji: "", tipo: "jurado", clave: "" };
  const [f, setF] = useState(vacio);
  return (
    <form
      className="mt-8 rounded-2xl border-2 border-dashed border-lila/20 p-5 grid sm:grid-cols-[5rem_1fr_12rem] gap-3"
      onSubmit={(e) => {
        e.preventDefault();
        accion(() => pedir("/api/admin/categorias", { method: "POST", body: JSON.stringify(f) }), "Categoría creada").then(() => setF(vacio));
      }}
    >
      <p className="sm:col-span-3 font-semibold">Nueva categoría</p>
      <input className={campo} placeholder="🏆" value={f.emoji} onChange={(e) => setF({ ...f, emoji: e.target.value })} aria-label="Emoji" />
      <input className={campo} placeholder="Nombre, por ejemplo Llorón de Oro" value={f.titulo} onChange={(e) => setF({ ...f, titulo: e.target.value })} aria-label="Nombre de la categoría" />
      <select className={campo} value={f.tipo} onChange={(e) => setF({ ...f, tipo: e.target.value })} aria-label="Tipo">
        {Object.entries(TIPOS).map(([v, l]) => (
          <option key={v} value={v}>{l}</option>
        ))}
      </select>
      <input className={`${campo} sm:col-span-3`} placeholder="Descripción" value={f.descripcion} onChange={(e) => setF({ ...f, descripcion: e.target.value })} aria-label="Descripción" />
      {f.tipo === "automatica" && (
        <select className={`${campo} sm:col-span-3`} value={f.clave} onChange={(e) => setF({ ...f, clave: e.target.value })} aria-label="Qué calcula">
          <option value="">Elegí qué calcula…</option>
          {Object.entries(CALCULOS).map(([v, l]) => (
            <option key={v} value={v}>{l}</option>
          ))}
        </select>
      )}
      <div className="sm:col-span-3">
        <button className="btn btn-fantasma py-2" disabled={!f.titulo || (f.tipo === "automatica" && !f.clave)}>
          Crear categoría
        </button>
      </div>
    </form>
  );
}

function SeccionCorrecciones({ c, accion }: { c: Correcciones; accion: Accion }) {
  const [verTodos, setVerTodos] = useState(false);
  const [filtro, setFiltro] = useState<"pendientes" | "todas">("pendientes");
  const [link, setLink] = useState("");
  const [quien, setQuien] = useState("");
  const corregidas = new Map(c.correcciones.map((x) => [x.messageId, x]));
  const pendientes = c.dialogos.filter((d) => !corregidas.has(d.message_id));
  const lista = filtro === "pendientes" ? pendientes : c.dialogos;
  const dialogos = verTodos ? lista : lista.slice(0, 12);

  const elegir = (messageId: string, persona: Persona | null, extra: { texto?: string; url?: string } = {}) =>
    accion(
      () =>
        pedir("/api/admin/correcciones", {
          method: "POST",
          body: JSON.stringify({ messageId, acusadoId: persona?.id ?? null, acusadoNombre: persona?.nombre ?? null, ...extra }),
        }),
      persona ? `Ahora cuenta para ${persona.nombre}` : "Esa frase ya no cuenta"
    );
  const automatico = (messageId: string) =>
    accion(() => pedir("/api/admin/correcciones", { method: "DELETE", body: JSON.stringify({ messageId }) }), "Volvió a lo automático");

  const sueltas = c.correcciones.filter((x) => !c.dialogos.some((d) => d.message_id === x.messageId));

  return (
    <section>
      <h2 className="text-2xl font-extrabold">Para quién cuenta cada frase</h2>
      <p className="text-lila mt-1 max-w-2xl">
        Una frase cuenta para quien aparece como &quot;@persona :&quot;. Si hablan varios, cuenta para el último. Acá
        aparecen esos diálogos y las <b>dudosas</b>: mensajes que arroban a alguien sin el formato, o que dicen
        &quot;nombre: frase&quot; sin arrobar. Las dudosas no cuentan hasta que les den el visto bueno. Los cambios se
        aplican la próxima vez que el bot recalcula (todos los días a las 5:00 o con{" "}
        <code className="text-chicle">/estadisticas</code>).
      </p>

      <div className="mt-4 flex gap-2 text-sm" role="tablist">
        {(
          [
            ["pendientes", `Sin revisar (${pendientes.length})`],
            ["todas", `Todas (${c.dialogos.length})`],
          ] as const
        ).map(([k, t]) => (
          <button
            key={k}
            role="tab"
            aria-selected={filtro === k}
            onClick={() => setFiltro(k)}
            className={`rounded-full px-4 py-1.5 border ${filtro === k ? "bg-crema text-noche border-crema font-bold" : "border-lila/30 hover:border-crema"}`}
          >
            {t}
          </button>
        ))}
      </div>

      {lista.length === 0 ? (
        <p className="mt-4 text-crema/70">
          {c.dialogos.length === 0
            ? `Todavía no hay frases para revisar en ${c.anio}. Aparecen cuando el bot sube las estadísticas.`
            : "Nada pendiente. Están todas revisadas."}
        </p>
      ) : (
        <ul className="mt-6 space-y-3">
          {dialogos.map((d) => {
            const cor = corregidas.get(d.message_id);
            const actual = cor ? cor.acusadoId : d.tipo === "dudosa" ? null : d.acusado_id ?? d.hablantes.at(-1)?.id ?? null;
            const otros = c.personas.filter((p) => !d.hablantes.some((h) => h.id === p.id));
            return (
              <li key={d.message_id} className="rounded-2xl bg-terciopelo p-4">
                <p className="text-[0.7rem] uppercase tracking-widest font-bold mb-1 text-lila">
                  {d.tipo === "dudosa" ? (cor ? "Dudosa" : <span className="text-oro">Dudosa: no cuenta hasta que la revisen</span>) : d.tipo === "corregida" ? "Corregida" : "Diálogo"}
                </p>
                <p className="whitespace-pre-line text-crema/90">{d.texto}</p>
                <p className="text-xs text-lila mt-2">
                  {d.fecha.split("-").reverse().join("/")}, anotó {d.autor}.{" "}
                  <a href={d.url} target="_blank" rel="noreferrer" className="underline decoration-dotted hover:text-crema">
                    ver en Discord
                  </a>
                  {cor && <span className="ml-2 text-oro">Corregida a mano</span>}
                </p>
                <div className="mt-3 flex flex-wrap items-center gap-2 text-sm">
                  <span className="text-lila">Cuenta para:</span>
                  {d.hablantes.map((h) => (
                    <button
                      key={h.id}
                      onClick={() => elegir(d.message_id, h, { texto: d.texto, url: d.url })}
                      className={`rounded-full px-3 py-1 border ${actual === h.id ? "bg-chicle text-noche border-chicle font-bold" : "border-lila/30 hover:border-crema"}`}
                    >
                      {h.nombre}
                    </button>
                  ))}
                  <select
                    aria-label="Otra persona"
                    className={`rounded-full px-3 py-1 border bg-noche ${actual && otros.some((p) => p.id === actual) ? "border-chicle text-chicle font-bold" : "border-lila/30"}`}
                    value={actual && otros.some((p) => p.id === actual) ? actual : ""}
                    onChange={(e) => {
                      const p = otros.find((x) => x.id === e.target.value);
                      if (p) elegir(d.message_id, p, { texto: d.texto, url: d.url });
                    }}
                  >
                    <option value="">{d.hablantes.length ? "Otra persona…" : "Elegí a quién…"}</option>
                    {otros.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.nombre}
                      </option>
                    ))}
                  </select>
                  <button
                    onClick={() => elegir(d.message_id, null, { texto: d.texto, url: d.url })}
                    className={`rounded-full px-3 py-1 border ${cor && !cor.acusadoId ? "bg-rojo text-crema border-rojo font-bold" : "border-lila/30 hover:border-crema"}`}
                  >
                    No cuenta
                  </button>
                  {cor && (
                    <button onClick={() => automatico(d.message_id)} className="text-xs underline text-lila hover:text-crema ml-2">
                      Volver a lo automático
                    </button>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}
      {lista.length > 12 && (
        <button className="mt-3 text-sm underline text-lila hover:text-crema" onClick={() => setVerTodos(!verTodos)}>
          {verTodos ? "Ver menos" : `Ver las ${lista.length}`}
        </button>
      )}

      <form
        className="mt-8 rounded-2xl border-2 border-dashed border-lila/20 p-5 grid sm:grid-cols-[1fr_14rem_auto] gap-3 items-center"
        onSubmit={(e) => {
          e.preventDefault();
          const persona = c.personas.find((p) => p.id === quien) ?? null;
          accion(
            () =>
              pedir("/api/admin/correcciones", {
                method: "POST",
                body: JSON.stringify({ link, acusadoId: persona?.id ?? null, acusadoNombre: persona?.nombre ?? null }),
              }),
            "Frase corregida"
          ).then(() => {
            setLink("");
            setQuien("");
          });
        }}
      >
        <p className="sm:col-span-3 font-semibold">Corregir otra frase</p>
        <input
          className={campo}
          placeholder="Link del mensaje de Discord"
          value={link}
          onChange={(e) => setLink(e.target.value)}
          aria-label="Link del mensaje"
        />
        <select className={campo} value={quien} onChange={(e) => setQuien(e.target.value)} aria-label="Para quién cuenta">
          <option value="">No cuenta</option>
          {c.personas.map((p) => (
            <option key={p.id} value={p.id}>
              Cuenta para {p.nombre}
            </option>
          ))}
        </select>
        <button className="btn btn-fantasma py-2" disabled={!link.trim()}>
          Guardar
        </button>
      </form>

      {sueltas.length > 0 && (
        <ul className="mt-4 space-y-2 text-sm">
          {sueltas.map((x) => (
            <li key={x.messageId} className="flex flex-wrap gap-3 items-center">
              <span className="text-crema/85">
                {x.url ? (
                  <a href={x.url} target="_blank" rel="noreferrer" className="underline decoration-dotted">
                    Mensaje {x.messageId.slice(-6)}
                  </a>
                ) : (
                  `Mensaje ${x.messageId.slice(-6)}`
                )}
                : {x.acusadoId ? `cuenta para ${x.acusadoNombre ?? x.acusadoId}` : "no cuenta"}
              </span>
              <button onClick={() => automatico(x.messageId)} className="text-xs underline text-lila hover:text-crema">
                Volver a lo automático
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function SeccionNombres({ accion }: { accion: Accion }) {
  const [texto, setTexto] = useState<string | null>(null);
  const [guardado, setGuardado] = useState("");

  useEffect(() => {
    pedir<{ apodos: { clave: string; nombre: string }[] }>("/api/admin/apodos")
      .then((r) => {
        const t = r.apodos.map((a) => `${a.clave}=${a.nombre}`).join("\n");
        setTexto(t);
        setGuardado(t);
      })
      .catch(() => setTexto(""));
  }, []);

  if (texto === null) return null;
  const lineas = texto.split("\n").filter((l) => l.trim()).length;

  return (
    <section>
      <h2 className="text-2xl font-extrabold">Nombres</h2>
      <p className="text-lila mt-1 max-w-2xl">
        Cómo se llama cada uno de verdad. Una línea por persona: <code className="text-chicle">nombre de discord=nombre real</code>.
        Sirve el usuario o el apodo que se ve en Discord. Se usa en las estadísticas, los premios, Tu año y la gala. Al
        guardar, los ganadores de cada mes que tengan el nombre de Discord pasan al nombre real; lo demás se actualiza la
        próxima vez que el bot recalcula (5:00 o <code className="text-chicle">/estadisticas</code>).
      </p>
      <form
        className="mt-4 max-w-xl"
        onSubmit={(e) => {
          e.preventDefault();
          accion(async () => {
            const r = await pedir<{ guardados: number; renombrados: number }>("/api/admin/apodos", {
              method: "PUT",
              body: JSON.stringify({ texto }),
            });
            setGuardado(texto);
            return r;
          }, "Nombres guardados");
        }}
      >
        <textarea
          className={`${campo} font-mono text-sm min-h-48`}
          value={texto}
          onChange={(e) => setTexto(e.target.value)}
          placeholder={"onore=Tomi\nlks=Lucas"}
          aria-label="Lista de nombres"
          spellCheck={false}
        />
        <div className="mt-3 flex items-center gap-4">
          <button className="btn btn-chicle py-2" disabled={texto === guardado}>
            Guardar
          </button>
          <span className="text-sm text-lila">
            {lineas} {lineas === 1 ? "nombre" : "nombres"}
            {texto !== guardado && " · sin guardar"}
          </span>
        </div>
      </form>
    </section>
  );
}

// "2026-12-20T21:00:00.000Z" -> "2026-12-20T18:00" (hora local, para <input type="datetime-local">)
function aLocal(iso: string | null) {
  if (!iso) return "";
  const d = new Date(iso);
  const z = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())}T${z(d.getHours())}:${z(d.getMinutes())}`;
}

function CuentaRegresivaAdmin({ config, accion }: { config: Panel["config"]; accion: Accion }) {
  const [gala, setGala] = useState(aLocal(config.fechaGala));
  const [cierre, setCierre] = useState(aLocal(config.cierreVotacion));
  const guardar = (extra: object, ok: string) =>
    accion(
      () =>
        pedir("/api/admin", {
          method: "PATCH",
          body: JSON.stringify({
            fechaGala: gala ? new Date(gala).toISOString() : null,
            cierreVotacion: cierre ? new Date(cierre).toISOString() : null,
            ...extra,
          }),
        }),
      ok
    );
  const cambio =
    gala !== aLocal(config.fechaGala) || cierre !== aLocal(config.cierreVotacion);

  return (
    <section className="rounded-2xl bg-terciopelo p-5 sm:p-6 grid gap-5 lg:grid-cols-[18rem_1fr] items-start">
      <Interruptor
        titulo="Cuenta regresiva"
        encendido={config.cuentaRegresiva}
        textoOn="Se ve en el inicio"
        textoOff="Apagada: no se muestra"
        onCambiar={(v) => {
          if (v && !gala) {
            alert("Primero poné la fecha de la gala.");
            return;
          }
          guardar({ cuentaRegresiva: v }, v ? "Cuenta regresiva prendida" : "Cuenta regresiva apagada");
        }}
      />
      <form
        className="grid sm:grid-cols-2 gap-3 items-end"
        onSubmit={(e) => {
          e.preventDefault();
          guardar({}, "Fechas guardadas");
        }}
      >
        <label className="text-sm text-lila grid gap-1">
          Fecha y hora de la gala
          <input type="datetime-local" className={campo} value={gala} onChange={(e) => setGala(e.target.value)} />
        </label>
        <label className="text-sm text-lila grid gap-1">
          Se puede votar hasta (opcional)
          <input type="datetime-local" className={campo} value={cierre} onChange={(e) => setCierre(e.target.value)} />
        </label>
        <button className="btn btn-fantasma py-2" disabled={!cambio}>
          Guardar
        </button>
        <p className="sm:col-span-2 text-xs text-lila">
          En el inicio aparece &quot;Faltan X días para la gala&quot; y hasta cuándo se puede votar. El cierre es solo un
          aviso: la votación se cierra con el interruptor de arriba. Con el aviso diario prendido (sección del bot), el bot
          avisa en Discord cuántos días faltan.
        </p>
      </form>
    </section>
  );
}

function SeccionArchivo({ accion }: { accion: Accion }) {
  const anioActual = new Date().getMonth() < 2 ? new Date().getFullYear() - 1 : new Date().getFullYear();
  const [anio, setAnio] = useState(anioActual - 1);
  const [texto, setTexto] = useState<string | null>(null);
  const [guardado, setGuardado] = useState("");

  useEffect(() => {
    pedir<{ texto: string }>(`/api/admin/archivo?anio=${anio}`)
      .then((r) => {
        setTexto(r.texto);
        setGuardado(r.texto);
      })
      .catch(() => setTexto(""));
  }, [anio]);

  if (texto === null) return null;
  const anios = Array.from({ length: Math.max(1, anioActual - 2025) }, (_, k) => anioActual - 1 - k);

  return (
    <section>
      <h2 className="text-2xl font-extrabold">Galas anteriores</h2>
      <p className="text-lila mt-1 max-w-2xl">
        Los ganadores de otros años, para el Salón de la Fama y sus diplomas. Una línea por premio:{" "}
        <code className="text-chicle">Categoría: Ganador</code>. Con empate, los nombres separados por coma; con frase,{" "}
        <code className="text-chicle">Puto de Oro: Feli - la frase</code>.
      </p>
      <form
        className="mt-4 max-w-xl"
        onSubmit={(e) => {
          e.preventDefault();
          accion(async () => {
            await pedir("/api/admin/archivo", { method: "PUT", body: JSON.stringify({ anio, texto }) });
            setGuardado(texto);
          }, `Gala ${anio} guardada`);
        }}
      >
        {anios.length > 1 && (
          <select className={`${campo} mb-3 w-40`} value={anio} onChange={(e) => setAnio(Number(e.target.value))} aria-label="Año">
            {anios.map((a) => (
              <option key={a} value={a}>
                {a}
              </option>
            ))}
          </select>
        )}
        <textarea
          className={`${campo} font-mono text-sm min-h-56`}
          value={texto}
          onChange={(e) => setTexto(e.target.value)}
          placeholder={"Puto de Oro: Felipe\nLlorón de Oro: Nico"}
          aria-label={`Ganadores de la gala ${anio}`}
          spellCheck={false}
        />
        <div className="mt-3 flex items-center gap-4">
          <button className="btn btn-chicle py-2" disabled={texto === guardado}>
            Guardar {anio}
          </button>
          <a href="/salon" className="text-sm underline text-lila hover:text-crema">
            Ver en el Salón de la Fama
          </a>
        </div>
      </form>
    </section>
  );
}

type Tarea = { ok: boolean; texto: string; detalle?: string; pestana?: Pestana; href?: string; info?: boolean };

const MESES_NOMBRE = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];

/** Lo que conviene tener listo antes de la gala. Las "info" no cuentan como pendientes. */
function tareasPendientes(p: Panel): Tarea[] {
  const t: Tarea[] = [];
  const cats = p.resultados.categorias;

  // Solo las que siguen con más de un ganador (las que se desempatan solas por fecha no cuentan)
  const empates = cats.filter((c) => c.resultados.filter((r) => r.ganador).length > 1);
  t.push({
    ok: empates.length === 0,
    texto: empates.length ? `Empates sin elegir ganador: ${empates.map((c) => c.titulo).join(", ")}` : "No hay empates sin resolver",
    detalle: empates.length ? "Si no elegís, en la gala ganan todos los empatados." : undefined,
    pestana: "categorias",
  });

  const jurado = p.categorias.filter((c) => c.tipo === "jurado" && !c.nominados.some((n) => n.ganadorJurado));
  t.push({
    ok: jurado.length === 0,
    texto: jurado.length ? `Falta elegir ganador del jurado: ${jurado.map((c) => c.titulo).join(", ")}` : "Las categorías del jurado tienen ganador",
    pestana: "categorias",
  });

  const sinNominados = p.categorias.filter((c) => c.tipo !== "automatica" && c.nominados.length === 0);
  if (sinNominados.length)
    t.push({ ok: false, texto: `Categorías sin nominados: ${sinNominados.map((c) => c.titulo).join(", ")}`, pestana: "categorias" });

  // Ganadoras de cada mes del año de la gala, hasta el último mes que ya se votó
  const anio = p.resultados.anio;
  const hoy = new Date();
  const ultimoMes = hoy.getFullYear() > anio ? 12 : hoy.getMonth(); // el mes actual todavía se está anotando
  const mensual = p.categorias.find((c) => c.id === "puto-de-oro");
  const conGanadora = new Set((mensual?.nominados ?? []).map((n) => n.mes));
  const faltan = Array.from({ length: ultimoMes }, (_, k) => k + 1).filter((m) => !conGanadora.has(`${anio}-${String(m).padStart(2, "0")}`));
  t.push({
    ok: faltan.length === 0,
    texto: faltan.length
      ? `Falta la ganadora de ${faltan.map((m) => MESES_NOMBRE[m - 1]).join(", ")}`
      : `Están las ganadoras de todos los meses (hasta ${MESES_NOMBRE[Math.max(ultimoMes, 1) - 1]})`,
    detalle: faltan.length ? "Si la encuesta todavía no cerró, el bot la carga sola. Si no, cargala a mano en Putoms." : undefined,
    href: "/putoms",
  });

  t.push({
    ok: Boolean(p.config.fechaGala),
    texto: p.config.fechaGala
      ? `Gala: ${new Date(p.config.fechaGala).toLocaleString("es-AR", { weekday: "long", day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" })}`
      : "Falta poner la fecha de la gala",
    pestana: "bot",
  });

  t.push({
    ok: p.resultados.votantes > 0,
    info: p.resultados.votantes > 0,
    texto: p.resultados.votantes === 1 ? "Votó 1 persona" : `Votaron ${p.resultados.votantes} personas`,
    detalle: p.votantes.length ? p.votantes.map((v) => v.nombre).join(", ") : undefined,
  });

  const sinDatos = cats.filter((c) => c.tipo === "automatica" && c.resultados.length === 0);
  if (sinDatos.length)
    t.push({
      ok: true,
      info: true,
      texto: `Sin datos (no aparecen en la gala): ${sinDatos.map((c) => c.titulo).join(", ")}`,
    });

  t.push({
    ok: true,
    info: true,
    texto: p.config.votacionAbierta ? "La votación está abierta: cerrala antes de la gala" : "La votación está cerrada",
  });
  t.push({
    ok: true,
    info: true,
    texto: p.config.resultadosPublicos ? "Resultados publicados" : "Resultados ocultos: prendelos cuando empiece la gala",
  });
  t.push({ ok: true, info: true, texto: "Bajá una copia de seguridad antes de la gala", pestana: "archivo" });
  t.push({ ok: true, info: true, texto: "Después de la gala: entregá los roles de Discord a los ganadores", pestana: "bot" });
  return t;
}

function Checklist({ p, irA }: { p: Panel; irA: (id: Pestana) => void }) {
  const tareas = tareasPendientes(p);
  const pendientes = tareas.filter((t) => !t.ok).length;
  return (
    <section className="rounded-2xl bg-terciopelo p-5 sm:p-6">
      <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1">
        <h2 className="text-2xl font-extrabold">Antes de la gala</h2>
        <span className={pendientes ? "text-oro font-semibold" : "text-[var(--franja-3)] font-semibold"}>
          {pendientes ? `${pendientes} ${pendientes === 1 ? "cosa pendiente" : "cosas pendientes"}` : "Todo listo"}
        </span>
      </div>
      <ul className="mt-4 space-y-3">
        {tareas.map((t, i) => (
          <li key={i} className="flex gap-3 items-start">
            <span
              aria-hidden
              className={`mt-0.5 w-6 h-6 shrink-0 rounded-full grid place-items-center text-xs font-black ${
                t.info ? "bg-lila/20 text-lila" : t.ok ? "bg-[var(--franja-3)] text-noche" : "bg-oro text-noche"
              }`}
            >
              {t.info ? "i" : t.ok ? "✓" : "!"}
            </span>
            <div className="min-w-0">
              <p className={t.ok ? "text-crema/85" : "text-crema font-semibold"}>
                {t.texto}
                {t.pestana && (
                  <button className="ml-2 text-sm underline text-lila hover:text-crema" onClick={() => irA(t.pestana as Pestana)}>
                    ir
                  </button>
                )}
                {t.href && (
                  <Link className="ml-2 text-sm underline text-lila hover:text-crema" href={t.href}>
                    ir
                  </Link>
                )}
              </p>
              {t.detalle && <p className="text-sm text-lila mt-0.5">{t.detalle}</p>}
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}

function CopiaDeSeguridad() {
  return (
    <section className="rounded-2xl bg-terciopelo p-6">
      <h2 className="text-xl font-extrabold">Copia de seguridad</h2>
      <p className="text-lila mt-1 max-w-2xl">
        Baja un archivo con todo lo de la página: categorías, nominados, votos, estadísticas, correcciones y nombres.
        Conviene bajarla antes de la gala y antes de borrar votos.
      </p>
      <a href="/api/admin/backup" download className="btn btn-chicle mt-4 inline-flex">
        Bajar copia
      </a>
    </section>
  );
}
