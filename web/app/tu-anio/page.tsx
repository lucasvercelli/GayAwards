"use client";
import Link from "next/link";
import { useSession } from "next-auth/react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { toPng } from "html-to-image";
import { Cargando, Marco } from "@/components/Marco";
import { Entrada } from "@/components/Entrada";
import { Aviso } from "@/components/Aviso";
import { COLORES_ORGULLO, FRANJA_CLARA, confetiGanador, nombreMes, pedir } from "@/lib/cliente";
import type { Persona } from "@/lib/premios";
import { Frase } from "@/components/Frase";
import { personalidad } from "@/lib/personalidad";

const MESES = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];
const MESES_CORTOS = ["E", "F", "M", "A", "M", "J", "J", "A", "S", "O", "N", "D"];

/** "2026-02-01" → "1 de febrero" */
function fechaLarga(iso: string) {
  const [, m, dia] = iso.split("-").map(Number);
  return `${dia} de ${MESES[m - 1]}`;
}

/** Las 3 horas seguidas (dando la vuelta a la medianoche) con más frases; en empate, la de la hora central más fuerte */
function mejorFranja(c: number[]) {
  let mejor: { desde: number; centro: number; total: number; pico: number } | null = null;
  for (let d = 0; d < 24; d++) {
    const centro = (d + 1) % 24;
    const total = c[d] + c[centro] + c[(d + 2) % 24];
    if (!mejor || total > mejor.total || (total === mejor.total && c[centro] > mejor.pico)) {
      mejor = { desde: d, centro, total, pico: c[centro] };
    }
  }
  return mejor;
}

function textoHora(h: number) {
  if (h < 6) return "De madrugada. ¿Qué hacías despierto?";
  if (h < 12) return "A la mañana. Sin filtro desde temprano.";
  if (h < 19) return "A plena luz del día. Sin vergüenza.";
  return "A la noche, el horario estelar.";
}

type Datos = {
  publicado: boolean;
  anio?: number;
  persona?: Persona | null;
  puesto?: number | null;
  deCuantos?: number;
  totalFrases?: number;
  meses?: { mes: string | null; frase: string }[];
  personas?: { id: string; nombre: string }[];
  puestoAnoto?: number | null;
  deCuantosAnotan?: number;
  anterior?: { anotado: number; anoto: number } | null;
  nominaciones?: { titulo: string; gano: boolean | null }[];
};

type Historia = { clave: string; color: number; contenido: React.ReactNode };

const DURACION = 6500;

export default function TuAnio() {
  const { data, status } = useSession();
  if (status === "loading") return <Cargando />;
  if (status === "unauthenticated") return <Entrada />;
  return <Cargar esAdmin={Boolean(data?.user?.esAdmin)} />;
}

function Cargar({ esAdmin }: { esAdmin: boolean }) {
  const [id, setId] = useState<string | null>(null);
  const [d, setD] = useState<Datos | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    pedir<Datos>(`/api/tu-anio${id ? `?id=${id}` : ""}`)
      .then((x) => {
        setD(x);
        setError(null);
      })
      .catch((e) => setError(e.message));
  }, [id]);

  if (error) return <Marco><Aviso titulo="No se pudo cargar tu año" texto={error} /></Marco>;
  if (!d) return <Cargando texto="Juntando tus frases…" />;
  if (!d.publicado && !esAdmin) {
    return (
      <Marco>
        <Aviso
          titulo="Tu año todavía no salió"
          texto="Se publica después de la gala, así no se adelanta ninguna categoría. Pasá más adelante."
          accion={<Link href="/putoms" className="btn btn-fantasma">Ver los Putoms</Link>}
        />
      </Marco>
    );
  }
  if (!d.persona) {
    return (
      <Marco>
        <Aviso
          titulo="No encontramos tu año"
          texto={`No hay frases tuyas en ${d.anio}: nadie te anotó ni anotaste a nadie. Todavía estás a tiempo.`}
        />
        {esAdmin && d.personas && <ElegirPersona personas={d.personas} valor={id} onCambiar={setId} />}
      </Marco>
    );
  }
  return (
    <Historias
      key={id ?? "yo"}
      d={d as Required<Datos>}
      admin={esAdmin ? { personas: d.personas ?? [], id, setId, publicado: d.publicado } : null}
    />
  );
}

function ElegirPersona({
  personas,
  valor,
  onCambiar,
}: {
  personas: { id: string; nombre: string }[];
  valor: string | null;
  onCambiar: (id: string | null) => void;
}) {
  return (
    <label className="mt-8 flex items-center gap-3 text-sm text-lila" onClick={(e) => e.stopPropagation()}>
      Ver el año de
      <select
        value={valor ?? ""}
        onChange={(e) => onCambiar(e.target.value || null)}
        className="bg-terciopelo border border-lila/30 rounded-lg px-3 py-2 text-crema"
      >
        <option value="">Yo</option>
        {personas.map((p) => (
          <option key={p.id} value={p.id}>
            {p.nombre}
          </option>
        ))}
      </select>
    </label>
  );
}

function armar(d: Required<Datos>): Historia[] {
  const p = d.persona!;
  const h: Historia[] = [];
  const grande = "disco leading-[0.85] text-[clamp(7rem,42vw,14rem)] drop-shadow-[0_6px_0_rgba(0,0,0,0.35)]";
  const nombreGrande = "disco leading-[0.95] text-[clamp(3.5rem,17vw,7rem)] break-words";
  const titulo = "text-[clamp(1.4rem,5vw,2.2rem)] font-bold";

  h.push({
    clave: "intro",
    color: 5,
    contenido: (
      <>
        <p className={`${titulo} entra`}>{p.nombre},</p>
        <p className="disco holo text-[clamp(3.5rem,15vw,8rem)] leading-[0.95] mt-4 entra-grande" style={{ animationDelay: "0.3s" }}>
          este fue tu {d.anio}
        </p>
        <p className="mt-8 text-xl text-crema/85 entra" style={{ animationDelay: "0.9s" }}>
          en el canal se anotaron {d.totalFrases} frases. Veamos cuáles fueron tuyas.
        </p>
      </>
    ),
  });

  if (p.anotado > 0) {
    const quip =
      d.puesto === 1
        ? "Nadie te ganó. Sos leyenda."
        : d.puesto && d.puesto <= 3
          ? "Podio. Lo sabías."
          : `Hay ${(d.puesto ?? 1) - 1} más putos que vos. Por ahora.`;
    h.push({
      clave: "anotado",
      color: 0,
      contenido: (
        <>
          <p className={`${titulo} entra`}>Te anotaron</p>
          <p className={`${grande} entra-grande mt-2`} style={{ animationDelay: "0.25s" }}>
            {p.anotado}
          </p>
          <p className={`${titulo} entra`} style={{ animationDelay: "0.5s" }}>
            {p.anotado === 1 ? "vez" : "veces"}
          </p>
          {d.puesto && (
            <p className="mt-8 text-xl text-crema/90 entra" style={{ animationDelay: "1s" }}>
              Puesto {d.puesto} de {d.deCuantos}. {quip}
            </p>
          )}
          {d.anterior && (
            <p className="mt-3 text-lg text-crema/80 entra" style={{ animationDelay: "1.4s" }}>
              {comparar(p.anotado, d.anterior.anotado, d.anio - 1)}
            </p>
          )}
        </>
      ),
    });
  }

  // Tu mes más gay, con una barrita por mes
  const porMes = p.por_mes ?? null;
  const maxMes = porMes ? Math.max(...porMes) : 0;
  if (porMes && maxMes > 0) {
    // Si hay empate, van todos los meses empatados
    const top = porMes.map((n, k) => (n === maxMes ? k : -1)).filter((k) => k >= 0);
    const nombres = top.map((k) => MESES[k]);
    const lista = nombres.length === 1 ? nombres[0] : `${nombres.slice(0, -1).join(", ")} y ${nombres.at(-1)}`;
    const muchos = top.length > 3;
    h.push({
      clave: "mes",
      color: 4,
      contenido: (
        <>
          <p className={`${titulo} entra`}>{top.length > 1 ? "Tus meses más gays" : "Tu mes más gay"}</p>
          <p
            className={`disco leading-[0.95] mt-3 entra-grande first-letter:uppercase ${
              muchos ? "text-[clamp(2rem,8vw,3.4rem)]" : top.length > 1 ? "text-[clamp(2.4rem,10vw,4.4rem)]" : "text-[clamp(3.4rem,15vw,6.5rem)]"
            }`}
            style={{ animationDelay: "0.25s" }}
          >
            {muchos ? `Empate entre ${top.length} meses` : lista}
          </p>
          <div className="mt-8 flex items-end gap-1.5 h-32 entra" style={{ animationDelay: "0.6s" }} aria-hidden>
            {porMes.map((n, k) => (
              <div key={k} className="flex-1 flex flex-col items-center gap-1 h-full justify-end">
                <div
                  className="w-full rounded-t-md barra-subir"
                  style={{
                    height: `${Math.max((n / maxMes) * 100, n ? 6 : 2)}%`,
                    background: n === maxMes ? "var(--color-oro)" : COLORES_ORGULLO[k % 6],
                    opacity: n === maxMes ? 1 : 0.55,
                    animationDelay: `${0.7 + k * 0.05}s`,
                  }}
                />
                <span className={`text-[0.65rem] ${n === maxMes ? "text-oro font-bold" : "text-crema/60"}`}>{MESES_CORTOS[k]}</span>
              </div>
            ))}
          </div>
          <p className="mt-6 text-xl text-crema/90 entra" style={{ animationDelay: "1.2s" }}>
            {top.length === 1
              ? `Te anotaron ${maxMes} ${maxMes === 1 ? "vez" : "veces"}. ¿Qué te pasó en ${nombres[0]}?`
              : `Te anotaron ${maxMes} ${maxMes === 1 ? "vez" : "veces"} en cada uno. Un año parejito de gay.`}
          </p>
        </>
      ),
    });
  }

  // Tu franja peligrosa: las 3 horas seguidas con más frases (pasando por la medianoche), con las 24 horas en barras
  const porHora = p.por_hora ?? null;
  const franja = porHora ? mejorFranja(porHora) : null;
  if (porHora && franja && franja.total >= 2) {
    const maxH = Math.max(...porHora);
    const enFranja = (k: number) => [franja.desde, (franja.desde + 1) % 24, (franja.desde + 2) % 24].includes(k);
    h.push({
      clave: "hora",
      color: 2,
      contenido: (
        <>
          <p className={`${titulo} entra`}>Tu horario peligroso</p>
          <p className="disco text-[clamp(2.8rem,12vw,5.2rem)] leading-[0.95] mt-3 entra-grande" style={{ animationDelay: "0.25s" }}>
            de {franja.desde} a {(franja.desde + 3) % 24} hs
          </p>
          <div className="mt-8 flex items-end gap-[2px] h-28 entra" style={{ animationDelay: "0.6s" }} aria-hidden>
            {porHora.map((n, k) => (
              <div
                key={k}
                className="flex-1 rounded-t-sm barra-subir"
                style={{
                  height: `${Math.max((n / maxH) * 100, 3)}%`,
                  background: enFranja(k) ? "var(--color-oro)" : "rgba(255,242,250,0.25)",
                  animationDelay: `${0.7 + k * 0.02}s`,
                }}
              />
            ))}
          </div>
          <div className="flex justify-between text-[0.65rem] text-crema/60 mt-1" aria-hidden>
            <span>0</span>
            <span>6</span>
            <span>12</span>
            <span>18</span>
            <span>23</span>
          </div>
          <p className="mt-6 text-xl text-crema/90 entra" style={{ animationDelay: "1.1s" }}>
            {textoHora(franja.centro)} En esas horas te anotaron {franja.total} {franja.total === 1 ? "vez" : "veces"}.
          </p>
        </>
      ),
    });
  }

  if (p.frase_top) {
    const ft = p.frase_top;
    h.push({
      clave: "frase",
      color: 1,
      contenido: (
        <>
          <p className={`${titulo} entra`}>Tu frase más festejada</p>
          <blockquote
            className={`disco mt-6 leading-[1.08] entra-grande break-words ${tamanoFrase(ft.texto)}`}
            style={{ animationDelay: "0.3s" }}
          >
            <Frase texto={ft.texto} />
          </blockquote>
          <p className="mt-8 text-xl text-crema/90 entra" style={{ animationDelay: "1s" }}>
            La anotó {ft.autor} y tuvo {ft.reacciones} {ft.reacciones === 1 ? "reacción" : "reacciones"}.
          </p>
        </>
      ),
    });
  }

  // Tu primera frase del año (si no es la misma que la más festejada)
  if (p.primera && p.primera.texto !== p.frase_top?.texto) {
    const pr = p.primera;
    h.push({
      clave: "primera",
      color: 0,
      contenido: (
        <>
          <p className={`${titulo} entra`}>Así empezó todo</p>
          <p className="mt-2 text-lg text-crema/75 entra" style={{ animationDelay: "0.2s" }}>
            Tu primera frase del año, el {fechaLarga(pr.fecha)}
          </p>
          <blockquote className={`disco mt-6 leading-[1.08] entra-grande break-words ${tamanoFrase(pr.texto)}`} style={{ animationDelay: "0.4s" }}>
            <Frase texto={pr.texto} />
          </blockquote>
          <p className="mt-8 text-xl text-crema/90 entra" style={{ animationDelay: "1s" }}>
            La anotó {pr.autor}. Después ya no hubo vuelta atrás.
          </p>
        </>
      ),
    });
  }

  // Con quién aparecés en los diálogos anotados
  if (p.duo && p.duo.cantidad >= 2) {
    h.push({
      clave: "duo",
      color: 1,
      contenido: (
        <>
          <p className={`${titulo} entra`}>Tu dúo del año</p>
          <p className={`${nombreGrande} entra-grande mt-4`} style={{ animationDelay: "0.3s" }}>
            {p.nombre} & {p.duo.nombre}
          </p>
          <p className="mt-8 text-xl text-crema/90 entra" style={{ animationDelay: "0.9s" }}>
            Aparecieron juntos en {p.duo.cantidad} diálogos anotados. Algo hay.
          </p>
        </>
      ),
    });
  }

  // Con una sola vez no es "fan número uno": esa historia se saltea
  if (p.quien_mas && p.quien_mas.cantidad >= 2) {
    h.push({
      clave: "fan",
      color: 2,
      contenido: (
        <>
          <p className={`${titulo} entra`}>Tu fan número uno</p>
          <p className={`${nombreGrande} entra-grande mt-4`} style={{ animationDelay: "0.3s" }}>
            {p.quien_mas.nombre}
          </p>
          <p className="mt-8 text-xl text-crema/90 entra" style={{ animationDelay: "0.9s" }}>
            Te anotó {p.quien_mas.cantidad} {p.quien_mas.cantidad === 1 ? "vez" : "veces"}. No te pierde pisada.
          </p>
        </>
      ),
    });
  }

  if (p.anoto > 0) {
    h.push({
      clave: "anoto",
      color: 3,
      contenido: (
        <>
          <p className={`${titulo} entra`}>Y vos anotaste</p>
          <p className={`${grande} entra-grande mt-2`} style={{ animationDelay: "0.25s" }}>
            {p.anoto}
          </p>
          <p className={`${titulo} entra`} style={{ animationDelay: "0.5s" }}>
            {p.anoto === 1 ? "frase" : "frases"}
          </p>
          {p.a_quien_mas && (
            <p className="mt-8 text-xl text-crema/90 entra" style={{ animationDelay: "1s" }}>
              Tu víctima favorita: {p.a_quien_mas.nombre}, con {p.a_quien_mas.cantidad}.
            </p>
          )}
          {d.puestoAnoto && (
            <p className="mt-3 text-lg text-crema/80 entra" style={{ animationDelay: "1.4s" }}>
              {d.puestoAnoto === 1
                ? "Nadie anotó más que vos. Sos la policía del canal."
                : `Puesto ${d.puestoAnoto} de ${d.deCuantosAnotan} entre los que más anotan.`}
            </p>
          )}
        </>
      ),
    });
  }

  if (p.racha >= 2) {
    h.push({
      clave: "racha",
      color: 4,
      contenido: (
        <>
          <p className={`${titulo} entra`}>Tu mejor racha</p>
          <p className={`${grande} entra-grande mt-2`} style={{ animationDelay: "0.25s" }}>
            {p.racha}
          </p>
          <p className={`${titulo} entra`} style={{ animationDelay: "0.5s" }}>
            frases seguidas
          </p>
          <p className="mt-8 text-xl text-crema/90 entra" style={{ animationDelay: "1s" }}>
            Una atrás de otra, sin que nadie se meta en el medio.
          </p>
        </>
      ),
    });
  }

  if (p.finalista > 0 || d.meses.length) {
    h.push({
      clave: "encuestas",
      color: 5,
      contenido: (
        <>
          <p className={`${titulo} entra`}>En la encuesta del mes</p>
          {p.finalista > 0 && (
            <p className="disco text-[clamp(2.6rem,11vw,5rem)] leading-tight mt-4 entra-grande" style={{ animationDelay: "0.25s" }}>
              llegaste {p.finalista} {p.finalista === 1 ? "vez" : "veces"}
            </p>
          )}
          {d.meses.length ? (
            <div className="mt-8 entra" style={{ animationDelay: "0.9s" }}>
              <p className="text-xl text-oro font-bold">
                Y ganaste {d.meses.length === 1 ? "en" : "en"} {d.meses.map((m) => nombreMes(m.mes).split(" ")[0]).join(", ")}:
              </p>
              <ul className="mt-3 space-y-2 text-lg">
                {d.meses.map((m, k) => (
                  <li key={k}><Frase texto={m.frase} comentario={false} /></li>
                ))}
              </ul>
            </div>
          ) : (
            <p className="mt-8 text-xl text-crema/90 entra" style={{ animationDelay: "0.9s" }}>
              Nunca ganaste. El año que viene, con más ganas.
            </p>
          )}
        </>
      ),
    });
  }

  if (d.nominaciones.length) {
    const ganadas = d.nominaciones.filter((n) => n.gano).length;
    h.push({
      clave: "nominaciones",
      color: 3,
      contenido: (
        <>
          <p className={`${titulo} entra`}>En la gala estuviste nominado en</p>
          <ul className="mt-6 flex flex-wrap gap-2.5">
            {d.nominaciones.map((n, k) => (
              <li
                key={n.titulo}
                className={`entra rounded-full px-4 py-2 text-lg font-bold ${n.gano ? "bg-oro text-noche" : "bg-white/10 text-crema"}`}
                style={{ animationDelay: `${0.3 + k * 0.12}s` }}
              >
                {n.gano && "🏆 "}
                {n.titulo}
              </li>
            ))}
          </ul>
          <p className="mt-8 text-xl text-crema/90 entra" style={{ animationDelay: `${0.5 + d.nominaciones.length * 0.12}s` }}>
            {d.nominaciones.some((n) => n.gano === null)
              ? "Quién ganó se sabe en la gala."
              : ganadas
                ? `Y te llevaste ${ganadas === 1 ? "uno" : ganadas}. Ídolo.`
                : "No ganaste ninguno. El año que viene."}
          </p>
        </>
      ),
    });
  }

  const pers = personalidad(p, d.meses.length);
  h.push({
    clave: "personalidad",
    color: 5,
    contenido: (
      <>
        <p className={`${titulo} entra`}>Tu personalidad del año</p>
        <p className="disco holo text-[clamp(3.2rem,14vw,6rem)] leading-[0.95] mt-4 entra-grande" style={{ animationDelay: "0.3s" }}>
          {pers.nombre}
        </p>
        <p className="mt-8 text-xl text-crema/90 entra" style={{ animationDelay: "1s" }}>
          {pers.texto}
        </p>
      </>
    ),
  });

  return h;
}

/** "Te anotaron el doble que en 2025" y variantes */
function comparar(ahora: number, antes: number, anioAntes: number) {
  if (!antes) return `En ${anioAntes} nadie te había anotado. Debut con todo.`;
  if (ahora === antes) return `Igual que en ${anioAntes}: ${antes}. Constancia.`;
  const r = ahora / antes;
  if (r >= 2) return `${r >= 3 ? `El ${Math.floor(r) === 3 ? "triple" : `x${Math.floor(r)}`}` : "El doble"} que en ${anioAntes} (${antes}). Te soltaste.`;
  if (r > 1) return `Más que en ${anioAntes} (${antes}). Vas para arriba.`;
  if (r <= 0.5) return `En ${anioAntes} fueron ${antes}. Te estás cuidando.`;
  return `Menos que en ${anioAntes} (${antes}). ¿Te portaste bien?`;
}

// Cuanto más larga la frase, más chica la letra (si no, se pisa con la barra de arriba)
function tamanoFrase(t: string) {
  const n = t.length;
  if (n <= 30) return "text-[clamp(2.4rem,10vw,4.6rem)]";
  if (n <= 60) return "text-[clamp(2rem,8vw,3.6rem)]";
  if (n <= 100) return "text-[clamp(1.6rem,6.2vw,2.8rem)]";
  if (n <= 160) return "text-[clamp(1.35rem,5vw,2.2rem)]";
  return "text-[clamp(1.1rem,4vw,1.7rem)]";
}

function Historias({
  d,
  admin,
}: {
  d: Required<Datos>;
  admin: { personas: { id: string; nombre: string }[]; id: string | null; setId: (id: string | null) => void; publicado: boolean } | null;
}) {
  const historias = useMemo(() => armar(d), [d]);
  const total = historias.length + 1; // + la tarjeta final
  const [i, setI] = useState(0);
  const [pausa, setPausa] = useState(false);
  const esFinal = i === total - 1;
  const color = esFinal ? 5 : historias[i].color;

  const siguiente = useCallback(() => setI((x) => Math.min(x + 1, total - 1)), [total]);
  const anterior = useCallback(() => setI((x) => Math.max(x - 1, 0)), []);

  useEffect(() => {
    if (esFinal || pausa) return;
    const t = setTimeout(siguiente, DURACION);
    return () => clearTimeout(t);
  }, [i, esFinal, pausa, siguiente]);

  useEffect(() => {
    if (esFinal) confetiGanador();
  }, [esFinal]);

  useEffect(() => {
    const tecla = (e: KeyboardEvent) => {
      if (e.key === "ArrowRight" || e.key === " ") siguiente();
      if (e.key === "ArrowLeft") anterior();
    };
    window.addEventListener("keydown", tecla);
    return () => window.removeEventListener("keydown", tecla);
  }, [siguiente, anterior]);

  return (
    <div
      className="fixed inset-0 overflow-hidden select-none transition-[background] duration-700"
      style={{
        background: `radial-gradient(90% 60% at 80% 10%, ${COLORES_ORGULLO[color]}66, transparent 60%),
                     radial-gradient(80% 60% at 10% 100%, ${COLORES_ORGULLO[(color + 2) % 6]}55, transparent 60%), #1b0a33`,
      }}
      onPointerDown={() => setPausa(true)}
      onPointerUp={() => setPausa(false)}
      onPointerLeave={() => setPausa(false)}
      onClick={(e) => {
        if (esFinal) return;
        const x = e.clientX / window.innerWidth;
        if (x < 0.3) anterior();
        else siguiente();
      }}
    >
      {/* Barras de progreso tipo historias */}
      <div className="absolute top-0 left-0 right-0 z-20 flex gap-1.5 p-3 max-w-xl mx-auto">
        {Array.from({ length: total }).map((_, k) => (
          <span key={k} className="flex-1 h-1 rounded-full bg-white/25 overflow-hidden">
            <span
              key={`${k}-${i}`}
              className="block h-full bg-crema"
              style={{
                width: k < i ? "100%" : k === i && !esFinal ? undefined : k === i ? "100%" : "0%",
                animation: k === i && !esFinal ? `progreso ${DURACION}ms linear forwards` : undefined,
                animationPlayState: pausa ? "paused" : "running",
              }}
            />
          </span>
        ))}
      </div>
      <div className="absolute top-6 left-0 right-0 z-20 flex justify-between items-center px-4 max-w-xl mx-auto">
        {/* En la tarjeta final el título ya está adentro de la tarjeta */}
        <span className={`disco holo text-lg ${esFinal ? "invisible" : ""}`}>Gay Awards {d.anio}</span>
        <Link href="/" className="text-sm text-crema/80 hover:text-crema px-2 py-1" onClick={(e) => e.stopPropagation()}>
          Cerrar ✕
        </Link>
      </div>

      {/* El contenido vive entre la barra de arriba y la ayuda de abajo; si no entra, se scrollea */}
      <div className={`absolute inset-x-0 top-16 z-10 overflow-y-auto ${esFinal ? "bottom-0" : "bottom-12"}`} key={i}>
        <div className="min-h-full max-w-xl mx-auto px-6 py-4 flex flex-col justify-center">
          {esFinal ? <Resumen d={d} admin={admin} onDeNuevo={() => setI(0)} /> : historias[i].contenido}
        </div>
      </div>

      {!esFinal && (
        <p className="absolute bottom-4 left-0 right-0 text-center text-xs text-crema/50 z-20">
          Tocá a la derecha para seguir, a la izquierda para volver. Mantené apretado para pausar.
        </p>
      )}
      <style>{`@keyframes progreso { from { width: 0% } to { width: 100% } }`}</style>
    </div>
  );
}

function Resumen({
  d,
  admin,
  onDeNuevo,
}: {
  d: Required<Datos>;
  admin: { personas: { id: string; nombre: string }[]; id: string | null; setId: (id: string | null) => void; publicado: boolean } | null;
  onDeNuevo: () => void;
}) {
  const p = d.persona!;
  const tarjeta = useRef<HTMLDivElement | null>(null);
  const [guardando, setGuardando] = useState(false);

  const filas: [string, string][] = [];
  const pers = personalidad(p, d.meses.length);
  if (p.anotado) filas.push(["Te anotaron", `${p.anotado} ${p.anotado === 1 ? "vez" : "veces"}`]);
  if (p.anoto) filas.push(["Anotaste", `${p.anoto} ${p.anoto === 1 ? "frase" : "frases"}`]);
  if (p.quien_mas && p.quien_mas.cantidad >= 2) filas.push(["Tu fan", p.quien_mas.nombre]);
  if (p.a_quien_mas) filas.push(["Tu víctima", p.a_quien_mas.nombre]);
  if (p.racha >= 2) filas.push(["Mejor racha", `${p.racha} seguidas`]);
  if (p.finalista) filas.push(["En la encuesta", `${p.finalista} ${p.finalista === 1 ? "vez" : "veces"}`]);
  if (d.meses.length) filas.push(["Meses ganados", String(d.meses.length)]);

  const guardar = async () => {
    if (!tarjeta.current) return;
    setGuardando(true);
    try {
      const url = await toPng(tarjeta.current, { pixelRatio: 3, cacheBust: true });
      const a = document.createElement("a");
      a.href = url;
      a.download = `mi-${d.anio}-gay-awards.png`;
      a.click();
    } catch {
      alert("No se pudo generar la imagen. Sacale una captura de pantalla.");
    } finally {
      setGuardando(false);
    }
  };

  return (
    <div onClick={(e) => e.stopPropagation()}>
      <div
        ref={tarjeta}
        className="relative rounded-[28px] overflow-hidden p-7 text-crema"
        style={{ background: "linear-gradient(160deg, #3a1a6b 0%, #2a1150 45%, #1b0a33 100%)" }}
      >
        <div className="franjas absolute right-0 top-0 bottom-0 w-3" aria-hidden>
          <span /><span /><span /><span /><span /><span />
        </div>
        <p className="disco holo text-2xl">Gay Awards {d.anio}</p>
        <p className="disco text-[clamp(2.6rem,12vw,4rem)] leading-none mt-3 break-words">{p.nombre}</p>
        <p className="mt-2 inline-block rounded-full bg-oro text-noche text-sm font-extrabold px-3 py-1">{pers.nombre}</p>
        {p.frase_top && (
          <p className={`mt-4 italic text-crema/90 line-clamp-4 ${p.frase_top.texto.length > 90 ? "text-base" : "text-lg"}`}>
            <Frase texto={p.frase_top.texto} comentario={false} />
          </p>
        )}
        <dl className="mt-6 grid grid-cols-2 gap-x-4 gap-y-3">
          {filas.map(([k, v], n) => (
            <div key={k}>
              <dt className="text-xs text-lila">{k}</dt>
              <dd className="text-xl font-extrabold" style={{ color: FRANJA_CLARA[n % 6] }}>
                {v}
              </dd>
            </div>
          ))}
        </dl>
      </div>
      <div className="mt-6 flex flex-wrap gap-3">
        <button className="btn btn-chicle" onClick={guardar} disabled={guardando}>
          {guardando ? "Generando…" : "Guardar imagen"}
        </button>
        <button className="btn btn-fantasma" onClick={onDeNuevo}>
          Ver de nuevo
        </button>
      </div>
      <p className="mt-4 text-sm text-lila">
        ¿La querés mostrar en el grupo? Escribí <code className="text-chicle">/tu_anio</code> en Discord y el bot la publica.
      </p>
      {admin && (
        <div className="mt-6 text-sm text-lila">
          {!admin.publicado && <p className="text-oro">Vista de admin: Tu año todavía no está publicado.</p>}
          <ElegirPersona personas={admin.personas} valor={admin.id} onCambiar={admin.setId} />
        </div>
      )}
    </div>
  );
}
