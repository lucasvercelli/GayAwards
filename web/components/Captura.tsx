"use client";
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";

/**
 * Una captura dentro de un marco de tamaño fijo: se ve entera (sin recortar) y el espacio que sobra se
 * llena con la misma imagen desenfocada, así todas quedan parejas aunque tengan distinta resolución.
 * El tamaño del marco lo da `className` (por ejemplo "aspect-[4/3] w-full" o "h-[30vh] w-[40vh]").
 * Con `ampliable`, un botón la abre en grande (no cuenta como tocar la tarjeta).
 */
export function Captura({
  src,
  alt,
  className = "",
  ampliable = false,
  onAmpliar,
}: {
  src: string;
  alt: string;
  className?: string;
  ampliable?: boolean;
  /** Si se pasa, el botón de agrandar llama a esto (un visor de afuera) en vez de abrir el propio */
  onAmpliar?: () => void;
}) {
  const [grande, setGrande] = useState(false);
  const [rota, setRota] = useState(false);

  useEffect(() => {
    if (!grande) return;
    const cerrar = (e: KeyboardEvent) => e.key === "Escape" && setGrande(false);
    // En captura: si el foco quedó en un botón que frena el evento, igual llega
    window.addEventListener("keydown", cerrar, true);
    return () => window.removeEventListener("keydown", cerrar, true);
  }, [grande]);

  if (rota) return null;

  return (
    <>
      <div className={`relative overflow-hidden bg-noche/70 isolate ${className}`}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={src} alt="" aria-hidden loading="lazy" className="absolute inset-0 w-full h-full object-cover blur-2xl scale-125 opacity-45 -z-10" />
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={src} alt={alt} loading="lazy" onError={() => setRota(true)} className="w-full h-full object-contain drop-shadow-xl" />
        {ampliable && (
          <button
            type="button"
            aria-label="Ver la captura en grande"
            title="Ver en grande"
            onClick={(e) => {
              e.stopPropagation();
              if (onAmpliar) onAmpliar();
              else setGrande(true);
            }}
            // Enter/espacio sobre el botón no tienen que votar la tarjeta de abajo
            onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && e.stopPropagation()}
            className="absolute bottom-2 right-2 w-9 h-9 rounded-full bg-noche/80 text-crema grid place-items-center hover:bg-noche"
          >
            <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden>
              <path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" />
            </svg>
          </button>
        )}
      </div>
      {grande &&
        createPortal(
          <div
            role="dialog"
            aria-label={alt}
            className="fixed inset-0 z-[100] bg-black/90 grid place-items-center p-4 cursor-zoom-out"
            onClick={(e) => {
              e.stopPropagation();
              setGrande(false);
            }}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={src} alt={alt} className="max-w-[96vw] max-h-[92vh] object-contain rounded-xl shadow-2xl" />
            <span className="absolute top-4 right-5 text-crema/80 text-sm">Tocá para cerrar</span>
          </div>,
          document.body
        )}
    </>
  );
}
