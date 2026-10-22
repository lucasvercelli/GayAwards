"use client";
import type { Nominado } from "@/lib/datos";
import { nombreMes } from "@/lib/cliente";
import { Frase } from "@/components/Frase";

/** Una frase o una persona, lista para elegir */
export function TarjetaNominado({
  n,
  color,
  elegido,
  onElegir,
  retraso,
}: {
  n: Nominado;
  color: string;
  elegido?: boolean;
  onElegir?: (e: React.MouseEvent) => void;
  retraso?: number;
}) {
  const esFrase = n.origen === "mensual" || (n.descripcion.length > 60 && !n.imagen);
  // Es un div con rol de botón porque adentro puede haber un link a Discord
  const interactivo = onElegir
    ? {
        role: "button",
        tabIndex: 0,
        "aria-pressed": Boolean(elegido),
        onClick: onElegir,
        onKeyDown: (e: React.KeyboardEvent) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            const r = (e.currentTarget as HTMLElement).getBoundingClientRect();
            onElegir({ clientX: r.left + r.width / 2, clientY: r.top + r.height / 2 } as React.MouseEvent);
          }
        },
      }
    : {};

  return (
    <div
      {...interactivo}
      className={`boleta w-full p-5 flex flex-col gap-4 ${onElegir ? "cursor-pointer" : ""} ${retraso !== undefined ? "aparecer" : ""}`}
      style={retraso !== undefined ? { animationDelay: `${retraso}s` } : undefined}
    >
      {elegido && (
        <span
          className="sello absolute -top-3 right-4 bg-oro text-noche text-sm font-extrabold px-3 py-1 rounded-full"
          aria-hidden
        >
          Tu voto
        </span>
      )}

      {n.imagen && (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={n.imagen}
          alt={`Captura nominada: ${n.nombre}`}
          loading="lazy"
          className="w-full max-h-80 object-contain rounded-xl bg-noche/60"
        />
      )}

      {esFrase ? (
        <>
          <div className="burbuja">
            <p className="font-bold mb-1" style={{ color }}>
              {n.nombre}
            </p>
            <p className="text-xl leading-snug"><Frase texto={n.descripcion} colorNombre={color} /></p>
          </div>
          <Detalles n={n} />
        </>
      ) : (
        <div className="flex items-start gap-4">
          {!n.imagen && (
            <span className="text-5xl leading-none select-none" aria-hidden>
              {n.emoji}
            </span>
          )}
          <div className="min-w-0">
            <p className="text-2xl font-extrabold" style={{ color }}>
              {n.nombre}
            </p>
            {n.descripcion && <p className="text-crema/80 mt-1 text-lg leading-snug">{n.descripcion}</p>}
            <Detalles n={n} />
          </div>
        </div>
      )}
    </div>
  );
}

function Detalles({ n }: { n: Nominado }) {
  const partes: React.ReactNode[] = [];
  if (n.mes) partes.push(<span key="m">Ganadora de {nombreMes(n.mes)}</span>);
  if (n.autor) partes.push(<span key="a">anotó {n.autor}</span>);
  if (!partes.length && !n.discordUrl) return null;
  return (
    <p className="text-sm text-lila flex flex-wrap gap-x-3 gap-y-1 mt-2">
      {partes}
      {n.discordUrl && (
        <a
          href={n.discordUrl}
          target="_blank"
          rel="noreferrer"
          onClick={(e) => e.stopPropagation()}
          className="underline decoration-dotted hover:text-crema"
        >
          ver en Discord
        </a>
      )}
    </p>
  );
}
