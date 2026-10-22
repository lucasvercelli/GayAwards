"use client";
import Link from "next/link";
import { useSession } from "next-auth/react";
import { useCallback, useEffect, useState } from "react";
import { Cargando, Marco } from "@/components/Marco";
import { Entrada } from "@/components/Entrada";
import { TarjetaNominado } from "@/components/TarjetaNominado";
import { Aviso } from "@/components/Aviso";
import { CuentaRegresiva } from "@/components/CuentaRegresiva";
import type { CategoriaConNominados } from "@/lib/datos";
import { FRANJA_CLARA, COLORES_ORGULLO, confetiEn, confetiGanador, pedir } from "@/lib/cliente";
import { fraseEnUnaLinea } from "@/lib/frase";

type Estado = {
  config: {
    votacionAbierta: boolean;
    resultadosPublicos: boolean;
    cuentaRegresiva?: boolean;
    fechaGala?: string | null;
    cierreVotacion?: string | null;
  };
  misVotos: Record<string, number>;
  categorias: CategoriaConNominados[];
};

type Paso = "inicio" | number | "resumen" | "listo";

export default function Inicio() {
  const { status } = useSession();
  if (status === "loading") return <Cargando />;
  if (status === "unauthenticated") return <Entrada />;
  return (
    <Marco>
      <Votacion />
    </Marco>
  );
}

function Votacion() {
  const [estado, setEstado] = useState<Estado | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [paso, setPaso] = useState<Paso>("inicio");
  const [elegidos, setElegidos] = useState<Record<string, number>>({});
  const [enviando, setEnviando] = useState(false);

  const cargar = useCallback(async () => {
    try {
      const e = await pedir<Estado>("/api/estado");
      setEstado(e);
      setElegidos(e.misVotos);
    } catch (err) {
      setError((err as Error).message);
    }
  }, []);

  useEffect(() => {
    cargar();
  }, [cargar]);

  // Volver arriba al cambiar de pantalla
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: "smooth" });
  }, [paso]);

  if (error) return <Aviso titulo="No se pudo cargar la votación" texto={error} />;
  if (!estado) return <Cargando texto="Preparando las boletas…" />;

  const cats = estado.categorias;
  const yaVoto = Object.keys(estado.misVotos).length > 0;

  if (!estado.config.votacionAbierta) {
    return (
      <Aviso
        titulo="La votación está cerrada"
        texto={
          estado.config.resultadosPublicos
            ? "Ya están los resultados. Pasá por la gala para ver quién ganó."
            : yaVoto
              ? "Tus votos quedaron guardados. Los resultados se revelan en la gala."
              : "Todavía no abrió o ya terminó. Mientras tanto, mirá los Putoms de cada mes."
        }
        accion={
          estado.config.resultadosPublicos ? (
            <Link href="/gala" className="btn btn-chicle">Ir a la gala</Link>
          ) : (
            <Link href="/putoms" className="btn btn-fantasma">Ver los Putoms</Link>
          )
        }
      />
    );
  }

  if (cats.length === 0) {
    return <Aviso titulo="Todavía no hay nominados" texto="Los admins tienen que cargar las categorías desde el panel." />;
  }

  const enviar = async () => {
    setEnviando(true);
    setError(null);
    try {
      await pedir("/api/votos", { method: "POST", body: JSON.stringify({ votos: elegidos }) });
      setEstado({ ...estado, misVotos: elegidos });
      setPaso("listo");
      confetiGanador();
    } catch (err) {
      alert((err as Error).message);
    } finally {
      setEnviando(false);
    }
  };

  const votados = cats.filter((c) => elegidos[c.id]).length;

  return (
    <>

      {paso !== "inicio" && paso !== "listo" && (
        <Progreso cats={cats} elegidos={elegidos} actual={paso} irA={setPaso} />
      )}

      {paso === "inicio" && (
        <section className="pt-10 sm:pt-16">
          <h1 className="disco text-[clamp(3rem,9vw,6rem)] max-w-3xl leading-[1.02]">
            <TituloAnimado texto="Llegó la hora de votar" />
          </h1>
          <p className="mt-6 text-xl max-w-2xl text-crema/85 aparecer" style={{ animationDelay: "0.5s" }}>
            Son {cats.length} categorías. Elegí uno por categoría; podés saltear las que quieras y cambiar tus votos
            hasta que se cierre la votación.
          </p>
          {estado.config.cuentaRegresiva && estado.config.fechaGala && (
            <div className="mt-8 max-w-xl aparecer" style={{ animationDelay: "0.6s" }}>
              <CuentaRegresiva fechaGala={estado.config.fechaGala} cierreVotacion={estado.config.cierreVotacion} />
            </div>
          )}
          {yaVoto && (
            <p className="mt-4 text-oro font-semibold aparecer" style={{ animationDelay: "0.65s" }}>
              Ya votaste en {Object.keys(estado.misVotos).length} de {cats.length}. Si entrás, arrancás con tus votos
              anteriores.
            </p>
          )}
          <div className="mt-10 flex flex-wrap gap-3 aparecer" style={{ animationDelay: "0.7s" }}>
            <button className="btn btn-chicle brillo-boton text-lg" onClick={() => setPaso(0)}>
              {yaVoto ? "Revisar mis votos" : "Empezar a votar"}
            </button>
          </div>
          <ul className="mt-14 grid sm:grid-cols-2 gap-x-10 gap-y-2 max-w-3xl">
            {cats.map((c, i) => (
              <li
                key={c.id}
                className="fila-cat aparecer flex items-center gap-3 text-lg rounded-xl px-2 py-1.5 -mx-2"
                style={{ animationDelay: `${0.8 + i * 0.07}s`, ["--c" as string]: COLORES_ORGULLO[i % 6] }}
              >
                <span className="w-3 h-8 rounded-full" style={{ background: COLORES_ORGULLO[i % 6] }} aria-hidden />
                <span aria-hidden className="emoji-baila inline-block">{c.emoji}</span>
                <span>{c.titulo}</span>
                <span className="text-lila text-sm ml-auto">{c.nominados.length} {c.nominados.length === 1 ? "nominado" : "nominados"}</span>
              </li>
            ))}
          </ul>
          <CintaPutoms />
        </section>
      )}

      {typeof paso === "number" && cats[paso] && (
        <Categoria
          key={cats[paso].id}
          cat={cats[paso]}
          indice={paso}
          elegido={elegidos[cats[paso].id]}
          onElegir={(id, e) => {
            const actual = elegidos[cats[paso].id];
            if (actual === id) {
              const { [cats[paso].id]: _, ...resto } = elegidos;
              void _;
              setElegidos(resto);
            } else {
              setElegidos({ ...elegidos, [cats[paso].id]: id });
              confetiEn(e.clientX, e.clientY);
            }
          }}
        />
      )}

      {typeof paso === "number" && (
        <div className="sticky bottom-0 z-30 -mx-4 sm:-mx-6 px-4 sm:px-6 py-4 mt-10 bg-noche/90 backdrop-blur border-t border-lila/15 flex items-center gap-3">
          <button className="btn btn-fantasma" onClick={() => setPaso(paso === 0 ? "inicio" : paso - 1)}>
            Atrás
          </button>
          <span className="text-lila text-sm hidden sm:inline">
            {elegidos[cats[paso].id] ? "Elegido. Tocalo de nuevo para sacarlo." : "Tocá una opción para votarla."}
          </span>
          <button
            className="btn btn-chicle ml-auto"
            onClick={() => setPaso(paso === cats.length - 1 ? "resumen" : paso + 1)}
          >
            {paso === cats.length - 1 ? "Ver mi boleta" : elegidos[cats[paso].id] ? "Siguiente" : "Saltear"}
          </button>
        </div>
      )}

      {paso === "resumen" && (
        <section className="pt-8 aparecer">
          <h2 className="disco text-5xl sm:text-6xl holo">Tu boleta</h2>
          <p className="mt-3 text-lila text-lg">
            Votaste en {votados} de {cats.length}. Revisala y mandala.
          </p>
          <ol className="mt-8 divide-y divide-lila/15 border-y border-lila/15">
            {cats.map((c, i) => {
              const n = c.nominados.find((x) => x.id === elegidos[c.id]);
              return (
                <li key={c.id} className="py-4 flex items-center gap-4">
                  <span className="w-2 self-stretch rounded-full" style={{ background: COLORES_ORGULLO[i % 6] }} aria-hidden />
                  <div className="min-w-0 flex-1">
                    <p className="text-sm text-lila">{c.titulo}</p>
                    {n ? (
                      <p className="text-xl font-bold truncate" style={{ color: FRANJA_CLARA[i % 6] }}>
                        {n.origen === "mensual" ? `${n.nombre}: ${fraseEnUnaLinea(n.descripcion)}` : n.nombre}
                      </p>
                    ) : (
                      <p className="text-xl text-crema/50">Sin voto</p>
                    )}
                  </div>
                  <button className="text-sm underline text-lila hover:text-crema" onClick={() => setPaso(i)}>
                    Cambiar
                  </button>
                </li>
              );
            })}
          </ol>
          <div className="mt-10 flex flex-wrap gap-3">
            <button className="btn btn-fantasma" onClick={() => setPaso(cats.length - 1)}>
              Atrás
            </button>
            <button className="btn btn-chicle text-lg" disabled={enviando || votados === 0} onClick={enviar}>
              {enviando ? "Mandando…" : "Mandar mis votos"}
            </button>
          </div>
        </section>
      )}

      {paso === "listo" && (
        <section className="pt-16 text-center aparecer">
          <p className="text-7xl mb-6" aria-hidden>💅</p>
          <h2 className="disco text-5xl sm:text-7xl holo">Votos mandados</h2>
          <p className="mt-6 text-xl text-crema/85 max-w-xl mx-auto">
            Quedaron guardados. Si te arrepentís, podés cambiarlos hasta que se cierre la votación.
          </p>
          <div className="mt-10 flex flex-wrap justify-center gap-3">
            <button className="btn btn-fantasma" onClick={() => setPaso(0)}>
              Cambiar mis votos
            </button>
            <Link href="/putoms" className="btn btn-chicle">
              Ver los Putoms
            </Link>
          </div>
        </section>
      )}
    </>
  );
}

function Progreso({
  cats,
  elegidos,
  actual,
  irA,
}: {
  cats: CategoriaConNominados[];
  elegidos: Record<string, number>;
  actual: Paso;
  irA: (p: Paso) => void;
}) {
  return (
    <nav aria-label="Categorías" className="flex gap-1.5 pt-2 pb-8">
      {cats.map((c, i) => {
        const hecho = Boolean(elegidos[c.id]);
        const esActual = actual === i;
        return (
          <button
            key={c.id}
            onClick={() => irA(i)}
            title={c.titulo}
            aria-label={`${c.titulo}${hecho ? " (votada)" : ""}`}
            aria-current={esActual ? "step" : undefined}
            className="flex-1 h-3 rounded-full transition-all duration-500 relative"
            style={{
              background: hecho ? COLORES_ORGULLO[i % 6] : "rgba(185,163,227,0.18)",
              outline: esActual ? `2px solid ${FRANJA_CLARA[i % 6]}` : undefined,
              outlineOffset: 3,
            }}
          />
        );
      })}
    </nav>
  );
}

function Categoria({
  cat,
  indice,
  elegido,
  onElegir,
}: {
  cat: CategoriaConNominados;
  indice: number;
  elegido?: number;
  onElegir: (id: number, e: React.MouseEvent) => void;
}) {
  const color = FRANJA_CLARA[indice % 6];
  const muchas = cat.nominados.length > 4;
  return (
    <section className="aparecer">
      <p className="text-lila font-semibold">
        Categoría {indice + 1}
        <span className="mx-2" aria-hidden>/</span>
        {cat.nominados.length} {cat.nominados.length === 1 ? "nominado" : "nominados"}
      </p>
      <h2 className="disco mt-2 text-[clamp(2.6rem,7vw,5rem)]" style={{ color }}>
        <span aria-hidden className="mr-3">{cat.emoji}</span>
        {cat.titulo}
      </h2>
      {cat.descripcion && <p className="mt-3 text-xl text-crema/80 max-w-2xl">{cat.descripcion}</p>}
      <div className={`mt-10 grid gap-5 ${muchas ? "md:grid-cols-2 lg:grid-cols-3" : "md:grid-cols-2"}`}>
        {cat.nominados.map((n, k) => (
          <TarjetaNominado
            key={n.id}
            n={n}
            retraso={0.15 + k * 0.08}
            color={color}
            elegido={elegido === n.id}
            onElegir={(e) => onElegir(n.id, e)}
          />
        ))}
      </div>
    </section>
  );
}

/** Título que entra palabra por palabra, con un rebote */
function TituloAnimado({ texto }: { texto: string }) {
  return (
    <>
      {texto.split(" ").map((p, i) => (
        // El degradé va adentro de cada palabra: con la animación, el del título entero no se ve
        <span key={i} className="palabra-entra inline-block mr-[0.25em]" style={{ animationDelay: `${0.08 + i * 0.09}s` }}>
          <span className="holo">{p}</span>
        </span>
      ))}
    </>
  );
}

/** Cinta que pasa con las frases ganadoras de cada mes */
function CintaPutoms() {
  const [frases, setFrases] = useState<{ texto: string; nombre: string }[]>([]);
  useEffect(() => {
    pedir<{ ganadores: { nombre: string; descripcion: string }[] }>(`/api/putoms?anio=${new Date().getFullYear()}`)
      .then((d) => setFrases(d.ganadores.map((g) => ({ texto: fraseEnUnaLinea(g.descripcion), nombre: g.nombre }))))
      .catch(() => {});
  }, []);
  if (frases.length < 2) return null;
  const items = [...frases, ...frases];
  return (
    <div className="cinta mt-16 -mx-4 sm:-mx-6 aparecer" style={{ animationDelay: "1.2s" }} aria-label="Frases ganadoras de cada mes">
      <div className="cinta-pista" style={{ animationDuration: `${frases.length * 7}s` }}>
        {items.map((f, i) => (
          <span key={i} className="cinta-item" aria-hidden={i >= frases.length}>
            <span className="text-crema">“{f.texto}”</span>
            <span className="font-extrabold" style={{ color: FRANJA_CLARA[i % 6] }}>
              {f.nombre}
            </span>
            <span className="text-chicle" aria-hidden>✦</span>
          </span>
        ))}
      </div>
    </div>
  );
}
