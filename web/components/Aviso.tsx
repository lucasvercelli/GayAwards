"use client";

export function Aviso({ titulo, texto, accion }: { titulo: string; texto: string; accion?: React.ReactNode }) {
  return (
    <section className="pt-16 max-w-2xl aparecer">
      <h1 className="disco text-5xl sm:text-6xl holo">{titulo}</h1>
      <p className="mt-6 text-xl text-crema/85">{texto}</p>
      {accion && <div className="mt-8">{accion}</div>}
    </section>
  );
}
