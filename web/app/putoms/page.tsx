"use client";
import { useSession } from "next-auth/react";
import { useEffect, useState } from "react";
import { Cargando, Marco } from "@/components/Marco";
import { Entrada } from "@/components/Entrada";
import { Aviso } from "@/components/Aviso";
import { Frase } from "@/components/Frase";
import { partesFrase } from "@/lib/frase";
import { COLORES_ORGULLO, FRANJA_CLARA, pedir } from "@/lib/cliente";

type Ganador = { id: number; nombre: string; descripcion: string; mes: string | null; discordUrl: string | null };
type Datos = { anio: number; anios: number[]; ganadores: Ganador[]; premio?: string };

const MESES = ["Enero", "Febrero", "Marzo", "Abril", "Mayo", "Junio", "Julio", "Agosto", "Septiembre", "Octubre", "Noviembre", "Diciembre"];

export default function Putoms() {
  const { status } = useSession();
  if (status === "loading") return <Cargando />;
  if (status === "unauthenticated") return <Entrada />;
  return (
    <Marco ancho="max-w-6xl">
      <Calendario />
    </Marco>
  );
}

function Calendario() {
  const { data: sesion } = useSession();
  const esAdmin = Boolean(sesion?.user?.esAdmin);
  // Los botones de editar no ensucian las tarjetas: aparecen solo con "Editar" prendido
  const [editando, setEditando] = useState(false);
  const editar = esAdmin && editando;
  const [anio, setAnio] = useState(new Date().getFullYear());
  const [d, setD] = useState<Datos | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [version, setVersion] = useState(0);
  const recargar = () => setVersion((v) => v + 1);

  useEffect(() => {
    pedir<Datos>(`/api/putoms?anio=${anio}`)
      .then((x) => {
        setD(x);
        setError(null);
      })
      .catch((e) => setError(e.message));
  }, [anio, version]);

  if (error) return <Aviso titulo="No se pudieron cargar los Putoms" texto={error} />;
  if (!d) return <Cargando />;

  const hoy = new Date();
  const mesesConGanador = new Set(d.ganadores.map((g) => g.mes));
  // Los admins pueden ir a cualquier año desde 2025, aunque todavía no tenga nada cargado
  const anios = esAdmin
    ? Array.from(new Set([...d.anios, ...Array.from({ length: hoy.getFullYear() - 2024 }, (_, k) => 2025 + k), d.anio])).sort((a, b) => b - a)
    : d.anios;

  return (
    <section className="pt-6">
      <header className="flex flex-wrap items-end gap-x-8 gap-y-4">
        <div className="mr-auto">
          <h1 className="disco holo text-[clamp(4rem,12vw,8rem)]">Putoms</h1>
          <p className="mt-3 text-xl text-crema/85 max-w-xl">
            Una frase por mes. Todas van por {d?.premio ?? "el premio del año"}.
          </p>
        </div>
        <div className="flex items-center gap-4">
          {esAdmin && (
            <button
              onClick={() => setEditando((v) => !v)}
              aria-pressed={editando}
              className={`rounded-full px-4 py-2 text-sm font-semibold border ${editando ? "bg-oro text-noche border-oro" : "border-lila/30 text-lila hover:text-crema"}`}
            >
              {editando ? "Listo" : "Editar"}
            </button>
          )}
          <p className="text-lila">
            <span className="text-4xl font-extrabold text-crema tabular-nums">{mesesConGanador.size}</span> de 12
          </p>
          {anios.length > 1 && (
            <select
              value={anio}
              onChange={(e) => setAnio(Number(e.target.value))}
              aria-label="Año"
              className="bg-terciopelo border border-lila/30 rounded-lg px-3 py-2 text-crema"
            >
              {anios.map((a) => (
                <option key={a} value={a}>
                  {a}
                </option>
              ))}
            </select>
          )}
        </div>
      </header>

      <ol className="mt-12 grid sm:grid-cols-2 lg:grid-cols-3 gap-5 sm:auto-rows-fr">
        {MESES.map((nombreMes, i) => {
          const clave = `${d.anio}-${String(i + 1).padStart(2, "0")}`;
          const ganadores = d.ganadores.filter((g) => g.mes === clave);
          const esActual = d.anio === hoy.getFullYear() && i === hoy.getMonth();
          const esFuturo = d.anio > hoy.getFullYear() || (d.anio === hoy.getFullYear() && i > hoy.getMonth());
          const siguiente = MESES[(i + 1) % 12].toLowerCase();
          const color = COLORES_ORGULLO[i % 6];
          const claro = FRANJA_CLARA[i % 6];
          const numero = String(i + 1).padStart(2, "0");

          if (ganadores.length) {
            const varias = ganadores.length > 1;
            return (
              <li
                key={clave}
                className="aparecer group relative rounded-[26px] bg-terciopelo overflow-hidden flex flex-col transition-transform duration-300 hover:-translate-y-1"
                style={{ animationDelay: `${i * 0.05}s`, boxShadow: `inset 0 0 0 1px ${claro}22` }}
              >
                {/* Brillo del color del mes */}
                <span
                  className="pointer-events-none absolute -top-24 -right-16 w-64 h-64 rounded-full blur-3xl opacity-25 transition-opacity duration-300 group-hover:opacity-45"
                  style={{ background: color }}
                  aria-hidden
                />
                <span className="h-1.5 shrink-0" style={{ background: color }} aria-hidden />
                <div className="relative p-6 pt-5 flex flex-col flex-1">
                  <header className="flex items-start justify-between gap-4">
                    <h2 className="disco text-3xl" style={{ color: claro }}>
                      {nombreMes}
                    </h2>
                    <span className="disco text-5xl leading-none tabular-nums select-none" style={{ color: `${claro}26` }} aria-hidden>
                      {numero}
                    </span>
                  </header>

                  <div className={`flex-1 flex flex-col justify-center py-5 ${varias ? "gap-5" : ""}`}>
                    {ganadores.map((g) => (
                      <figure key={g.id} className="flex flex-col gap-3">
                        <blockquote className={`font-semibold leading-snug text-balance ${tamano(g.descripcion, varias)}`}>
                          <TextoMes texto={g.descripcion} claro={claro} />
                        </blockquote>
                        {varias && <Firma g={g} claro={claro} />}
                        {editar && <EditarGanadora g={g} onListo={recargar} />}
                      </figure>
                    ))}
                    {editar && <AgregarGanadora mes={clave} otra onListo={recargar} />}
                  </div>

                  {varias ? (
                    <p className="text-sm text-lila border-t border-white/10 pt-4">Empate: pasaron las {ganadores.length}.</p>
                  ) : (
                    <div className="border-t border-white/10 pt-4">
                      <Firma g={ganadores[0]} claro={claro} />
                    </div>
                  )}
                </div>
              </li>
            );
          }

          if (esActual) {
            return (
              <li
                key={clave}
                className="aparecer relative rounded-[26px] border-2 border-dashed border-chicle/60 p-6 flex flex-col justify-between gap-6 min-h-48"
                style={{ animationDelay: `${i * 0.05}s` }}
              >
                <header className="flex items-start justify-between gap-4">
                  <h2 className="disco text-3xl text-crema">{nombreMes}</h2>
                  <span className="disco text-5xl leading-none text-crema/15 select-none" aria-hidden>
                    {numero}
                  </span>
                </header>
                <p className="text-lg text-crema/85 flex items-center gap-3">
                  <span className="w-2.5 h-2.5 rounded-full bg-chicle animate-pulse shrink-0" aria-hidden />
                  Se está anotando. Se vota el 1 de {siguiente}.
                </p>
                {editar && <AgregarGanadora mes={clave} onListo={recargar} />}
              </li>
            );
          }

          return (
            <li
              key={clave}
              className="aparecer rounded-[26px] border-2 border-dashed border-lila/15 px-6 py-4 sm:p-6 flex sm:flex-col items-baseline sm:items-stretch justify-between gap-3 sm:min-h-48"
              style={{ animationDelay: `${i * 0.05}s` }}
            >
              <header className="flex items-start justify-between gap-4">
                <h2 className="disco text-2xl sm:text-3xl text-lila/40">{nombreMes}</h2>
                <span className="hidden sm:block disco text-5xl leading-none text-lila/10 select-none" aria-hidden>
                  {numero}
                </span>
              </header>
              <p className="text-sm sm:text-base text-lila/60">{esFuturo ? "Todavía no pasó." : "Sin ganadora."}</p>
              {editar && !esFuturo && <AgregarGanadora mes={clave} onListo={recargar} />}
            </li>
          );
        })}
      </ol>
    </section>
  );
}

// La letra se achica con el largo de la frase, así las tarjetas quedan parejas
function tamano(texto: string, varias: boolean) {
  const n = texto.length + (varias ? 30 : 0);
  if (n <= 28) return "text-[1.75rem]";
  if (n <= 60) return "text-2xl";
  if (n <= 110) return "text-xl";
  return "text-lg";
}

function Firma({ g, claro }: { g: Ganador; claro: string }) {
  return (
    <div className="flex items-center gap-3">
      <span className="inline-flex items-center gap-2 font-extrabold text-lg" style={{ color: claro }}>
        <span aria-hidden>👑</span>
        {g.nombre}
      </span>
      {g.discordUrl && (
        <a
          href={g.discordUrl}
          target="_blank"
          rel="noreferrer"
          className="ml-auto text-sm text-lila hover:text-crema inline-flex items-center gap-1.5 rounded-full border border-lila/25 hover:border-crema/60 px-3 py-1 transition-colors"
        >
          Ver en Discord <span aria-hidden>↗</span>
        </a>
      )}
    </div>
  );
}

// Frase común con comillas de color; los diálogos, una línea por persona
function TextoMes({ texto, claro }: { texto: string; claro: string }) {
  const p = partesFrase(texto);
  const l = p.lineas[0];
  if (p.lineas.length > 1 || p.contexto || l.quien) return <Frase texto={texto} colorNombre={claro} />;
  return (
    <>
      <span className="disco mr-0.5 select-none" style={{ color: claro }} aria-hidden>
        “
      </span>
      {l.dice}
      <span className="disco select-none" style={{ color: claro }} aria-hidden>
        ”
      </span>
      {l.comentario && <span className="block mt-2 text-base font-normal italic text-crema/70">{l.comentario}</span>}
    </>
  );
}

const campoChico = "w-full bg-noche border border-lila/30 rounded-lg px-3 py-2 text-base font-normal placeholder:text-lila/60";

/** Solo admins: corregir o sacar una ganadora (por ejemplo, de las encuestas viejas importadas) */
function EditarGanadora({ g, onListo }: { g: Ganador; onListo: () => void }) {
  const [abierto, setAbierto] = useState(false);
  const [f, setF] = useState({ nombre: g.nombre, descripcion: g.descripcion });
  const [ocupado, setOcupado] = useState(false);
  const hacer = async (fn: () => Promise<unknown>) => {
    setOcupado(true);
    try {
      await fn();
      setAbierto(false);
      onListo();
    } catch (e) {
      alert((e as Error).message);
    } finally {
      setOcupado(false);
    }
  };
  if (!abierto) {
    return (
      <div className="flex gap-4 text-xs text-lila">
        <button className="hover:text-crema underline decoration-dotted" onClick={() => setAbierto(true)}>
          Editar
        </button>
        <button
          className="hover:text-rojo underline decoration-dotted"
          onClick={() =>
            confirm(`¿Sacar a ${g.nombre} de los Putoms?`) &&
            hacer(() => pedir(`/api/admin/nominados/${g.id}`, { method: "DELETE" }))
          }
        >
          Sacar
        </button>
      </div>
    );
  }
  return (
    <form
      className="grid gap-2"
      onSubmit={(e) => {
        e.preventDefault();
        void hacer(() => pedir(`/api/admin/nominados/${g.id}`, { method: "PATCH", body: JSON.stringify(f) }));
      }}
    >
      <input className={campoChico} value={f.nombre} onChange={(e) => setF({ ...f, nombre: e.target.value })} aria-label="Quién la dijo" />
      <textarea className={`${campoChico} min-h-20`} value={f.descripcion} onChange={(e) => setF({ ...f, descripcion: e.target.value })} aria-label="Frase" />
      <div className="flex gap-2">
        <button className="btn btn-chicle py-1.5 px-4 text-sm" disabled={ocupado}>
          Guardar
        </button>
        <button type="button" className="btn btn-fantasma py-1.5 px-4 text-sm" onClick={() => setAbierto(false)}>
          Cancelar
        </button>
      </div>
    </form>
  );
}

/** Solo admins: cargar a mano la ganadora de un mes (o una más, si hubo empate) */
function AgregarGanadora({ mes, otra = false, onListo }: { mes: string; otra?: boolean; onListo: () => void }) {
  const [abierto, setAbierto] = useState(false);
  const [f, setF] = useState({ nombre: "", descripcion: "" });
  const [ocupado, setOcupado] = useState(false);
  if (!abierto) {
    return (
      <button className="self-start text-xs text-lila hover:text-crema underline decoration-dotted" onClick={() => setAbierto(true)}>
        {otra ? "+ Agregar otra (empate)" : "+ Cargar a mano"}
      </button>
    );
  }
  return (
    <form
      className="grid gap-2 w-full"
      onSubmit={async (e) => {
        e.preventDefault();
        setOcupado(true);
        try {
          await pedir("/api/admin/nominados", {
            method: "POST",
            body: JSON.stringify({ mensual: true, mes, nombre: f.nombre, descripcion: f.descripcion }),
          });
          setAbierto(false);
          setF({ nombre: "", descripcion: "" });
          onListo();
        } catch (er) {
          alert((er as Error).message);
        } finally {
          setOcupado(false);
        }
      }}
    >
      <input className={campoChico} placeholder="Quién la dijo" value={f.nombre} onChange={(e) => setF({ ...f, nombre: e.target.value })} />
      <textarea className={`${campoChico} min-h-20`} placeholder="La frase" value={f.descripcion} onChange={(e) => setF({ ...f, descripcion: e.target.value })} />
      <div className="flex gap-2">
        <button className="btn btn-chicle py-1.5 px-4 text-sm" disabled={ocupado || !f.nombre.trim() || !f.descripcion.trim()}>
          Guardar
        </button>
        <button type="button" className="btn btn-fantasma py-1.5 px-4 text-sm" onClick={() => setAbierto(false)}>
          Cancelar
        </button>
      </div>
    </form>
  );
}
