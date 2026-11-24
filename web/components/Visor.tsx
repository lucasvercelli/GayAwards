"use client";
import { useEffect } from "react";
import { createPortal } from "react-dom";

export type FotoVisor = { id: number; src: string; nombre: string; detalle?: string | null };

/**
 * Las capturas de una categoría en grande: flechas (o ← →) para pasar, "Votar esta" y Escape para cerrar.
 */
export function Visor({
  fotos,
  indice,
  elegido,
  onCambiar,
  onCerrar,
  onVotar,
}: {
  fotos: FotoVisor[];
  indice: number;
  elegido?: number;
  onCambiar: (i: number) => void;
  onCerrar: () => void;
  onVotar: (id: number, e: React.MouseEvent) => void;
}) {
  const f = fotos[indice];
  const total = fotos.length;
  const ir = (d: number) => onCambiar((indice + d + total) % total);

  useEffect(() => {
    const tecla = (e: KeyboardEvent) => {
      if (e.key === "Escape") onCerrar();
      else if (e.key === "ArrowRight") onCambiar((indice + 1) % total);
      else if (e.key === "ArrowLeft") onCambiar((indice - 1 + total) % total);
      else return;
      e.preventDefault();
      e.stopPropagation();
    };
    window.addEventListener("keydown", tecla, true);
    const scroll = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", tecla, true);
      document.body.style.overflow = scroll;
    };
  }, [indice, total, onCambiar, onCerrar]);

  if (!f) return null;
  const votada = elegido === f.id;
  const flecha = "absolute top-1/2 -translate-y-1/2 w-12 h-12 rounded-full bg-noche/80 text-crema text-2xl grid place-items-center hover:bg-noche border border-lila/30";

  return createPortal(
    <div role="dialog" aria-modal aria-label={`Captura de ${f.nombre}`} className="fixed inset-0 z-[100] bg-black/90 flex flex-col" onClick={onCerrar}>
      <div className="flex items-center gap-3 px-4 py-3 text-crema" onClick={(e) => e.stopPropagation()}>
        <span className="text-sm text-lila">
          {indice + 1} de {total}
        </span>
        <button className="ml-auto text-sm text-crema/80 hover:text-crema px-3 py-1.5" onClick={onCerrar}>
          Cerrar ✕
        </button>
      </div>
      <div className="relative flex-1 min-h-0 px-4 sm:px-20">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          key={f.src}
          src={f.src}
          alt={`Captura de ${f.nombre}`}
          className="w-full h-full object-contain"
          onClick={(e) => e.stopPropagation()}
        />
        {total > 1 && (
          <>
            <button
              aria-label="Anterior"
              className={`${flecha} left-2 sm:left-5`}
              onClick={(e) => {
                e.stopPropagation();
                ir(-1);
              }}
            >
              ‹
            </button>
            <button
              aria-label="Siguiente"
              className={`${flecha} right-2 sm:right-5`}
              onClick={(e) => {
                e.stopPropagation();
                ir(1);
              }}
            >
              ›
            </button>
          </>
        )}
      </div>
      <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-2 px-4 py-4" onClick={(e) => e.stopPropagation()}>
        <p className="text-xl font-extrabold text-crema">{f.nombre}</p>
        {f.detalle && <p className="text-sm text-lila">{f.detalle}</p>}
        <button
          className={`btn ${votada ? "bg-oro text-noche" : "btn-chicle"}`}
          onClick={(e) => onVotar(f.id, e)}
          aria-pressed={votada}
        >
          {votada ? "Tu voto ✓ (tocá para sacarlo)" : "Votar esta"}
        </button>
      </div>
    </div>,
    document.body
  );
}
