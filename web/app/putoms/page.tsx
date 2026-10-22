"use client";
import { useSession } from "next-auth/react";
import { useEffect, useState } from "react";
import { Cargando, Marco } from "@/components/Marco";
import { Entrada } from "@/components/Entrada";
import { Aviso } from "@/components/Aviso";
import { COLORES_ORGULLO, FRANJA_CLARA, pedir } from "@/lib/cliente";

type Ganador = { id: number; nombre: string; descripcion: string; mes: string | null; discordUrl: string | null };
type Datos = { anio: number; anios: number[]; ganadores: Ganador[] };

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
  const [anio, setAnio] = useState(new Date().getFullYear());
  const [d, setD] = useState<Datos | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    pedir<Datos>(`/api/putoms?anio=${anio}`)
      .then((x) => {
        setD(x);
        setError(null);
      })
      .catch((e) => setError(e.message));
  }, [anio]);

  if (error) return <Aviso titulo="No se pudieron cargar los Putoms" texto={error} />;
  if (!d) return <Cargando />;

  const hoy = new Date();
  const mesesConGanador = new Set(d.ganadores.map((g) => g.mes));

  return (
    <section className="pt-6">
      <header className="flex flex-wrap items-end gap-x-8 gap-y-4">
        <div className="mr-auto">
          <h1 className="disco holo text-[clamp(4rem,12vw,8rem)]">Putoms</h1>
          <p className="mt-3 text-xl text-crema/85 max-w-xl">
            Una frase por mes. Todas van por el Puto de Oro.
          </p>
        </div>
        <div className="flex items-center gap-4">
          <p className="text-lila">
            <span className="text-4xl font-extrabold text-crema tabular-nums">{mesesConGanador.size}</span> de 12
          </p>
          {d.anios.length > 1 && (
            <select
              value={anio}
              onChange={(e) => setAnio(Number(e.target.value))}
              aria-label="Año"
              className="bg-terciopelo border border-lila/30 rounded-lg px-3 py-2 text-crema"
            >
              {d.anios.map((a) => (
                <option key={a} value={a}>
                  {a}
                </option>
              ))}
            </select>
          )}
        </div>
      </header>

      <ol className="mt-12 grid sm:grid-cols-2 lg:grid-cols-3 gap-5 items-start">
        {MESES.map((nombreMes, i) => {
          const clave = `${d.anio}-${String(i + 1).padStart(2, "0")}`;
          const ganadores = d.ganadores.filter((g) => g.mes === clave);
          const esActual = d.anio === hoy.getFullYear() && i === hoy.getMonth();
          const esFuturo = d.anio > hoy.getFullYear() || (d.anio === hoy.getFullYear() && i > hoy.getMonth());
          const siguiente = MESES[(i + 1) % 12].toLowerCase();
          const color = COLORES_ORGULLO[i % 6];
          const claro = FRANJA_CLARA[i % 6];

          if (ganadores.length) {
            return (
              <li
                key={clave}
                className="aparecer relative rounded-[26px] bg-terciopelo overflow-hidden flex flex-col"
                style={{ animationDelay: `${i * 0.05}s` }}
              >
                <span className="h-2" style={{ background: color }} aria-hidden />
                <div className="p-6 pt-5 flex flex-col gap-5 flex-1">
                  <h2 className="disco text-3xl" style={{ color: claro }}>
                    {nombreMes}
                  </h2>
                  {ganadores.map((g) => (
                    <figure key={g.id} className="flex flex-col gap-3">
                      <blockquote className="relative pl-9 text-2xl leading-snug font-medium">
                        <span
                          className="disco absolute left-0 -top-1 text-5xl leading-none opacity-40 select-none"
                          style={{ color: claro }}
                          aria-hidden
                        >
                          “
                        </span>
                        {g.descripcion}
                      </blockquote>
                      <figcaption className="flex items-center gap-3 pl-9">
                        <span className="font-extrabold text-lg" style={{ color: claro }}>
                          {g.nombre}
                        </span>
                        {g.discordUrl && (
                          <a
                            href={g.discordUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="ml-auto text-sm text-lila underline decoration-dotted hover:text-crema"
                          >
                            ver en Discord
                          </a>
                        )}
                      </figcaption>
                    </figure>
                  ))}
                  {ganadores.length > 1 && <p className="text-sm text-lila">Empate: pasaron las {ganadores.length}.</p>}
                </div>
              </li>
            );
          }

          if (esActual) {
            return (
              <li
                key={clave}
                className="aparecer rounded-[26px] border-2 border-dashed border-chicle/60 p-6 flex flex-col justify-between gap-6 sm:min-h-48"
                style={{ animationDelay: `${i * 0.05}s` }}
              >
                <h2 className="disco text-3xl text-crema">{nombreMes}</h2>
                <p className="text-lg text-crema/85 flex items-center gap-3">
                  <span className="w-2.5 h-2.5 rounded-full bg-chicle animate-pulse" aria-hidden />
                  Se está anotando. Se vota el 1 de {siguiente}.
                </p>
              </li>
            );
          }

          return (
            <li
              key={clave}
              className="aparecer rounded-[22px] border-2 border-dashed border-lila/15 px-6 py-4 sm:p-6 flex sm:flex-col items-baseline sm:items-start justify-between gap-3 sm:min-h-48"
              style={{ animationDelay: `${i * 0.05}s` }}
            >
              <h2 className="disco text-2xl sm:text-3xl text-lila/40">{nombreMes}</h2>
              <p className="text-sm sm:text-base text-lila/60">{esFuturo ? "Todavía no pasó." : "Sin ganadora."}</p>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
