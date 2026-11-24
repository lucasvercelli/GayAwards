"use client";
import Link from "next/link";
import { useSession } from "next-auth/react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import confetti from "canvas-confetti";
import { Cargando, Marco } from "@/components/Marco";
import { Entrada } from "@/components/Entrada";
import { Aviso } from "@/components/Aviso";
import { COLORES_ORGULLO, FRANJA_CLARA, pedir } from "@/lib/cliente";
import type { CategoriaResultado, FilaResultado } from "@/lib/datos";
import { despertarAudio, fanfarria, platillo, redoble, tin, whoosh } from "@/lib/sonidos";
import { callar, hablar, hayVoz } from "@/lib/voz";
import { fraseEnUnaLinea } from "@/lib/frase";
import dynamic from "next/dynamic";

// three.js solo en el navegador
const Trofeo3D = dynamic(() => import("@/components/Trofeo3D").then((m) => m.Trofeo3D), {
  ssr: false,
  loading: () => <div className="w-full h-full grid place-items-center text-[13vh]" aria-hidden>🏆</div>,
});
import { Frase } from "@/components/Frase";
import { Captura } from "@/components/Captura";
import { esFraseNominado } from "@/lib/frase";

type Datos = { publicados: boolean; votantes?: number; anio?: number; categorias?: CategoriaResultado[] };

type Apertura = {
  anio: number;
  mensajes: number | null;
  frases: number;
  dialogos: number | null;
  personas: number;
  capturas: number;
  putoms: number;
  porMes: number[] | null;
  porHora: number[] | null;
};

type Paso =
  | { tipo: "intro" }
  | { tipo: "numeros" | "meses" }
  | { tipo: "categoria" | "nominados" | "revelacion" | "resultados"; cat: CategoriaResultado; n: number }
  | { tipo: "final" };

type Fase = "" | "suspenso" | "ganador";

const DURACION_RULETA = 4.6; // segundos de redoble

const sinMovimiento = () => typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

export default function Pantalla() {
  const { data, status } = useSession();
  if (status === "loading") return <Cargando />;
  if (status === "unauthenticated") return <Entrada />;
  if (!data?.user?.esAdmin) {
    return (
      <Marco>
        <Aviso
          titulo="El modo pantalla es para los admins"
          texto="Lo maneja quien presenta la gala. Vos podés ver los resultados en la página de la gala cuando se publiquen."
          accion={<Link href="/gala" className="btn btn-fantasma">Ir a la gala</Link>}
        />
      </Marco>
    );
  }
  return <Show />;
}

function Show() {
  const [datos, setDatos] = useState<Datos | null>(null);
  const [apertura, setApertura] = useState<Apertura | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    pedir<Datos>("/api/resultados").then(setDatos).catch((e) => setError(e.message));
    // Los números del año para abrir: si no hay, la gala arranca directo con los premios
    pedir<Apertura>("/api/gala/apertura").then(setApertura).catch(() => {});
  }, []);

  if (error) return <Marco><Aviso titulo="No se pudo cargar la gala" texto={error} /></Marco>;
  if (!datos) return <Cargando texto="Prendiendo las luces…" />;
  const cats = (datos.categorias ?? []).filter((c) => c.resultados.length > 0);
  if (!cats.length) {
    return (
      <Marco>
        <Aviso titulo="No hay nada para revelar" texto="Ninguna categoría tiene nominados o datos todavía." />
      </Marco>
    );
  }
  return <Escenario cats={cats} anio={datos.anio ?? new Date().getFullYear()} apertura={apertura} />;
}

function armarPasos(cats: CategoriaResultado[], apertura: Apertura | null): Paso[] {
  const pasos: Paso[] = [{ tipo: "intro" }];
  if (apertura) pasos.push({ tipo: "numeros" });
  if (apertura?.porMes) pasos.push({ tipo: "meses" });
  cats.forEach((cat, n) => {
    pasos.push({ tipo: "categoria", cat, n }, { tipo: "nominados", cat, n }, { tipo: "revelacion", cat, n });
    const tieneBarras = cat.tipo === "automatica" || (cat.tipo === "votacion" && cat.totalVotos > 0);
    if (tieneBarras && cat.resultados.length > 1) pasos.push({ tipo: "resultados", cat, n });
  });
  pasos.push({ tipo: "final" });
  return pasos;
}

const CLAVE_GUARDADA = "gala-pantalla-paso";

function Escenario({ cats, anio, apertura }: { cats: CategoriaResultado[]; anio: number; apertura: Apertura | null }) {
  const pasos = useMemo(() => armarPasos(cats, apertura), [cats, apertura]);
  const [i, setI] = useState(() => {
    try {
      const g = JSON.parse(localStorage.getItem(CLAVE_GUARDADA) ?? "null") as { anio: number; i: number } | null;
      if (g && g.anio === anio && g.i < pasos.length) return g.i;
    } catch {
      /* sin almacenamiento */
    }
    return 0;
  });
  const [sonido, setSonido] = useState(true);
  // Leer las frases en voz alta: apagado salvo que lo prendan (se recuerda en esta compu)
  const [voz, setVoz] = useState(() => {
    try {
      return localStorage.getItem("gala-voz") === "1";
    } catch {
      return false;
    }
  });
  const cambiarVoz = useCallback(() => {
    setVoz((v) => {
      try {
        localStorage.setItem("gala-voz", v ? "0" : "1");
      } catch {
        /* sin almacenamiento */
      }
      if (v) callar();
      return !v;
    });
  }, []);
  const leer = sonido && voz;
  const [cursor, setCursor] = useState(true);
  const [fase, setFase] = useState<Fase>("");
  const revelacion = useRef<{ fase: "espera" | "girando" | "ganador"; iniciar: () => void; saltar: () => void } | null>(null);
  const timerCursor = useRef<ReturnType<typeof setTimeout> | null>(null);

  const paso = pasos[i];
  const n = "cat" in paso ? paso.n : -1;
  const color = n >= 0 ? COLORES_ORGULLO[n % 6] : "#ff4fcb";
  const claro = n >= 0 ? FRANJA_CLARA[n % 6] : "#ff9ad5";

  useEffect(() => {
    try {
      localStorage.setItem(CLAVE_GUARDADA, JSON.stringify({ anio, i }));
    } catch {
      /* sin almacenamiento */
    }
  }, [anio, i]);

  // Sonido al entrar a cada categoría
  useEffect(() => {
    confetti.reset(); // cada pantalla arranca limpia
    if (paso.tipo === "categoria" && sonido) whoosh();
    return () => callar(); // al cambiar de pantalla se corta lo que se estaba leyendo
  }, [i, paso.tipo, sonido]);

  // Los controles se esconden solos a los 3 segundos
  useEffect(() => {
    timerCursor.current = setTimeout(() => setCursor(false), 3000);
    return () => {
      if (timerCursor.current) clearTimeout(timerCursor.current);
    };
  }, []);

  const siguiente = useCallback(() => {
    despertarAudio();
    const r = revelacion.current;
    if (paso.tipo === "revelacion" && r) {
      if (r.fase === "espera") return r.iniciar();
      if (r.fase === "girando") return r.saltar();
    }
    setI((x) => Math.min(x + 1, pasos.length - 1));
  }, [paso.tipo, pasos.length]);

  const anterior = useCallback(() => setI((x) => Math.max(x - 1, 0)), []);

  const pantallaCompleta = useCallback(() => {
    if (document.fullscreenElement) void document.exitFullscreen();
    else void document.documentElement.requestFullscreen?.().catch(() => {});
  }, []);

  useEffect(() => {
    const tecla = (e: KeyboardEvent) => {
      setCursor(false);
      if (["ArrowRight", " ", "Enter", "PageDown"].includes(e.key)) {
        e.preventDefault();
        siguiente();
      } else if (["ArrowLeft", "PageUp", "Backspace"].includes(e.key)) {
        e.preventDefault();
        anterior();
      } else if (e.key === "f" || e.key === "F") pantallaCompleta();
      else if (e.key === "m" || e.key === "M") setSonido((s) => !s);
      else if (e.key === "v" || e.key === "V") cambiarVoz();
      else if (e.key === "Home") setI(0);
      else if (e.key === "End") setI(pasos.length - 1);
    };
    window.addEventListener("keydown", tecla);
    return () => window.removeEventListener("keydown", tecla);
  }, [siguiente, anterior, pantallaCompleta, pasos.length, cambiarVoz]);

  const moverMouse = () => {
    setCursor(true);
    if (timerCursor.current) clearTimeout(timerCursor.current);
    timerCursor.current = setTimeout(() => setCursor(false), 2500);
  };

  return (
    <div
      className={`escenario ${cursor ? "con-cursor" : ""}`}
      data-fase={paso.tipo === "revelacion" ? fase : ""}
      style={{ "--acento": color, "--acento-claro": claro } as React.CSSProperties}
      onMouseMove={moverMouse}
      onClick={siguiente}
    >
      <div className="reflector izq" aria-hidden />
      <div className="reflector der" aria-hidden />
      <Brillos />

      <main className="absolute inset-0 flex items-center justify-center px-[6vw] py-[8vh]" key={i}>
        {paso.tipo === "intro" && <Intro anio={anio} total={cats.length} />}
        {paso.tipo === "numeros" && apertura && <Numeros a={apertura} sonido={sonido} />}
        {paso.tipo === "meses" && apertura?.porMes && <Meses a={apertura} porMes={apertura.porMes} sonido={sonido} />}
        {paso.tipo === "categoria" && <Categoria cat={paso.cat} n={paso.n} total={cats.length} claro={claro} />}
        {paso.tipo === "nominados" && <Nominados cat={paso.cat} claro={claro} sonido={sonido} leer={leer} />}
        {paso.tipo === "revelacion" && (
          <Revelacion cat={paso.cat} anio={anio} claro={claro} sonido={sonido} leer={leer} controlRef={revelacion} onFase={setFase} />
        )}
        {paso.tipo === "resultados" && <Resultados cat={paso.cat} claro={claro} />}
        {paso.tipo === "final" && <Final cats={cats} anio={anio} sonido={sonido} />}
      </main>

      {paso.tipo === "categoria" && (
        <div className="cortina" aria-hidden key={`cortina-${i}`}>
          <span /><span /><span /><span /><span /><span />
        </div>
      )}

      <Controles
        visible={cursor}
        pasos={pasos}
        i={i}
        cats={cats}
        sonido={sonido}
        onSonido={() => setSonido((s) => !s)}
        voz={voz}
        onVoz={cambiarVoz}
        onIr={setI}
        onAnterior={anterior}
        onSiguiente={siguiente}
        onPantallaCompleta={pantallaCompleta}
      />
    </div>
  );
}

/* ---------------- Fondo: brillos flotando ---------------- */
function Brillos() {
  const ref = useRef<HTMLCanvasElement | null>(null);
  useEffect(() => {
    const cv = ref.current;
    if (!cv) return;
    const c = cv.getContext("2d");
    if (!c) return;
    let ancho = 0;
    let alto = 0;
    const ajustar = () => {
      ancho = cv.width = window.innerWidth * devicePixelRatio;
      alto = cv.height = window.innerHeight * devicePixelRatio;
    };
    ajustar();
    window.addEventListener("resize", ajustar);
    const colores = ["#ffffff", "#ffd76a", "#ff9ad5", "#9dffcf", "#8fc7ff"];
    const ps = Array.from({ length: 110 }, () => ({
      x: Math.random(),
      y: Math.random(),
      r: 0.6 + Math.random() * 1.8,
      v: 0.00008 + Math.random() * 0.00025,
      f: Math.random() * Math.PI * 2,
      col: colores[Math.floor(Math.random() * colores.length)],
    }));
    const quieto = sinMovimiento();
    let raf = 0;
    const dibujar = (t: number) => {
      c.clearRect(0, 0, ancho, alto);
      for (const p of ps) {
        if (!quieto) {
          p.y -= p.v;
          if (p.y < -0.02) {
            p.y = 1.02;
            p.x = Math.random();
          }
        }
        const brillo = 0.25 + 0.75 * Math.abs(Math.sin(t / 900 + p.f));
        c.globalAlpha = brillo * 0.8;
        c.fillStyle = p.col;
        c.beginPath();
        c.arc(p.x * ancho, p.y * alto, p.r * devicePixelRatio, 0, Math.PI * 2);
        c.fill();
      }
      if (!quieto) raf = requestAnimationFrame(dibujar);
    };
    raf = requestAnimationFrame(dibujar);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", ajustar);
    };
  }, []);
  return <canvas ref={ref} className="absolute inset-0 w-full h-full pointer-events-none" aria-hidden />;
}

/* ---------------- Intro ---------------- */
function Intro({ anio, total }: { anio: number; total: number }) {
  return (
    <div className="text-center">
      <div className="franjas barrido mx-auto h-[1.4vh] w-[40vw] rounded-full overflow-hidden mb-[5vh]" aria-hidden>
        <span /><span /><span /><span /><span /><span />
      </div>
      <p className="entra text-[2.6vh] tracking-[0.3em] text-lila" style={{ animationDelay: "0.3s" }}>
        EDICIÓN {anio}
      </p>
      <h1 className="entra-grande disco holo text-[min(22vw,30vh)] leading-[0.9] mt-[2vh]" style={{ animationDelay: "0.5s" }}>
        Gay
        <br />
        Awards
      </h1>
      <p className="entra mt-[5vh] text-[3.4vh] text-crema/90" style={{ animationDelay: "1.1s" }}>
        Esta noche se entregan {total} premios.
      </p>
      <p className="entra latido mt-[6vh] text-[2vh] text-lila" style={{ animationDelay: "2s" }}>
        Tocá → o hacé click para empezar
      </p>
    </div>
  );
}

/* ---------------- Apertura: el año en números ---------------- */
function Contador({ hasta, demora }: { hasta: number; demora: number }) {
  const [n, setN] = useState(0);
  useEffect(() => {
    if (sinMovimiento()) {
      const t = setTimeout(() => setN(hasta), 0);
      return () => clearTimeout(t);
    }
    let raf = 0;
    const dura = 1600;
    const t = setTimeout(() => {
      const inicio = performance.now();
      const paso = (ahora: number) => {
        const x = Math.min(1, (ahora - inicio) / dura);
        setN(Math.round(hasta * (1 - Math.pow(1 - x, 3))));
        if (x < 1) raf = requestAnimationFrame(paso);
      };
      raf = requestAnimationFrame(paso);
    }, demora * 1000);
    return () => {
      clearTimeout(t);
      cancelAnimationFrame(raf);
    };
  }, [hasta, demora]);
  return <>{n.toLocaleString("es-AR")}</>;
}

function Numeros({ a, sonido }: { a: Apertura; sonido: boolean }) {
  const datos = [
    a.mensajes !== null && { n: a.mensajes, texto: "mensajes en el canal" },
    { n: a.frases, texto: "frases anotadas" },
    { n: a.personas, texto: a.personas === 1 ? "persona anotada" : "personas anotadas" },
    a.capturas > 0 ? { n: a.capturas, texto: "capturas" } : { n: a.putoms, texto: "meses con ganadora" },
  ].filter(Boolean) as { n: number; texto: string }[];

  useEffect(() => {
    if (!sonido) return;
    const ts = datos.map((_, k) => setTimeout(() => tin(k * 2), (0.9 + k * 0.45) * 1000));
    return () => ts.forEach(clearTimeout);
  }, [datos.length, sonido]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div className="w-full max-w-[86vw] text-center">
      <p className="entra text-[2.6vh] tracking-[0.3em] text-lila">ANTES DE EMPEZAR</p>
      <h2 className="entra-grande disco holo text-[min(9vw,13vh)] leading-none mt-[1.5vh]" style={{ animationDelay: "0.2s" }}>
        {a.anio} en el canal
      </h2>
      <ul className="mt-[7vh] grid gap-[2.5vw]" style={{ gridTemplateColumns: `repeat(${datos.length}, minmax(0, 1fr))` }}>
        {datos.map((d, k) => (
          <li
            key={d.texto}
            className="entra rounded-[3vh] bg-white/[0.06] border border-white/10 py-[5vh] px-[1vw]"
            style={{ animationDelay: `${0.8 + k * 0.45}s` }}
          >
            <p className="disco text-[min(7vw,13vh)] leading-none tabular-nums" style={{ color: FRANJA_CLARA[(k * 2) % 6] }}>
              <Contador hasta={d.n} demora={0.8 + k * 0.45} />
            </p>
            <p className="mt-[2vh] text-[2.8vh] text-crema/85">{d.texto}</p>
          </li>
        ))}
      </ul>
      {a.dialogos ? (
        <p className="entra mt-[6vh] text-[2.8vh] text-crema/80" style={{ animationDelay: `${0.8 + datos.length * 0.45 + 0.6}s` }}>
          De esas frases, {a.dialogos} fueron diálogos entre dos o más. 🫦
        </p>
      ) : null}
    </div>
  );
}

const INICIALES = ["E", "F", "M", "A", "M", "J", "J", "A", "S", "O", "N", "D"];
const MESES_LARGOS = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];

function horaLinda(h: number) {
  if (h === 0) return "a la medianoche";
  if (h === 12) return "al mediodía";
  const momento = h < 6 ? "de la madrugada" : h < 12 ? "de la mañana" : h < 20 ? "de la tarde" : "de la noche";
  return `a las ${h > 12 ? h - 12 : h} ${momento}`;
}

function Meses({ a, porMes, sonido }: { a: Apertura; porMes: number[]; sonido: boolean }) {
  const max = Math.max(...porMes, 1);
  const top = porMes.indexOf(Math.max(...porMes));
  const hora = a.porHora ? a.porHora.indexOf(Math.max(...a.porHora)) : -1;
  const finBarras = 0.6 + 12 * 0.08 + 0.6;

  useEffect(() => {
    if (!sonido) return;
    const t = setTimeout(platillo, (finBarras + 0.3) * 1000);
    return () => clearTimeout(t);
  }, [sonido, finBarras]);

  return (
    <div className="w-full max-w-[80vw] flex flex-col items-center text-center">
      <h2 className="entra text-[4vh] text-crema/90">Las frases, mes por mes</h2>
      <div className="mt-[5vh] w-full h-[40vh] flex items-end gap-[1.2vw]" aria-hidden>
        {porMes.map((n, k) => (
          <div key={k} className="flex-1 h-full flex flex-col justify-end items-center gap-[1vh]">
            <span
              className={`entra text-[2.4vh] tabular-nums ${k === top ? "text-oro font-extrabold" : "text-crema/70"}`}
              style={{ animationDelay: `${0.9 + k * 0.08}s` }}
            >
              {n || ""}
            </span>
            <div
              className="barra-subir w-full rounded-t-[1.2vh]"
              style={{
                height: `${Math.max((n / max) * 100, n ? 3 : 0.8)}%`,
                animationDelay: `${0.6 + k * 0.08}s`,
                background:
                  k === top
                    ? "linear-gradient(180deg, #ffe08a, #e0a800)"
                    : `linear-gradient(180deg, ${FRANJA_CLARA[k % 6]}, ${COLORES_ORGULLO[k % 6]})`,
                opacity: k === top ? 1 : 0.55,
                boxShadow: k === top ? "0 0 4vh rgba(255, 210, 80, .45)" : undefined,
              }}
            />
            <span className={`text-[2.4vh] font-bold ${k === top ? "text-oro" : "text-lila"}`}>{INICIALES[k]}</span>
          </div>
        ))}
      </div>
      <p className="sr-only">
        {porMes.map((n, k) => `${MESES_LARGOS[k]}: ${n}`).join(", ")}
      </p>
      <p className="entra-grande mt-[5vh] text-[4.4vh] text-crema" style={{ animationDelay: `${finBarras + 0.3}s` }}>
        El mes más gay fue <span className="disco oro-brillo text-[7vh] align-middle ml-[0.6vw]">{MESES_LARGOS[top]}</span>, con{" "}
        {porMes[top]} frases.
      </p>
      {hora >= 0 && (
        <p className="entra mt-[2.5vh] text-[3vh] text-crema/80" style={{ animationDelay: `${finBarras + 1.3}s` }}>
          Y la hora más peligrosa: {horaLinda(hora)}. 🌙
        </p>
      )}
    </div>
  );
}

/* ---------------- Presentación de la categoría ---------------- */
const TIPO_TEXTO: Record<string, string> = {
  votacion: "La votó todo el grupo",
  jurado: "La eligió el jurado",
  automatica: "Según los datos del canal",
};

function Categoria({ cat, n, total, claro }: { cat: CategoriaResultado; n: number; total: number; claro: string }) {
  return (
    <div className="text-center max-w-[85vw]">
      <p className="entra text-[2.4vh] text-lila" style={{ animationDelay: "0.7s" }}>
        Premio {n + 1} de {total}
      </p>
      <div className="entra-grande text-[16vh] leading-none mt-[3vh]" style={{ animationDelay: "0.8s" }} aria-hidden>
        <span className="inline-block flota">{cat.emoji}</span>
      </div>
      <h2
        className="entra-grande disco text-[min(11vw,17vh)] leading-[0.95] mt-[3vh]"
        style={{ animationDelay: "0.95s", color: claro, textShadow: "0 0.6vh 0 rgba(0,0,0,.45)" }}
      >
        {cat.titulo}
      </h2>
      {cat.descripcion && (
        <p className="entra mt-[4vh] text-[3.6vh] text-crema/90 max-w-[60vw] mx-auto leading-snug" style={{ animationDelay: "1.4s" }}>
          {cat.descripcion}
        </p>
      )}
      <p
        className="entra inline-block mt-[4vh] text-[2.2vh] rounded-full px-[1.6vh] py-[0.6vh] border"
        style={{ animationDelay: "1.7s", borderColor: claro, color: claro }}
      >
        {TIPO_TEXTO[cat.tipo] ?? ""}
      </p>
    </div>
  );
}

/* ---------------- Nominados ---------------- */
function esFrase(f: FilaResultado) {
  return esFraseNominado(f);
}

// En los nominados no se muestran datos (cantidades, rachas): si no, se sabe quién gana antes del sobre.
// Sí se muestran las frases y lo que escribieron a mano para las categorías de votación y jurado.
function descripcionSinSpoiler(f: FilaResultado) {
  return esFrase(f) ? f.descripcion : "";
}

function Nominados({ cat, claro, sonido, leer }: { cat: CategoriaResultado; claro: string; sonido: boolean; leer: boolean }) {
  const lista = cat.resultados;
  const cantidad = lista.length;
  // El orden de aparición no delata al ganador
  const orden = useMemo(() => [...lista].sort((a, b) => a.nombre.localeCompare(b.nombre)), [lista]);
  const paso = cantidad > 8 ? 0.22 : 0.5;

  useEffect(() => {
    if (!sonido) return;
    const ts = orden.map((_, k) => setTimeout(() => tin(k), (0.6 + k * paso) * 1000));
    return () => ts.forEach(clearTimeout);
  }, [orden, paso, sonido]);

  // Con "Leer frases" prendido, cuando terminan de aparecer se lee cada frase
  useEffect(() => {
    if (!leer) return;
    const conFrase = orden.filter((f) => esFrase(f));
    if (!conFrase.length) return;
    const t = setTimeout(
      () => hablar(conFrase.map((f) => `${f.nombre}: ${fraseEnUnaLinea(f.descripcion).replace(/ \/ /g, ". ")}`)),
      (0.9 + orden.length * paso) * 1000
    );
    return () => clearTimeout(t);
  }, [leer, orden, paso]);

  // Categoría de capturas (la mayoría con imagen): la imagen es lo que importa, va grande y siempre
  const deCapturas = cantidad > 0 && lista.filter((f) => f.imagen).length * 2 >= cantidad;
  const columnas = deCapturas
    ? cantidad <= 4 ? cantidad : cantidad <= 6 ? 3 : cantidad <= 8 ? 4 : 6
    : cantidad <= 3 ? cantidad : cantidad === 4 ? 2 : cantidad <= 6 ? 3 : cantidad <= 12 ? 4 : 5;
  const filas = Math.ceil(cantidad / Math.max(columnas, 1));
  const altoCaptura = filas <= 1 ? 44 : filas === 2 ? 27 : filas === 3 ? 15 : 10; // en vh
  const compacto = cantidad > 8;

  return (
    <div className="w-full max-w-[88vw]">
      <h2 className="entra disco text-[7vh] text-center mb-[5vh]" style={{ color: claro }}>
        Los nominados son…
      </h2>
      {/* Filas centradas: si la última queda incompleta, no se va para un costado */}
      <ul className="flex flex-wrap justify-center gap-[2.4vh]">
        {orden.map((f, k) => (
          <li
            key={f.id}
            className={`entra rounded-[3vh] bg-white/[0.06] border border-white/10 backdrop-blur-sm flex flex-col ${deCapturas ? "p-[1.4vh] gap-[1vh]" : "p-[2.6vh] gap-[1.4vh]"}`}
            style={{ animationDelay: `${0.6 + k * paso}s`, flexBasis: `calc(${100 / columnas}% - 2.4vh)` }}
          >
            {f.imagen && deCapturas ? (
              <div style={{ height: `${altoCaptura}vh` }}>
                <Captura src={f.imagen} alt={`Captura de ${f.nombre}`} className="w-full h-full rounded-[2vh]" />
              </div>
            ) : (
              f.imagen &&
              !compacto && <Captura src={f.imagen} alt={`Captura de ${f.nombre}`} className="w-full h-[22vh] rounded-[2vh]" />
            )}
            <p
              className={`font-extrabold leading-tight ${deCapturas ? "text-[3vh] text-center" : compacto ? "text-[3vh]" : "text-[4.2vh]"}`}
              style={{ color: claro }}
            >
              {f.nombre}
            </p>
            {!deCapturas && descripcionSinSpoiler(f) && (
              <p className={`text-crema/90 leading-snug ${compacto ? "text-[2.1vh] line-clamp-2" : "text-[2.9vh] line-clamp-3"}`}>
                {esFrase(f) ? <Frase texto={f.descripcion} comentario={false} /> : f.descripcion}
              </p>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}

/* ---------------- La revelación ---------------- */
function celebrar() {
  if (sinMovimiento()) return;
  const colores = ["#e40303", "#ff8c00", "#ffed00", "#008026", "#24408e", "#732982", "#ffd76a", "#ffffff"];
  confetti({ particleCount: 220, spread: 110, startVelocity: 55, origin: { x: 0.5, y: 0.55 }, colors: colores, zIndex: 9999, scalar: 1.3 });
  const fin = Date.now() + 3200;
  (function lluvia() {
    confetti({ particleCount: 7, angle: 60, spread: 65, startVelocity: 70, origin: { x: 0, y: 0.9 }, colors: colores, zIndex: 9999, scalar: 1.2 });
    confetti({ particleCount: 7, angle: 120, spread: 65, startVelocity: 70, origin: { x: 1, y: 0.9 }, colors: colores, zIndex: 9999, scalar: 1.2 });
    if (Date.now() < fin) requestAnimationFrame(lluvia);
  })();
  setTimeout(() => {
    confetti({ particleCount: 120, spread: 160, startVelocity: 35, origin: { x: 0.5, y: 0.2 }, colors: ["#ffd76a", "#fff6c9", "#ffc93c"], zIndex: 9999, shapes: ["star"], scalar: 1.6 });
  }, 700);
}

function Revelacion({
  cat,
  claro,
  sonido,
  leer,
  controlRef,
  onFase,
  anio,
}: {
  cat: CategoriaResultado;
  anio: number;
  claro: string;
  sonido: boolean;
  leer: boolean;
  controlRef: React.MutableRefObject<{ fase: "espera" | "girando" | "ganador"; iniciar: () => void; saltar: () => void } | null>;
  onFase: (f: Fase) => void;
}) {
  const ganadores = useMemo(() => cat.resultados.filter((r) => r.ganador), [cat.resultados]);
  const [fase, setFaseLocal] = useState<"espera" | "girando" | "ganador">("espera");
  const [nombre, setNombre] = useState("");
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const cortarRedoble = useRef<() => void>(() => {});

  const terminar = useCallback(() => {
    timers.current.forEach(clearTimeout);
    timers.current = [];
    cortarRedoble.current();
    setFaseLocal("ganador");
    onFase("ganador");
    if (sonido) {
      platillo();
      setTimeout(fanfarria, 250);
    }
    celebrar();
    const conFrase = ganadores.filter((g) => esFrase(g));
    if (leer && conFrase.length) {
      hablar(
        conFrase.map((g) => `${g.nombre}: ${fraseEnUnaLinea(g.descripcion).replace(/ \/ /g, ". ")}`),
        { pausa: 1800 }
      );
    }
  }, [onFase, sonido, leer, ganadores]);

  const iniciar = useCallback(() => {
    if (!ganadores.length) {
      setFaseLocal("ganador");
      return;
    }
    if (sinMovimiento()) return terminar();
    setFaseLocal("girando");
    onFase("suspenso");
    if (sonido) cortarRedoble.current = redoble(DURACION_RULETA);
    const nombres = cat.resultados.map((r) => r.nombre);
    // la ruleta arranca rápido y va frenando hasta caer en el ganador
    let t = 0;
    let espera = 55;
    let k = Math.floor(Math.random() * nombres.length);
    while (t + espera < DURACION_RULETA * 1000) {
      const nombreK = nombres[k++ % nombres.length];
      timers.current.push(setTimeout(() => setNombre(nombreK), t));
      t += espera;
      espera *= 1.075;
    }
    timers.current.push(setTimeout(terminar, DURACION_RULETA * 1000));
  }, [cat.resultados, ganadores.length, onFase, sonido, terminar]);

  useEffect(() => {
    controlRef.current = { fase, iniciar, saltar: terminar };
  }, [controlRef, fase, iniciar, terminar]);

  useEffect(() => {
    onFase(""); // arranca con las luces normales
    const ts = timers;
    const corte = cortarRedoble;
    return () => {
      ts.current.forEach(clearTimeout);
      corte.current();
      controlRef.current = null;
    };
  }, [controlRef, onFase]);

  const empate = ganadores.length > 1;
  const muchos = ganadores.length > 2;
  const colsEmpate = ganadores.length <= 3 ? ganadores.length : ganadores.length === 4 ? 2 : ganadores.length <= 6 ? 3 : 4;

  return (
    <div className="relative w-full h-full flex flex-col items-center justify-center text-center">
      {fase === "ganador" && ganadores.length > 0 && <div className="rayos" aria-hidden />}
      {fase === "ganador" && ganadores.length > 0 && <div className="flash" aria-hidden />}

      <p className="relative entra disco text-[5vh] mb-[3vh]" style={{ color: claro }}>
        <span className="mr-[1.5vh]" aria-hidden>{cat.emoji}</span>
        {cat.titulo}
      </p>

      {fase === "espera" && (
        <div className="relative">
          <p className="entra disco text-[min(9vw,14vh)] text-crema leading-tight">Y el premio es para…</p>
          <p className="entra latido mt-[6vh] text-[2vh] text-lila" style={{ animationDelay: "0.8s" }}>
            Tocá → para el redoble
          </p>
        </div>
      )}

      {fase === "girando" && (
        <p className="relative disco ruleta-nombre text-[min(10vw,16vh)] leading-tight text-crema max-w-[85vw]" aria-live="off">
          {nombre}
        </p>
      )}

      {fase === "ganador" && ganadores.length === 0 && (
        <p className="relative disco text-[8vh] text-crema">
          {cat.tipo === "jurado" ? "El jurado todavía no eligió ganador." : "Nadie votó en esta categoría."}
        </p>
      )}

      {fase === "ganador" && ganadores.length > 0 && (
        <div className="relative flex flex-col items-center" aria-live="polite">
          {!empate && !ganadores[0].imagen ? (
            // El trofeo 3D con el nombre grabado, que cae y gira
            <div className="cae w-[42vh] h-[30vh] -mb-[1vh]">
              <Trofeo3D nombre={ganadores[0].nombre} premio={cat.titulo} anio={anio} zoom={1.15} className="w-full h-full" />
            </div>
          ) : (
            <div
              className={`cae leading-none ${muchos || (!empate && ganadores[0].imagen) ? "text-[7vh] mb-[1vh]" : "text-[13vh] mb-[2vh]"}`}
              aria-hidden
            >
              {empate ? "🤝" : "🏆"}
            </div>
          )}
          {empate && (
            <p className="entra text-[3.4vh] font-bold text-oro mb-[2.5vh]">
              ¡Empate{muchos ? ` entre ${ganadores.length}` : ""}!
            </p>
          )}
          {empate ? (
            <ul className="flex flex-wrap justify-center items-start gap-x-[4vw] gap-y-[3vh] w-[88vw] max-h-[52vh]">
              {ganadores.map((g, k) => (
                <li
                  key={g.id}
                  className="entra-grande min-w-0"
                  style={{ animationDelay: `${0.15 + k * 0.15}s`, flexBasis: `calc(${100 / colsEmpate}% - 4vw)` }}
                >
                  {g.imagen && (
                    <Captura
                      src={g.imagen}
                      alt={`Captura de ${g.nombre}`}
                      className={`w-full rounded-[2vh] mb-[2vh] shadow-2xl ring-2 ring-oro/60 ${muchos ? "h-[14vh]" : "h-[26vh]"}`}
                    />
                  )}
                  <p
                    className={`disco oro-brillo leading-[1] break-words ${
                      ganadores.length <= 2
                        ? "text-[min(7vw,11vh)]"
                        : ganadores.length <= 4
                          ? "text-[min(5.5vw,8.5vh)]"
                          : "text-[min(3.8vw,6vh)]"
                    }`}
                  >
                    {g.nombre}
                  </p>
                  {!muchos && g.descripcion && !g.imagen && (
                    <p className="mt-[2vh] text-crema leading-snug text-[2.8vh] line-clamp-4">
                      {esFrase(g) ? <Frase texto={g.descripcion} /> : g.descripcion}
                    </p>
                  )}
                </li>
              ))}
            </ul>
          ) : (
            ganadores.map((g) => (
              <div key={g.id} className="entra-grande max-w-[80vw]" style={{ animationDelay: "0.15s" }}>
                {g.imagen && (
                  <Captura
                    src={g.imagen}
                    alt={`Captura ganadora de ${g.nombre}`}
                    className="mx-auto h-[46vh] w-[min(80vw,61vh)] rounded-[2.5vh] mb-[3vh] shadow-2xl ring-4 ring-oro/70"
                  />
                )}
                <p className={`disco oro-brillo leading-[0.95] break-words ${g.imagen ? "text-[min(9vw,12vh)]" : "text-[min(13vw,20vh)]"}`}>
                  {g.nombre}
                </p>
                {g.descripcion && !g.imagen && (
                  <p
                    className={`mt-[3vh] text-crema leading-snug mx-auto ${
                      g.descripcion.length > 70 ? "text-[3.4vh] max-w-[60vw]" : "text-[4.6vh] max-w-[70vw]"
                    }`}
                  >
                    {esFrase(g) ? <Frase texto={g.descripcion} /> : g.descripcion}
                  </p>
                )}
              </div>
            ))
          )}
          <p className="entra mt-[4vh] text-[2.6vh] text-lila" style={{ animationDelay: "0.9s" }}>
            {cat.tipo === "jurado"
              ? "Elegido por el jurado"
              : cat.tipo === "automatica"
                ? ganadores[0].detalle
                : `${ganadores[0].votos} ${ganadores[0].votos === 1 ? "voto" : "votos"} (${ganadores[0].porcentaje}%)`}
          </p>
        </div>
      )}
    </div>
  );
}

/* ---------------- Resultados con barras ---------------- */
function Resultados({ cat, claro }: { cat: CategoriaResultado; claro: string }) {
  const filas = cat.resultados.slice(0, 8);
  return (
    <div className="w-full max-w-[75vw]">
      <h2 className="entra disco text-[6vh] mb-[5vh]" style={{ color: claro }}>
        {cat.titulo}: así quedó
      </h2>
      <ul className="space-y-[2.6vh]">
        {filas.map((f, k) => (
          <li key={f.id} className="entra" style={{ animationDelay: `${0.2 + k * 0.15}s` }}>
            <div className="flex justify-between items-center gap-[2vw] mb-[1vh]">
              {/* Con miniatura o frase: hay varias capturas o frases de la misma persona */}
              {f.imagen && <Captura src={f.imagen} alt="" className="w-[9vh] h-[6vh] rounded-[1vh] shrink-0" />}
              <span className={`text-[3.4vh] font-extrabold truncate min-w-0 mr-auto ${f.ganador ? "text-oro" : "text-crema"}`}>
                {f.ganador && "👑 "}
                {f.nombre}
                {esFrase(f) && <span className="font-semibold text-crema/75">: {fraseEnUnaLinea(f.descripcion)}</span>}
              </span>
              <span className="text-[2.8vh] text-lila shrink-0">
                {cat.tipo === "automatica" ? f.detalle : `${f.votos} (${f.porcentaje}%)`}
              </span>
            </div>
            <div className="h-[2.2vh] rounded-full bg-white/10 overflow-hidden">
              <div
                className="h-full rounded-full barra-crecer"
                style={{
                  width: `${f.votos ? Math.max(f.porcentaje, 2) : 0}%`,
                  background: f.ganador ? "linear-gradient(90deg,#b8860b,#ffd76a,#ffc93c)" : COLORES_ORGULLO[(k + 1) % 6],
                  animationDelay: `${0.4 + k * 0.15}s`,
                }}
              />
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}

/* ---------------- Cierre ---------------- */
function juntar(nombres: string[]) {
  return nombres.length <= 1 ? nombres.join("") : `${nombres.slice(0, -1).join(", ")} y ${nombres.at(-1)}`;
}

function Final({ cats, anio, sonido }: { cats: CategoriaResultado[]; anio: number; sonido: boolean }) {
  useEffect(() => {
    const t = setTimeout(() => {
      celebrar();
      if (sonido) fanfarria();
    }, cats.length * 120 + 600);
    return () => clearTimeout(t);
  }, [cats.length, sonido]);
  const columnas = cats.length > 10 ? 4 : cats.length > 4 ? 3 : 2;
  return (
    <div className="w-full max-w-[90vw] text-center">
      <h2 className="entra-grande disco holo text-[min(10vw,15vh)] leading-none">Ganadores {anio}</h2>
      <ul className="mt-[5vh] grid gap-[2vh] text-left" style={{ gridTemplateColumns: `repeat(${columnas}, minmax(0, 1fr))` }}>
        {cats.map((c, k) => {
          const g = c.resultados.filter((r) => r.ganador);
          return (
            <li
              key={c.id}
              className="entra rounded-[2.4vh] bg-white/[0.06] border border-white/10 p-[2vh] flex gap-[1.6vh] items-center"
              style={{ animationDelay: `${0.4 + k * 0.12}s` }}
            >
              <span className="text-[5vh] leading-none" aria-hidden>{c.emoji}</span>
              <span className="min-w-0">
                <span className="block text-[2vh] truncate" style={{ color: FRANJA_CLARA[k % 6] }}>
                  {c.titulo}
                </span>
                <span className={`block font-extrabold text-crema leading-tight ${g.length > 2 ? "text-[2.2vh]" : "text-[3vh]"}`}>
                  {g.length ? juntar(g.map((x) => x.nombre)) : "—"}
                </span>
              </span>
            </li>
          );
        })}
      </ul>
      <p className="entra mt-[5vh] text-[3vh] text-crema/85" style={{ animationDelay: `${cats.length * 0.12 + 0.8}s` }}>
        Gracias por venir. Nos vemos el año que viene. 💅
      </p>
    </div>
  );
}

/* ---------------- Controles (aparecen al mover el mouse) ---------------- */
function Controles({
  visible,
  pasos,
  i,
  cats,
  sonido,
  onSonido,
  voz,
  onVoz,
  onIr,
  onAnterior,
  onSiguiente,
  onPantallaCompleta,
}: {
  visible: boolean;
  pasos: Paso[];
  i: number;
  cats: CategoriaResultado[];
  sonido: boolean;
  onSonido: () => void;
  voz: boolean;
  onVoz: () => void;
  onIr: (i: number) => void;
  onAnterior: () => void;
  onSiguiente: () => void;
  onPantallaCompleta: () => void;
}) {
  const actual = pasos[i];
  const nActual = "cat" in actual ? actual.n : actual.tipo === "final" ? cats.length : -1;
  const boton = "rounded-full bg-white/10 hover:bg-white/20 px-4 py-2 text-sm font-semibold";
  return (
    <div
      className={`absolute left-0 right-0 bottom-0 z-50 transition-opacity duration-300 ${visible ? "opacity-100" : "opacity-0 pointer-events-none"}`}
      onClick={(e) => e.stopPropagation()}
    >
      <div className="mx-auto max-w-5xl m-4 rounded-2xl bg-black/70 backdrop-blur px-4 py-3 flex flex-wrap items-center gap-3 text-crema">
        <button className={boton} onClick={onAnterior} aria-label="Anterior">←</button>
        <button className={boton} onClick={onSiguiente} aria-label="Siguiente">→</button>
        <div className="flex gap-1 flex-1 min-w-[10rem]" aria-label="Categorías">
          {cats.map((c, k) => (
            <button
              key={c.id}
              title={c.titulo}
              aria-label={`Ir a ${c.titulo}`}
              onClick={() => onIr(pasos.findIndex((p) => "cat" in p && p.n === k))}
              className="flex-1 h-2.5 rounded-full transition-colors"
              style={{ background: k < nActual ? COLORES_ORGULLO[k % 6] : k === nActual ? FRANJA_CLARA[k % 6] : "rgba(255,255,255,.15)" }}
            />
          ))}
        </div>
        <button className={boton} onClick={onSonido}>{sonido ? "🔊 Sonido" : "🔇 Sin sonido"}</button>
        {hayVoz() && (
          <button className={`${boton} ${voz ? "bg-chicle/80 hover:bg-chicle text-noche" : ""}`} onClick={onVoz} aria-pressed={voz}>
            {voz ? "🗣️ Leer frases: sí" : "🗣️ Leer frases: no"}
          </button>
        )}
        <button className={boton} onClick={onPantallaCompleta}>Pantalla completa</button>
        <button className={boton} onClick={() => onIr(0)}>Desde el principio</button>
        <Link href="/gala" className={boton}>Salir</Link>
        <p className="basis-full text-xs text-lila">
          → o espacio: avanzar. ←: volver. F: pantalla completa. M: sonido. V: leer las frases en voz alta. También podés hacer click en cualquier parte.
        </p>
      </div>
    </div>
  );
}
