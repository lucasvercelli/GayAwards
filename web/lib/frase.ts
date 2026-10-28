// Cómo mostrar una frase anotada: sin comillas dobles, con el comentario aparte y los diálogos línea por línea.

export type Linea = { quien: string | null; dice: string; comentario?: string };
export type Partes = { contexto?: string; lineas: Linea[] };

const ABRE = `"“«'‘„`;
const CIERRA = `"”»'’“`;

/** '"Me ahogué" quiso hacer gárgaras' -> { dice: "Me ahogué", comentario: "quiso hacer gárgaras" } */
export function separarComentario(texto: string): { dice: string; comentario?: string } {
  let t = texto.trim().replace(/[;,]+$/, "").trim();
  if (t && ABRE.includes(t[0])) {
    const fin = [...t].findIndex((c, i) => i > 0 && CIERRA.includes(c));
    if (fin > 0) {
      const chars = [...t];
      const dentro = chars.slice(1, fin).join("").trim();
      const resto = chars.slice(fin + 1).join("").trim().replace(/^[,;.\-–—]\s*/, "");
      // Si lo que sigue tiene palabras es un comentario; si son emojis o signos, va con la frase
      if (dentro && /\p{L}{2,}/u.test(resto)) return { dice: dentro, comentario: resto };
      if (dentro) t = `${dentro}${resto ? ` ${resto}` : ""}`;
    }
  }
  return { dice: t.replace(/^["“”«»]+|["“”«»]+$/g, "").trim() };
}

const HABLANTE = /@([^@:\n;"“”]{1,30}?)\s*[:\-–—]\s*/gu;

export function partesFrase(texto: string): Partes {
  const t = (texto ?? "").trim();
  const marcas = [...t.matchAll(HABLANTE)];
  if (!marcas.length) {
    // '@Risen "sacame esta verga de aca"': la mención adelante de la frase entre comillas sobra
    const sinMencion = t.replace(/^@[^\s@"“”]+\s+(?=["“«])/u, "");
    return { lineas: [{ quien: null, ...separarComentario(sinMencion) }] };
  }
  const contexto = t.slice(0, marcas[0].index).trim().replace(/[;,]+$/, "").trim();
  const lineas: Linea[] = marcas.map((m, i) => {
    const desde = m.index! + m[0].length;
    const hasta = i + 1 < marcas.length ? marcas[i + 1].index! : t.length;
    return { quien: m[1].trim(), ...separarComentario(t.slice(desde, hasta)) };
  });
  // "@pepe: frase" de una sola persona al principio: es una frase común
  if (lineas.length === 1 && !contexto) return { lineas: [{ ...lineas[0], quien: null }] };
  return { contexto: contexto || undefined, lineas };
}

/** Versión en una línea, para listas y opciones: "Laucha: Feli si te reís… / Pipe: Y qué querés…" */
export function fraseEnUnaLinea(texto: string) {
  const p = partesFrase(texto);
  return p.lineas.map((l) => (l.quien ? `${l.quien}: ${l.dice}` : l.dice)).join(" / ");
}

/** Si la descripción de un nominado es una frase anotada (y no un dato como "Anotó 8 veces a…") */
export function esFraseNominado(f: { origen?: string | null; discordUrl?: string | null; descripcion?: string | null }) {
  const d = f.descripcion ?? "";
  return f.origen === "mensual" || (f.origen === "automatica" && Boolean(f.discordUrl) && d.length > 0 && !/^\d/.test(d) && !/^(Anotó|Llegó|Lo anotaron|Mandó|Pasó de) /.test(d));
}
