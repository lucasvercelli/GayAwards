"use client";
import Link from "next/link";
import { useSession } from "next-auth/react";
import { useEffect, useState } from "react";
import { Cargando, Marco } from "@/components/Marco";
import { Entrada } from "@/components/Entrada";
import { Aviso } from "@/components/Aviso";
import { COLORES_ORGULLO, FRANJA_CLARA, nombreMes, pedir } from "@/lib/cliente";
import type { Nominado } from "@/lib/datos";
import { fraseEnUnaLinea } from "@/lib/frase";

type Fila = { usuario: string; cantidad: number };
type Datos = {
  premio?: string;
  anio: number;
  anios: number[];
  actualizado: string | null;
  mensajes: Fila[];
  menciones: Fila[];
  imagenes: Fila[];
  ganadores: Nominado[];
};

export default function Datos() {
  const { data, status } = useSession();
  if (status === "loading") return <Cargando />;
  if (status === "unauthenticated") return <Entrada />;
  if (!data?.user?.esAdmin) {
    return (
      <Marco>
        <Aviso
          titulo="Esto es solo para admins"
          texto="Los datos del año los ven solo los admins de la página."
          accion={<Link href="/putoms" className="btn btn-fantasma">Ver los Putoms</Link>}
        />
      </Marco>
    );
  }
  return (
    <Marco>
      <Tablero />
    </Marco>
  );
}

function Tablero() {
  const [anio, setAnio] = useState(new Date().getFullYear());
  const [d, setD] = useState<Datos | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    pedir<Datos>(`/api/admin/estadisticas?anio=${anio}`)
      .then((x) => {
        setD(x);
        setError(null);
      })
      .catch((e) => setError(e.message));
  }, [anio]);

  if (error) return <Aviso titulo="No se pudieron cargar los datos" texto={error} />;
  if (!d) return <Cargando />;

  const vacio = !d.mensajes.length && !d.menciones.length && !d.imagenes.length && !d.ganadores.length;
  const top = d.menciones[0];

  return (
    <section className="pt-6">
      <div className="flex flex-wrap items-end gap-4">
        <h1 className="disco text-5xl sm:text-6xl holo mr-auto">Datos del año</h1>
        {d.anios.length > 1 && (
          <label className="text-sm text-lila flex items-center gap-2">
            Año
            <select
              value={anio}
              onChange={(e) => setAnio(Number(e.target.value))}
              className="bg-terciopelo border border-lila/30 rounded-lg px-3 py-2 text-crema"
            >
              {d.anios.map((a) => (
                <option key={a} value={a}>
                  {a}
                </option>
              ))}
            </select>
          </label>
        )}
      </div>
      <p className="mt-3 inline-block text-sm bg-oro/15 border border-oro/40 text-oro rounded-full px-3 py-1">
        Solo lo ven los admins. Para todos los demás, esta página no existe.
      </p>
      {d.actualizado && (
        <p className="mt-2 text-sm text-lila">
          Actualizado el {new Date(d.actualizado).toLocaleString("es-AR", { dateStyle: "long", timeStyle: "short" })}
        </p>
      )}

      {vacio ? (
        <p className="mt-10 text-xl text-crema/80 max-w-xl">
          Todavía no hay datos de {d.anio}. El bot los sube solo todos los días, o un admin puede usar{" "}
          <code className="text-chicle">/estadisticas</code> en Discord.
        </p>
      ) : (
        <>
          {top && (
            <div className="mt-12 relative overflow-hidden rounded-[28px] bg-terciopelo px-6 sm:px-10 py-10">
              <div className="franjas absolute right-0 top-0 bottom-0 w-3" aria-hidden>
                <span /><span /><span /><span /><span /><span />
              </div>
              <p className="text-lila text-lg">El más anotado de {d.anio}</p>
              <p className="disco holo text-[clamp(3rem,11vw,7rem)] mt-2 break-words">{top.usuario}</p>
              <p className="mt-3 text-xl">
                Lo anotaron <strong className="text-oro">{top.cantidad}</strong> veces. Se lo ganó.
              </p>
            </div>
          )}

          <div className="mt-14 grid lg:grid-cols-2 gap-x-12 gap-y-14">
            <Ranking
              titulo="Los más anotados"
              explicacion="Cuántas veces mencionaron a cada uno en una frase."
              filas={d.menciones}
              unidad={["vez", "veces"]}
              colorBase={0}
            />
            <Ranking
              titulo="Los que más escriben"
              explicacion="Mensajes que mandó cada uno al canal (frases, charla y capturas)."
              filas={d.mensajes}
              unidad={["mensaje", "mensajes"]}
              colorBase={3}
            />
            <Ranking
              titulo="Fotógrafos"
              explicacion="Imágenes y capturas que subió cada uno."
              filas={d.imagenes}
              unidad={["imagen", "imágenes"]}
              colorBase={4}
            />
            <Meses ganadores={d.ganadores} premio={d.premio} />
          </div>
        </>
      )}
    </section>
  );
}

function Ranking({
  titulo,
  explicacion,
  filas,
  unidad,
  colorBase,
  aviso,
}: {
  titulo: string;
  explicacion: string;
  filas: Fila[];
  unidad: [string, string];
  colorBase: number;
  aviso?: React.ReactNode;
}) {
  const [todos, setTodos] = useState(false);
  if (!filas.length) return null;
  const max = filas[0].cantidad;
  const visibles = todos ? filas : filas.slice(0, 8);
  return (
    <div>
      <h2 className="text-2xl font-extrabold" style={{ color: FRANJA_CLARA[colorBase % 6] }}>
        {titulo}
      </h2>
      <p className="text-lila mt-1">{explicacion}</p>
      {aviso}
      <ol className="mt-6 space-y-3">
        {visibles.map((f, i) => (
          <li key={f.usuario} className="grid grid-cols-[1.75rem_1fr] items-center gap-x-3">
            <span className="text-lila text-sm text-right tabular-nums">{i + 1}</span>
            <div>
              <div className="flex justify-between text-sm mb-1 gap-3">
                <span className="font-semibold truncate">{f.usuario}</span>
                <span className="text-lila tabular-nums shrink-0">
                  {f.cantidad} {f.cantidad === 1 ? unidad[0] : unidad[1]}
                </span>
              </div>
              <div className="h-2.5 rounded-full bg-terciopelo overflow-hidden">
                <div
                  className="h-full rounded-full barra-crecer"
                  style={{
                    width: `${Math.max((f.cantidad / max) * 100, 2)}%`,
                    background: COLORES_ORGULLO[(colorBase + (i === 0 ? 0 : 1)) % 6],
                    animationDelay: `${i * 0.05}s`,
                  }}
                />
              </div>
            </div>
          </li>
        ))}
      </ol>
      {filas.length > 8 && (
        <button className="mt-4 text-sm underline text-lila hover:text-crema" onClick={() => setTodos(!todos)}>
          {todos ? "Ver menos" : `Ver los ${filas.length}`}
        </button>
      )}
    </div>
  );
}

function Meses({ ganadores, premio }: { ganadores: Nominado[]; premio?: string }) {
  if (!ganadores.length) return null;
  return (
    <div>
      <h2 className="text-2xl font-extrabold" style={{ color: FRANJA_CLARA[1] }}>
        Ganadoras de cada mes
      </h2>
      <p className="text-lila mt-1">Las que ganaron la encuesta de Discord. Todas compiten por {premio ?? "el premio del año"}.</p>
      <ol className="mt-6 relative border-l-2 border-lila/20 ml-2 space-y-6">
        {ganadores.map((g, i) => (
          <li key={g.id} className="pl-6 relative">
            <span
              className="absolute -left-[9px] top-1.5 w-4 h-4 rounded-full ring-4 ring-noche"
              style={{ background: COLORES_ORGULLO[i % 6] }}
              aria-hidden
            />
            <p className="text-sm text-lila capitalize">{nombreMes(g.mes)}</p>
            <p className="text-lg leading-snug mt-1">
              <span className="font-bold" style={{ color: FRANJA_CLARA[i % 6] }}>
                {g.nombre}:
              </span>{" "}
              {fraseEnUnaLinea(g.descripcion)}
            </p>
            {g.votosEncuesta ? <p className="text-sm text-lila mt-1">{g.votosEncuesta} votos</p> : null}
          </li>
        ))}
      </ol>
    </div>
  );
}

