"use client";
import { useEffect, useState } from "react";

// "sábado 19 de diciembre a las 21:00"
function fechaLinda(iso: string) {
  const d = new Date(iso);
  const dia = d.toLocaleDateString("es-AR", { weekday: "long", day: "numeric", month: "long" }).replace(",", "");
  const hora = d.toLocaleTimeString("es-AR", { hour: "2-digit", minute: "2-digit", hour12: false });
  return `${dia} a las ${hora}`;
}

/** "Faltan 12 días para la gala" con los segundos corriendo. Se prende desde Admin. */
export function CuentaRegresiva({ fechaGala, cierreVotacion, className = "" }: { fechaGala: string; cierreVotacion?: string | null; className?: string }) {
  const [ahora, setAhora] = useState<number | null>(null);
  useEffect(() => {
    const t0 = setTimeout(() => setAhora(Date.now()), 0);
    const t = setInterval(() => setAhora(Date.now()), 1000);
    return () => {
      clearTimeout(t0);
      clearInterval(t);
    };
  }, []);
  if (ahora === null) return null;

  const falta = new Date(fechaGala).getTime() - ahora;
  if (falta <= -6 * 3600_000) return null; // ya pasó (dejamos el "es hoy" unas horas)

  if (falta <= 0) {
    return (
      <div className={`cuenta rounded-3xl p-5 sm:p-6 ${className}`}>
        <p className="disco holo text-4xl sm:text-5xl latido">¡La gala es ahora!</p>
      </div>
    );
  }

  const s = Math.floor(falta / 1000);
  const partes = [
    { n: Math.floor(s / 86400), t: "días" },
    { n: Math.floor((s % 86400) / 3600), t: "horas" },
    { n: Math.floor((s % 3600) / 60), t: "min" },
    { n: s % 60, t: "seg" },
  ];
  const cierre = cierreVotacion ? new Date(cierreVotacion).getTime() : null;

  return (
    <div className={`cuenta rounded-3xl p-5 sm:p-6 ${className}`} role="timer" aria-label={`Faltan ${partes[0].n} días para la gala`}>
      <p className="text-sm font-bold tracking-[0.2em] text-lila uppercase">Faltan para la gala</p>
      <div className="mt-3 flex gap-2 sm:gap-3">
        {partes.map((p) => (
          <div key={p.t} className="flex-1 min-w-0 rounded-2xl bg-noche/60 border border-white/10 py-3 text-center">
            <span key={p.n} className="block disco text-3xl sm:text-5xl tabular-nums holo tic">
              {String(p.n).padStart(2, "0")}
            </span>
            <span className="block text-xs sm:text-sm text-lila mt-1">{p.t}</span>
          </div>
        ))}
      </div>
      <p className="mt-3 text-sm text-crema/80">
        Es el {fechaLinda(fechaGala)}.
        {cierre && cierre > ahora && <span className="text-oro font-semibold"> Se puede votar hasta el {fechaLinda(cierreVotacion!)}.</span>}
      </p>
    </div>
  );
}
