"use client";
import Link from "next/link";
import { useSession } from "next-auth/react";
import { useCallback, useEffect, useState } from "react";
import { Cargando, Marco } from "@/components/Marco";
import { Entrada } from "@/components/Entrada";
import { Aviso } from "@/components/Aviso";
import { COLORES_ORGULLO, FRANJA_CLARA, nombreMes, pedir } from "@/lib/cliente";
import type { CategoriaConNominados, Nominado } from "@/lib/datos";

type Fila = Nominado & { votos: number; porcentaje: number; ganador: boolean };
type Panel = {
  config: { votacionAbierta: boolean; resultadosPublicos: boolean };
  resultados: { votantes: number; categorias: { id: string; titulo: string; totalVotos: number; resultados: Fila[] }[] };
  categorias: CategoriaConNominados[];
  votantes: { nombre: string; categorias: number; ultimo: number }[];
  discordConfigurado: boolean;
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

  const cargar = useCallback(async () => {
    try {
      setP(await pedir<Panel>("/api/admin"));
    } catch (e) {
      setError((e as Error).message);
    }
  }, []);
  useEffect(() => {
    pedir<Panel>("/api/admin")
      .then(setP)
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

  return (
    <div className="pt-6 space-y-16">
      <h1 className="disco text-5xl holo">Panel de admin</h1>

      {aviso && (
        <div role="status" className="fixed bottom-5 left-1/2 -translate-x-1/2 z-50 bg-crema text-noche font-semibold rounded-full px-5 py-3 shadow-lg flex gap-4 items-center">
          {aviso}
          <button onClick={() => setAviso(null)} aria-label="Cerrar" className="text-noche/60">✕</button>
        </div>
      )}

      {/* Estado */}
      <section className="grid sm:grid-cols-2 gap-4">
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
          {p.resultados.categorias
            .filter((c) => c.resultados.length)
            .map((c, i) => (
              <div key={c.id}>
                <p className="font-bold" style={{ color: FRANJA_CLARA[i % 6] }}>
                  {c.titulo} <span className="text-lila font-normal text-sm">({c.totalVotos} {c.totalVotos === 1 ? "voto" : "votos"})</span>
                </p>
                <ul className="mt-2 space-y-1.5">
                  {c.resultados.slice(0, 5).map((f) => (
                    <li key={f.id} className="text-sm">
                      <div className="flex justify-between gap-3">
                        <span className={`truncate ${f.ganador ? "text-oro font-semibold" : ""}`}>
                          {f.origen === "mensual" ? `@${f.nombre}: ${f.descripcion}` : f.nombre}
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

      {/* Nominados */}
      <section>
        <h2 className="text-2xl font-extrabold">Categorías y nominados</h2>
        <p className="text-lila mt-1 max-w-2xl">
          Los ganadores de cada encuesta mensual entran solos a Puto de Oro. Para una captura o frase, pegá el link
          del mensaje de Discord (click derecho en el mensaje → Copiar enlace del mensaje) y se completa solo.
        </p>
        {!p.discordConfigurado && (
          <p className="mt-3 text-sm text-oro">
            Falta DISCORD_BOT_TOKEN en la configuración de la página: sin eso no se pueden usar links de Discord.
          </p>
        )}
        <div className="mt-8 space-y-6">
          {p.categorias.map((c, i) => (
            <EditorCategoria key={c.id} cat={c} color={FRANJA_CLARA[i % 6]} accion={accion} />
          ))}
        </div>
        <NuevaCategoria accion={accion} />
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

      {/* Borrar */}
      <section className="border-2 border-rojo/40 rounded-2xl p-6">
        <h2 className="text-xl font-extrabold text-[var(--franja-0)]">Empezar una edición nueva</h2>
        <p className="text-crema/80 mt-1">Borra todos los votos. Los nominados y las categorías quedan.</p>
        <button
          className="btn mt-4 bg-rojo text-crema"
          onClick={() => {
            const t = prompt('Esto no se puede deshacer. Escribí BORRAR para confirmar.');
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

function EditorCategoria({ cat, color, accion }: { cat: CategoriaConNominados; color: string; accion: Accion }) {
  const [abierta, setAbierta] = useState(false);
  const [editando, setEditando] = useState(false);
  const [t, setT] = useState({ titulo: cat.titulo, descripcion: cat.descripcion, emoji: cat.emoji });

  return (
    <details open={abierta} onToggle={(e) => setAbierta((e.target as HTMLDetailsElement).open)} className="rounded-2xl bg-terciopelo">
      <summary className="cursor-pointer list-none px-5 py-4 flex items-center gap-3">
        <span className="text-2xl" aria-hidden>{cat.emoji}</span>
        <span className="font-extrabold text-lg" style={{ color }}>{cat.titulo}</span>
        <span className="text-lila text-sm">{cat.nominados.length} {cat.nominados.length === 1 ? "nominado" : "nominados"}</span>
        <span className="ml-auto text-lila" aria-hidden>{abierta ? "−" : "+"}</span>
      </summary>
      <div className="px-5 pb-5 space-y-5">
        {editando ? (
          <form
            className="grid sm:grid-cols-[5rem_1fr] gap-3"
            onSubmit={(e) => {
              e.preventDefault();
              accion(() => pedir(`/api/admin/categorias/${cat.id}`, { method: "PATCH", body: JSON.stringify(t) }), "Categoría guardada");
              setEditando(false);
            }}
          >
            <input className={campo} value={t.emoji} onChange={(e) => setT({ ...t, emoji: e.target.value })} aria-label="Emoji" />
            <input className={campo} value={t.titulo} onChange={(e) => setT({ ...t, titulo: e.target.value })} aria-label="Nombre" />
            <input className={`${campo} sm:col-span-2`} value={t.descripcion} onChange={(e) => setT({ ...t, descripcion: e.target.value })} aria-label="Descripción" />
            <div className="sm:col-span-2 flex gap-2">
              <button className="btn btn-chicle py-2">Guardar</button>
              <button type="button" className="btn btn-fantasma py-2" onClick={() => setEditando(false)}>Cancelar</button>
            </div>
          </form>
        ) : (
          <div className="flex flex-wrap gap-3 items-center">
            <p className="text-crema/80 mr-auto">{cat.descripcion}</p>
            <button className="text-sm underline text-lila hover:text-crema" onClick={() => setEditando(true)}>Editar categoría</button>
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

        <ul className="divide-y divide-lila/10">
          {cat.nominados.map((n) => (
            <FilaNominado key={n.id} n={n} accion={accion} />
          ))}
        </ul>

        <NuevoNominado categoriaId={cat.id} accion={accion} />
      </div>
    </details>
  );
}

function FilaNominado({ n, accion }: { n: Nominado; accion: Accion }) {
  const [editando, setEditando] = useState(false);
  const imagenPropia = n.imagen && !n.imagen.startsWith("/api/imagen/") ? n.imagen : "";
  const inicial = { nombre: n.nombre, descripcion: n.descripcion, emoji: n.emoji, imagenUrl: imagenPropia, mes: n.mes ?? "" };
  const [f, setF] = useState(inicial);

  if (editando) {
    return (
      <li className="py-4">
        <form
          className="grid sm:grid-cols-[5rem_1fr_9rem] gap-3"
          onSubmit={(e) => {
            e.preventDefault();
            accion(
              () => pedir(`/api/admin/nominados/${n.id}`, { method: "PATCH", body: JSON.stringify(f) }),
              "Cambios guardados"
            ).then(() => setEditando(false));
          }}
        >
          <input className={campo} value={f.emoji} onChange={(e) => setF({ ...f, emoji: e.target.value })} aria-label="Emoji" />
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
            className={`${campo} sm:col-span-3 min-h-20`}
            value={f.descripcion}
            onChange={(e) => setF({ ...f, descripcion: e.target.value })}
            aria-label="Frase o descripción"
            placeholder="Frase o descripción"
          />
          {!n.imagen?.startsWith("/api/imagen/") && (
            <input
              className={`${campo} sm:col-span-3`}
              value={f.imagenUrl}
              onChange={(e) => setF({ ...f, imagenUrl: e.target.value })}
              aria-label="Link a una imagen"
              placeholder="Link a una imagen (opcional)"
            />
          )}
          <div className="sm:col-span-3 flex gap-2">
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
    <li className="py-3 flex gap-3 items-start">
      <span className="text-2xl w-8 shrink-0" aria-hidden>{n.emoji}</span>
      {n.imagen && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={n.imagen} alt="" className="w-16 h-16 object-cover rounded-lg shrink-0" />
      )}
      <div className="min-w-0 flex-1">
        <p className="font-bold">{n.nombre}</p>
        <p className="text-sm text-crema/75 line-clamp-2">{n.descripcion}</p>
        <p className="text-xs text-lila mt-1">
          {n.origen === "mensual" ? `Ganadora de ${nombreMes(n.mes)}` : "Cargado a mano"}
          {n.autor ? `, anotó ${n.autor}` : ""}
        </p>
      </div>
      <div className="flex gap-4 shrink-0">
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
      className="grid sm:grid-cols-[5rem_1fr_2fr] gap-3 pt-2 border-t border-lila/10"
      onSubmit={(e) => {
        e.preventDefault();
        accion(
          () => pedir("/api/admin/nominados", { method: "POST", body: JSON.stringify({ ...f, categoriaId }) }),
          "Nominado agregado"
        ).then(() => setF(vacio));
      }}
    >
      <p className="sm:col-span-3 text-sm font-semibold text-lila pt-3">Agregar nominado</p>
      <input className={`${campo} sm:col-span-3`} placeholder="Link de un mensaje de Discord (opcional, completa lo demás)" value={f.discordUrl} onChange={(e) => setF({ ...f, discordUrl: e.target.value })} />
      <input className={campo} placeholder="🔥" value={f.emoji} onChange={(e) => setF({ ...f, emoji: e.target.value })} aria-label="Emoji" />
      <input className={campo} placeholder="Nombre" value={f.nombre} onChange={(e) => setF({ ...f, nombre: e.target.value })} aria-label="Nombre" />
      <input className={campo} placeholder="Descripción o frase" value={f.descripcion} onChange={(e) => setF({ ...f, descripcion: e.target.value })} aria-label="Descripción" />
      <input className={`${campo} sm:col-span-2`} placeholder="Link a una imagen (opcional)" value={f.imagenUrl} onChange={(e) => setF({ ...f, imagenUrl: e.target.value })} aria-label="Imagen" />
      <button className="btn btn-chicle py-2" disabled={!f.nombre && !f.discordUrl}>Agregar</button>
    </form>
  );
}

function NuevaCategoria({ accion }: { accion: Accion }) {
  const [f, setF] = useState({ titulo: "", descripcion: "", emoji: "" });
  return (
    <form
      className="mt-6 grid sm:grid-cols-[5rem_1fr_2fr_auto] gap-3 items-center"
      onSubmit={(e) => {
        e.preventDefault();
        accion(() => pedir("/api/admin/categorias", { method: "POST", body: JSON.stringify(f) }), "Categoría creada").then(() =>
          setF({ titulo: "", descripcion: "", emoji: "" })
        );
      }}
    >
      <input className={campo} placeholder="🏆" value={f.emoji} onChange={(e) => setF({ ...f, emoji: e.target.value })} aria-label="Emoji" />
      <input className={campo} placeholder="Nueva categoría" value={f.titulo} onChange={(e) => setF({ ...f, titulo: e.target.value })} aria-label="Nombre de la categoría" />
      <input className={campo} placeholder="Descripción" value={f.descripcion} onChange={(e) => setF({ ...f, descripcion: e.target.value })} aria-label="Descripción" />
      <button className="btn btn-fantasma py-2" disabled={!f.titulo}>Crear categoría</button>
    </form>
  );
}
