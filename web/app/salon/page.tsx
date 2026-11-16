"use client";
import { useSession } from "next-auth/react";
import { useEffect, useMemo, useState } from "react";
import dynamic from "next/dynamic";
import { Cargando, Marco } from "@/components/Marco";
import { Entrada } from "@/components/Entrada";
import { Aviso } from "@/components/Aviso";
import { Frase } from "@/components/Frase";
import { COLORES_ORGULLO, FRANJA_CLARA, pedir } from "@/lib/cliente";

// three.js solo en el navegador
const Trofeo3D = dynamic(() => import("@/components/Trofeo3D").then((m) => m.Trofeo3D), {
  ssr: false,
  loading: () => <div className="w-full h-full grid place-items-center text-8xl" aria-hidden>🏆</div>,
});

type Premio = { categoriaId: string; titulo: string; ganadores: { id: number; nombre: string; frase: string | null }[] };
type Datos = { anio: number; actual: number; anios: number[]; publicados: boolean; premios: Premio[] };
type Item = {
  clave: string;
  categoriaId: string;
  titulo: string;
  n: number;
  nombre: string;
  descripcion: string | null;
  color: number;
};

export default function Salon() {
  const { status } = useSession();
  if (status === "loading") return <Cargando />;
  if (status === "unauthenticated") return <Entrada />;
  return (
    <Marco ancho="max-w-6xl">
      <SalonDeLaFama />
    </Marco>
  );
}

function SalonDeLaFama() {
  const { data: sesion } = useSession();
  const [d, setD] = useState<Datos | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [elegido, setElegido] = useState(0);
  const [anio, setAnio] = useState<number | null>(null);

  useEffect(() => {
    pedir<Datos>(`/api/salon${anio ? `?anio=${anio}` : ""}`)
      .then((x) => {
        setD(x);
        setElegido(0);
      })
      .catch((e) => setError(e.message));
  }, [anio]);

  const entradas = useMemo<Item[]>(() => {
    const salida: Item[] = [];
    (d?.premios ?? []).forEach((c, i) => {
      c.ganadores.forEach((r, n) =>
        salida.push({
          clave: `${d?.anio}-${c.categoriaId}-${n}`,
          categoriaId: c.categoriaId,
          titulo: c.titulo,
          n,
          nombre: r.nombre,
          descripcion: r.frase,
          color: i,
        })
      );
    });
    return salida;
  }, [d]);

  if (error) return <Aviso titulo="Uy" texto={error} />;
  if (!d) return <Cargando />;
  const esAdmin = Boolean(sesion?.user?.esAdmin);
  const selector =
    d.anios.length > 1 ? (
      <select
        value={d.anio}
        onChange={(ev) => setAnio(Number(ev.target.value))}
        aria-label="Año"
        className="bg-terciopelo border border-lila/30 rounded-lg px-3 py-2 text-crema"
      >
        {d.anios.map((a) => (
          <option key={a} value={a}>
            {a === d.actual && !d.publicados ? `${a} (provisorio)` : a}
          </option>
        ))}
      </select>
    ) : null;
  if (!entradas.length) {
    return (
      <div className="pt-10 space-y-4">
        {selector}
        <Aviso
          titulo={d.anio === d.actual && !d.publicados ? "Todavía no" : "Sin ganadores"}
          texto={
            d.anio === d.actual && !d.publicados
              ? "Los ganadores de este año se ven después de la gala."
              : "Todavía no hay ganadores para mostrar."
          }
        />
      </div>
    );
  }

  const e = entradas[Math.min(elegido, entradas.length - 1)];
  const anioSalon = d.anio;
  const urlDiploma = (x: Item) => `/api/diploma/${x.categoriaId}?n=${x.n}&anio=${anioSalon}`;

  const imprimirTodos = () => {
    const v = window.open("", "_blank");
    if (!v) return;
    v.document.write(`<!doctype html><meta charset="utf-8"><title>Diplomas Gay Awards ${anioSalon}</title>
<style>@page{size:A4 landscape;margin:0}body{margin:0;background:#fff}img{display:block;width:100vw;height:100vh;object-fit:contain;page-break-after:always;break-after:page}</style>
${entradas.map((x) => `<img src="${urlDiploma(x)}" alt="Diploma de ${x.nombre}">`).join("")}
<script>Promise.all([...document.images].map(i=>i.complete?1:new Promise(r=>{i.onload=i.onerror=r}))).then(()=>setTimeout(()=>print(),300))</script>`);
    v.document.close();
  };

  return (
    <div className="pt-8 sm:pt-12">
      {d.anio === d.actual && !d.publicados && esAdmin && (
        <p className="mb-6 rounded-xl border border-oro/40 bg-oro/10 px-4 py-3 text-sm text-oro">
          {d.anio} todavía no terminó: así quedaría si la gala fuera hoy (votos hasta ahora, premios automáticos con los
          datos de hoy y lo que marcaron en jurado). Solo lo ven ustedes; el resto lo ve cuando publiquen los resultados.
        </p>
      )}
      <div className="flex flex-wrap items-end gap-4">
        <h1 className="disco holo text-[clamp(2.6rem,7vw,4.5rem)] leading-none aparecer">Salón de la Fama</h1>
        <span className="disco text-3xl text-oro aparecer" style={{ animationDelay: ".15s" }}>
          {anioSalon}
        </span>
        <div className="ml-auto flex flex-wrap items-center gap-3 aparecer" style={{ animationDelay: ".3s" }}>
          {selector}
          <button className="btn btn-fantasma" onClick={imprimirTodos}>
            Imprimir todos los diplomas
          </button>
        </div>
      </div>

      <div className="mt-8 grid lg:grid-cols-[1fr_24rem] gap-8 items-start">
        <section className="lg:sticky lg:top-6">
          <div className="relative rounded-[32px] overflow-hidden bg-gradient-to-b from-white/[0.07] to-white/[0.02] border border-white/10">
            <div className="absolute inset-x-0 bottom-0 h-1/3 bg-[radial-gradient(ellipse_at_50%_100%,rgba(255,201,74,.25),transparent_70%)]" aria-hidden />
            <Trofeo3D nombre={e.nombre} premio={e.titulo} anio={anioSalon} className="relative h-[52vh] min-h-[340px] cursor-grab active:cursor-grabbing" />
          </div>
          <div key={e.clave} className="mt-6 text-center aparecer">
            <p className="text-sm font-bold tracking-[0.25em] uppercase" style={{ color: FRANJA_CLARA[e.color % 6] }}>
              {e.titulo}
            </p>
            <p className="disco text-[clamp(2.4rem,6vw,4rem)] oro-brillo leading-tight mt-1">{e.nombre}</p>
            {e.descripcion && (
              <p className="mt-3 text-xl text-crema/90 max-w-2xl mx-auto">
                <Frase texto={e.descripcion} />
              </p>
            )}
            <div className="mt-6 flex flex-wrap justify-center gap-3">
              <a className="btn btn-chicle" href={urlDiploma(e)} target="_blank" rel="noreferrer">
                Ver diploma
              </a>
              <a className="btn btn-fantasma" href={urlDiploma(e)} download={`diploma-${e.categoriaId}-${e.nombre}.png`}>
                Bajar
              </a>
            </div>
            <p className="mt-3 text-xs text-lila">Arrastrá el trofeo para girarlo.</p>
          </div>
        </section>

        <ol className="space-y-2">
          {entradas.map((x, i) => {
            const activo = x.clave === e.clave;
            return (
              <li key={x.clave} className="aparecer" style={{ animationDelay: `${0.2 + i * 0.05}s` }}>
                <button
                  onClick={() => setElegido(i)}
                  aria-pressed={activo}
                  className={`w-full text-left rounded-2xl px-4 py-3 flex items-center gap-3 border transition-colors ${
                    activo ? "bg-white/10 border-oro/60" : "border-white/5 hover:bg-white/5"
                  }`}
                >
                  <span className="w-2 self-stretch rounded-full" style={{ background: COLORES_ORGULLO[x.color % 6] }} aria-hidden />
                  <span className="min-w-0">
                    <span className="block text-xs text-lila uppercase tracking-wider">{x.titulo}</span>
                    <span className={`block font-extrabold text-lg truncate ${activo ? "text-oro" : ""}`}>{x.nombre}</span>
                  </span>
                  <span className="ml-auto text-xl" aria-hidden>
                    {activo ? "🏆" : ""}
                  </span>
                </button>
              </li>
            );
          })}
        </ol>
      </div>
    </div>
  );
}
