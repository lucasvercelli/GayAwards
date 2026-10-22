import { partesFrase } from "@/lib/frase";

/**
 * Una frase con sus comillas. Los diálogos van una línea por persona ("Pipe: “…”"),
 * y lo que se escribió después de las comillas va aparte, más chico.
 */
export function Frase({
  texto,
  comentario = true,
  colorNombre,
  className = "",
}: {
  texto: string;
  comentario?: boolean;
  colorNombre?: string;
  className?: string;
}) {
  const p = partesFrase(texto);
  if (p.lineas.length === 1 && !p.lineas[0].quien && !p.contexto) {
    const l = p.lineas[0];
    return (
      <span className={className}>
        “{l.dice}”
        {comentario && l.comentario && <span className="block mt-[0.4em] text-[0.62em] italic opacity-70">{l.comentario}</span>}
      </span>
    );
  }
  return (
    <span className={`flex flex-col gap-[0.25em] ${className}`}>
      {p.contexto && <span className="text-[0.75em] italic opacity-75">{p.contexto}</span>}
      {p.lineas.map((l, i) => (
        <span key={i} className="block">
          {l.quien && (
            <span className="font-extrabold mr-[0.35em]" style={colorNombre ? { color: colorNombre } : undefined}>
              {l.quien}:
            </span>
          )}
          “{l.dice}”
          {comentario && l.comentario && <span className="block text-[0.62em] italic opacity-70">{l.comentario}</span>}
        </span>
      ))}
    </span>
  );
}
