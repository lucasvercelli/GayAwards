"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { pedir } from "@/lib/cliente";
import type { CapturaBot } from "@/app/api/admin/capturas/route";

// Admin → Capturas: todas las fotos del canal del año. Se marca a mano cuáles no cuentan (fotos IA del
// ganador) y se nominan directo a la terna de capturas.

type Accion = (fn: () => Promise<unknown>, ok?: string) => Promise<void>;
type Marca = "ia" | "captura";
type Datos = { anio: number; capturas: CapturaBot[] | null; marcas: Record<string, Marca>; actualizado: string | null };
type Categoria = { id: string; titulo: string; tipo: string; nominados: { discordUrl: string | null }[] };
type Filtro = "todas" | "cuentan" | "no";

const campo = "bg-noche border border-lila/30 rounded-lg px-3 py-2";

/** Cuenta o no, mirando primero lo que marcó un admin y después lo que decidió el bot */
function estado(c: CapturaBot, marcas: Record<string, Marca>) {
  const marca = marcas[c.message_id];
  if (marca === "ia") return { cuenta: false, motivo: "la marcaron a mano", aMano: true };
  if (marca === "captura") return { cuenta: true, motivo: null, aMano: true };
  return { cuenta: !c.no_cuenta, motivo: c.no_cuenta, aMano: false };
}

export function SeccionCapturas({ categorias, accion }: { categorias: Categoria[]; accion: Accion }) {
  const [anio, setAnio] = useState<number | null>(null);
  const [d, setD] = useState<Datos | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [filtro, setFiltro] = useState<Filtro>("todas");
  const [enviando, setEnviando] = useState<string | null>(null);
  // Recalcular: el bot pasa cada 30 s a buscar el pedido y tarda un par de minutos en recorrer el canal
  const [calculo, setCalculo] = useState<"calculando" | "sin-fotos" | null>(null);
  const vivo = useRef(true);
  useEffect(() => {
    vivo.current = true;
    return () => {
      vivo.current = false;
    };
  }, []);

  const candidatas = categorias.filter((c) => c.tipo !== "automatica");
  const porDefecto = candidatas.find((c) => /captura|visual|foto/i.test(c.titulo))?.id ?? "";
  const [categoriaId, setCategoriaId] = useState<string>("");
  const elegida = categoriaId || porDefecto;
  const cat = categorias.find((c) => c.id === elegida);

  const cargar = useCallback(async (a: number | null) => {
    try {
      setD(await pedir<Datos>(`/api/admin/capturas${a ? `?anio=${a}` : ""}`));
      setError(null);
    } catch (e) {
      setError((e as Error).message);
    }
  }, []);

  useEffect(() => {
    const t = setTimeout(() => void cargar(anio), 0);
    return () => clearTimeout(t);
  }, [anio, cargar]);

  const lista = useMemo(() => {
    if (!d?.capturas) return [];
    return d.capturas
      .map((c) => ({ ...c, ...estado(c, d.marcas) }))
      .filter((c) => filtro === "todas" || (filtro === "cuentan" ? c.cuenta : !c.cuenta));
  }, [d, filtro]);

  const totales = useMemo(() => {
    const todas = (d?.capturas ?? []).map((c) => estado(c, d?.marcas ?? {}));
    return {
      cuentan: todas.filter((e) => e.cuenta).length,
      no: todas.filter((e) => !e.cuenta).length,
      aMano: Object.keys(d?.marcas ?? {}).filter((id) => d?.capturas?.some((c) => c.message_id === id)).length,
    };
  }, [d]);

  const marcar = async (messageId: string, marca: Marca | null) => {
    setEnviando(messageId);
    try {
      const r = await pedir<{ marcas: Record<string, Marca> }>("/api/admin/capturas", {
        method: "POST",
        body: JSON.stringify({ messageId, marca }),
      });
      setD((x) => (x ? { ...x, marcas: r.marcas } : x));
    } catch (e) {
      alert((e as Error).message);
    } finally {
      setEnviando(null);
    }
  };

  const recalcular = async () => {
    if (!d) return;
    const antes = d.actualizado;
    const anioCalculo = d.anio;
    setCalculo("calculando");
    try {
      await pedir("/api/admin/bot", { method: "POST", body: JSON.stringify({ tipo: "estadisticas", args: { anio: anioCalculo } }) });
    } catch (e) {
      setCalculo(null);
      alert((e as Error).message);
      return;
    }
    // Espera hasta 6 minutos a que el bot suba los datos nuevos
    for (let i = 0; i < 60 && vivo.current; i++) {
      await new Promise((r) => setTimeout(r, 6000));
      try {
        const nuevo = await pedir<Datos>(`/api/admin/capturas?anio=${anioCalculo}`);
        if (nuevo.actualizado !== antes) {
          if (!vivo.current) return;
          setD(nuevo);
          setCalculo(nuevo.capturas ? null : "sin-fotos");
          return;
        }
      } catch {
        // se reintenta
      }
    }
    if (vivo.current) setCalculo("sin-fotos");
  };

  const nominada = (c: CapturaBot) => cat?.nominados.some((n) => n.discordUrl?.includes(c.message_id)) ?? false;

  return (
    <section>
      <div className="flex flex-wrap items-baseline gap-x-4 gap-y-2">
        <h2 className="text-2xl font-extrabold">Capturas</h2>
        {d?.capturas && (
          <span className="text-lila">
            {totales.cuentan} cuentan · {totales.no} no cuentan
          </span>
        )}
        <label className="ml-auto text-sm text-lila flex items-center gap-2">
          Año
          <input
            type="number"
            className={`${campo} w-24`}
            value={anio ?? d?.anio ?? ""}
            onChange={(e) => setAnio(Number(e.target.value) || null)}
          />
        </label>
      </div>
      <p className="text-lila mt-1 max-w-2xl">
        Todas las fotos del canal. Tocá <strong className="text-crema">No cuenta</strong> en las que no son capturas (por
        ejemplo, la foto del ganador hecha con IA). Las imágenes de ChatGPT y las del mensaje de felicitaciones ya
        quedan afuera solas. Los números de Fotógrafos se actualizan en el próximo cálculo (todos los días a las 5:00, o
        con <strong className="text-crema">Recalcular</strong>).
      </p>

      {error && <p className="mt-3 text-rojo">{error}</p>}
      {d && (
        <div className="mt-4 flex flex-wrap items-center gap-3">
          <button className="btn btn-chicle py-1.5 text-sm" disabled={calculo === "calculando"} onClick={recalcular}>
            {calculo === "calculando" ? "Calculando…" : "Recalcular"}
          </button>
          <span className="text-sm text-lila">
            {calculo === "calculando"
              ? "El bot está recorriendo el canal, tarda un par de minutos. Se actualiza solo."
              : d.actualizado
                ? `Último cálculo: ${new Date(d.actualizado).toLocaleString("es-AR", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}`
                : null}
          </span>
        </div>
      )}
      {calculo === "sin-fotos" && (
        <p className="mt-3 text-oro">
          El bot calculó pero no mandó las fotos: seguramente todavía tiene la versión anterior (tarda unos minutos en
          actualizarse después de cada cambio). Esperá un rato y volvé a tocar Recalcular.
        </p>
      )}
      {d && !d.capturas && calculo !== "sin-fotos" && calculo !== "calculando" && (
        <p className="mt-4 text-crema/70">Todavía no hay fotos de {d.anio}: tocá Recalcular y aparecen en un par de minutos.</p>
      )}

      {d?.capturas && (
        <>
          <div className="mt-4 flex flex-wrap items-center gap-2">
            {(
              [
                ["todas", `Todas (${d.capturas.length})`],
                ["cuentan", `Cuentan (${totales.cuentan})`],
                ["no", `No cuentan (${totales.no})`],
              ] as [Filtro, string][]
            ).map(([f, texto]) => (
              <button
                key={f}
                onClick={() => setFiltro(f)}
                className={`rounded-full px-4 py-1.5 text-sm font-semibold ${filtro === f ? "bg-crema text-noche" : "bg-terciopelo text-lila hover:text-crema"}`}
              >
                {texto}
              </button>
            ))}
          </div>

          {candidatas.length > 0 && (
            <label className="mt-3 text-sm text-lila flex flex-wrap items-center gap-2">
              Nominar en
              <select className={campo} value={elegida} onChange={(e) => setCategoriaId(e.target.value)}>
                <option value="">Elegí la categoría…</option>
                {candidatas.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.titulo}
                  </option>
                ))}
              </select>
            </label>
          )}

          {lista.length === 0 ? (
            <p className="mt-4 text-crema/70">No hay fotos acá.</p>
          ) : (
            <ul className="mt-5 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
              {lista.map((c) => {
                const yaNominada = nominada(c);
                return (
                  <li
                    key={c.message_id}
                    className={`rounded-2xl overflow-hidden bg-terciopelo flex flex-col ${c.cuenta ? "" : "ring-2 ring-oro/60"}`}
                  >
                    <a
                      href={`/api/admin/capturas/imagen?c=${c.canal_id}&m=${c.message_id}`}
                      target="_blank"
                      rel="noreferrer"
                      className="relative block aspect-square bg-noche"
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={`/api/admin/capturas/imagen?c=${c.canal_id}&m=${c.message_id}`}
                        alt={`Foto de ${c.autor}`}
                        loading="lazy"
                        className={`w-full h-full object-cover ${c.cuenta ? "" : "opacity-50"}`}
                        onError={(e) => ((e.target as HTMLImageElement).style.visibility = "hidden")}
                      />
                      {c.fotos > 1 && (
                        <span className="absolute top-2 right-2 bg-noche/80 text-crema text-xs font-bold rounded-full px-2 py-0.5">
                          {c.fotos} fotos
                        </span>
                      )}
                    </a>
                    <div className="p-3 flex flex-col gap-2 flex-1 text-sm">
                      <p>
                        <span className="font-bold">{c.autor}</span>{" "}
                        <span className="text-lila">
                          {new Date(c.fecha).toLocaleDateString("es-AR", { day: "numeric", month: "short" })}
                        </span>{" "}
                        <a href={c.url} target="_blank" rel="noreferrer" className="text-lila underline hover:text-crema">
                          ver
                        </a>
                      </p>
                      {c.texto && <p className="text-crema/70 text-xs line-clamp-2">{c.texto}</p>}
                      <p className={`text-xs font-semibold ${c.cuenta ? "text-[var(--franja-3)]" : "text-oro"}`}>
                        {c.cuenta ? "Cuenta" : `No cuenta: ${c.motivo}`}
                        {c.aMano && c.cuenta && " (a mano)"}
                      </p>
                      <div className="mt-auto flex flex-wrap gap-x-3 gap-y-1 items-center">
                        <button
                          className={`text-xs font-bold rounded-full px-3 py-1 ${c.cuenta ? "bg-oro/20 text-oro hover:bg-oro/30" : "bg-[var(--franja-3)]/20 text-[var(--franja-3)] hover:bg-[var(--franja-3)]/30"}`}
                          disabled={enviando === c.message_id}
                          onClick={() => marcar(c.message_id, c.cuenta ? "ia" : "captura")}
                        >
                          {c.cuenta ? "No cuenta" : "Sí cuenta"}
                        </button>
                        {c.aMano && (
                          <button className="text-xs underline text-lila hover:text-crema" onClick={() => marcar(c.message_id, null)}>
                            Que decida el bot
                          </button>
                        )}
                        {cat &&
                          (yaNominada ? (
                            <span className="text-xs text-oro font-semibold">Nominada</span>
                          ) : (
                            <button
                              className="text-xs underline text-chicle hover:text-crema"
                              disabled={enviando === `nom-${c.message_id}`}
                              onClick={async () => {
                                setEnviando(`nom-${c.message_id}`);
                                await accion(
                                  () =>
                                    pedir("/api/admin/nominados", {
                                      method: "POST",
                                      // A nombre de quien la subió (con su nombre real); se cambia en la categoría si hace falta
                                      body: JSON.stringify({ categoriaId: cat.id, discordUrl: c.url, nombre: c.autor }),
                                    }),
                                  `Nominada en ${cat.titulo}`
                                );
                                setEnviando(null);
                              }}
                            >
                              Nominar
                            </button>
                          ))}
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
          {totales.aMano > 0 && <p className="mt-3 text-sm text-lila">{totales.aMano === 1 ? "1 marcada a mano." : `${totales.aMano} marcadas a mano.`}</p>}
        </>
      )}
    </section>
  );
}
