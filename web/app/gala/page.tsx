"use client";
import Link from "next/link";
import { useSession } from "next-auth/react";
import { useEffect, useRef, useState } from "react";
import { Cargando, Marco } from "@/components/Marco";
import { Entrada } from "@/components/Entrada";
import { Aviso } from "@/components/Aviso";
import { COLORES_ORGULLO, FRANJA_CLARA, confetiGanador, pedir } from "@/lib/cliente";
import type { Nominado } from "@/lib/datos";
import { Frase } from "@/components/Frase";
import { Captura } from "@/components/Captura";
import { esFraseNominado, fraseEnUnaLinea } from "@/lib/frase";

type Fila = Nominado & { votos: number; porcentaje: number; ganador: boolean; detalle?: string };
type Cat = { id: string; titulo: string; emoji: string; descripcion: string; tipo: string; totalVotos: number; resultados: Fila[] };
type Resp = { publicados: boolean; votantes?: number; categorias?: Cat[] };

export default function Gala() {
  const { status } = useSession();
  if (status === "loading") return <Cargando />;
  if (status === "unauthenticated") return <Entrada />;
  return (
    <Marco ancho="max-w-4xl">
      <Escenario />
    </Marco>
  );
}

function etiqueta(n: Nominado) {
  return n.origen === "mensual" ? `${n.nombre}: ${fraseEnUnaLinea(n.descripcion)}` : n.nombre;
}

function Escenario() {
  const { data } = useSession();
  const [r, setR] = useState<Resp | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [i, setI] = useState(0);
  const [revelados, setRevelados] = useState<Record<string, boolean>>({});

  useEffect(() => {
    pedir<Resp>("/api/resultados").then(setR).catch((e) => setError(e.message));
  }, []);

  if (error) return <Aviso titulo="No se pudo cargar la gala" texto={error} />;
  if (!r) return <Cargando texto="Prendiendo las luces…" />;
  if (!r.categorias) {
    return (
      <Aviso
        titulo="La gala todavía no empezó"
        texto="Los resultados se revelan cuando un admin los publique. Volvé esa noche."
      />
    );
  }

  const cats = r.categorias.filter((c) => c.resultados.length > 0);
  if (!cats.length) return <Aviso titulo="No hay categorías" texto="Todavía no se cargó nada para votar." />;
  const cat = cats[Math.min(i, cats.length - 1)];

  return (
    <section className="pt-6">
      {!r.publicados && data?.user?.esAdmin && (
        <p className="mb-6 text-sm bg-oro/15 border border-oro/40 text-oro rounded-xl px-4 py-3">
          Vista previa: los resultados todavía no están publicados, solo los ven los admins.
        </p>
      )}
      {data?.user?.esAdmin && (
        <div className="mb-8 flex flex-wrap items-center gap-3">
          <Link href="/gala/pantalla" className="btn btn-chicle">
            Abrir modo pantalla
          </Link>
          <span className="text-sm text-lila">Para pasarla en la tele: pantalla completa, sonido y control con teclado.</span>
        </div>
      )}
      {r.publicados && (
        <Link
          href="/salon"
          className="mb-8 flex items-center gap-4 rounded-2xl border border-oro/40 bg-oro/10 px-5 py-4 hover:bg-oro/20 transition-colors"
        >
          <span className="text-3xl" aria-hidden>🏆</span>
          <span>
            <span className="block font-extrabold text-oro">Salón de la Fama</span>
            <span className="block text-sm text-crema/80">Los trofeos y los diplomas de los ganadores.</span>
          </span>
          <span className="ml-auto text-oro" aria-hidden>→</span>
        </Link>
      )}
      <div className="flex gap-1.5 mb-10" aria-hidden>
        {cats.map((c, k) => (
          <span
            key={c.id}
            className="flex-1 h-2 rounded-full transition-colors"
            style={{ background: revelados[c.id] || k === i ? COLORES_ORGULLO[k % 6] : "rgba(185,163,227,0.18)" }}
          />
        ))}
      </div>

      <Revelacion
        key={cat.id}
        cat={cat}
        color={FRANJA_CLARA[i % 6]}
        revelado={Boolean(revelados[cat.id])}
        onRevelado={() => setRevelados((x) => ({ ...x, [cat.id]: true }))}
      />

      <div className="mt-12 flex items-center gap-3">
        <button className="btn btn-fantasma" disabled={i === 0} onClick={() => setI(i - 1)}>
          Anterior
        </button>
        <span className="text-lila text-sm whitespace-nowrap">
          {i + 1} de {cats.length}
        </span>
        <button className="btn btn-chicle ml-auto" disabled={i === cats.length - 1} onClick={() => setI(i + 1)}>
          <span>Siguiente<span className="hidden sm:inline"> categoría</span></span>
        </button>
      </div>
      {r.votantes !== undefined && (
        <p className="mt-6 text-sm text-lila">{r.votantes === 1 ? "Votó 1 persona." : `Votaron ${r.votantes} personas.`}</p>
      )}
    </section>
  );
}

function Revelacion({
  cat,
  color,
  revelado,
  onRevelado,
}: {
  cat: Cat;
  color: string;
  revelado: boolean;
  onRevelado: () => void;
}) {
  const [girando, setGirando] = useState(false);
  const [nombre, setNombre] = useState<string | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const ganadores = cat.resultados.filter((f) => f.ganador);

  useEffect(() => () => {
    if (timer.current) clearTimeout(timer.current);
  }, []);

  const revelar = () => {
    if (!ganadores.length) {
      onRevelado();
      return;
    }
    setGirando(true);
    const nombres = cat.resultados.map(etiqueta);
    const reducido = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let espera = 60;
    let k = 0;
    const paso = () => {
      setNombre(nombres[k++ % nombres.length]);
      espera *= 1.12; // la ruleta va frenando
      if (espera < 520 && !reducido) {
        timer.current = setTimeout(paso, espera);
      } else {
        setGirando(false);
        onRevelado();
        confetiGanador();
      }
    };
    paso();
  };

  return (
    <div>
      <p className="text-lila font-semibold">Y el premio a</p>
      <h2 className="disco mt-2 text-[clamp(2.6rem,8vw,5.5rem)]" style={{ color }}>
        <span className="mr-3" aria-hidden>{cat.emoji}</span>
        {cat.titulo}
      </h2>
      <p className="mt-2 text-lg text-lila">es para…</p>

      <div className="relative mt-8 min-h-56 grid place-items-center text-center rounded-[28px] border-2 border-lila/15 bg-terciopelo/60 px-6 py-10 overflow-hidden">
        <div className="foco absolute inset-0" aria-hidden />
        {!revelado && !girando && (
          <button className="btn btn-chicle text-xl relative" onClick={revelar}>
            Revelar ganador
          </button>
        )}
        {girando && (
          <p className="relative disco text-4xl sm:text-5xl ruleta" aria-live="polite">
            {nombre}
          </p>
        )}
        {revelado && !girando && (
          <div className="relative aparecer" aria-live="polite">
            {ganadores.length === 0 ? (
              <p className="text-2xl">{cat.tipo === "jurado" ? "El jurado todavía no eligió ganador." : "Nadie votó en esta categoría."}</p>
            ) : (
              <>
                {ganadores.map((g) => (
                  <div key={g.id} className="mb-3">
                    {g.imagen ? (
                      <Captura
                        src={g.imagen}
                        alt={`Captura ganadora de ${g.nombre}`}
                        ampliable
                        className="mx-auto mb-4 w-full max-w-md aspect-[4/3] rounded-2xl ring-4 ring-oro/70"
                      />
                    ) : (
                      <p className="text-6xl mb-3" aria-hidden>{ganadores.length > 1 ? "🤝" : "👑"}</p>
                    )}
                    <p className="disco holo text-4xl sm:text-6xl">{g.nombre}</p>
                    {esFraseNominado(g) ? (
                      <p className="mt-3 text-2xl text-crema"><Frase texto={g.descripcion} /></p>
                    ) : (
                      g.origen === "automatica" && <p className="mt-3 text-xl text-crema/90">{g.descripcion}</p>
                    )}
                  </div>
                ))}
                <p className="text-lila mt-2">
                  {ganadores.length > 1 ? "¡Empate! " : ""}
                  {cat.tipo === "jurado"
                    ? "Elegido por el jurado"
                    : cat.tipo === "automatica"
                      ? ganadores[0].detalle
                      : `${ganadores[0].votos} ${ganadores[0].votos === 1 ? "voto" : "votos"}`}
                </p>
              </>
            )}
          </div>
        )}
      </div>

      {revelado && !girando && (cat.totalVotos > 0 || cat.tipo === "automatica") && (
        <ul className="mt-8 space-y-3">
          {cat.resultados.map((f, k) => (
            <li key={f.id}>
              <div className="flex justify-between items-center gap-4 text-sm mb-1">
                {f.imagen && <Captura src={f.imagen} alt="" className="w-12 h-9 rounded shrink-0" />}
                <span className={`truncate mr-auto ${f.ganador ? "text-oro font-bold" : "text-crema/85"}`}>{etiqueta(f)}</span>
                <span className="text-lila shrink-0">
                  {cat.tipo === "automatica" ? f.detalle : `${f.votos} (${f.porcentaje}%)`}
                </span>
              </div>
              <div className="h-3 rounded-full bg-noche overflow-hidden">
                <div
                  className="h-full rounded-full barra-crecer"
                  style={{
                    width: `${f.votos ? Math.max(f.porcentaje, 2) : 0}%`,
                    background: f.ganador ? "var(--color-oro)" : COLORES_ORGULLO[(k + 1) % 6],
                    animationDelay: `${k * 0.08}s`,
                  }}
                />
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
