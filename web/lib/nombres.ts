// Igual que normalizar() del bot: minúsculas, sin acentos, sin signos
export function normalClave(t: string) {
  return t
    .normalize("NFD")
    .replace(/\p{Mn}/gu, "")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}_@ ]+/gu, " ")
    .split(/\s+/)
    .filter(Boolean)
    .join(" ")
    .replace(/^@/, "");
}

// "onore=Tomi" por línea. Devuelve los pares válidos y las líneas que no se entendieron.
export function parsearApodos(texto: string) {
  const pares: { clave: string; nombre: string }[] = [];
  const malas: string[] = [];
  for (const linea of texto.split(/\r?\n/)) {
    const l = linea.trim();
    if (!l) continue;
    const m = l.match(/^(.+?)\s*(?:=|:|->|→)\s*(.+)$/);
    const clave = m ? normalClave(m[1]) : "";
    if (!m || !clave || !m[2].trim()) {
      malas.push(l);
      continue;
    }
    pares.push({ clave, nombre: m[2].trim() });
  }
  return { pares, malas };
}
