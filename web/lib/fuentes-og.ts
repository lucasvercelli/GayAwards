import { readFile } from "node:fs/promises";
import { join } from "node:path";

// Fuentes para las imágenes que arma la página (tarjeta de Tu año, diplomas). Satori no lee woff2.
export async function fuentes() {
  const leer = (f: string) => readFile(join(process.cwd(), "assets/fuentes", f));
  const [disco, o4, o7, o8, oe, oc4, oc8] = await Promise.all([
    leer("shrikhand-latin-400-normal.woff"),
    leer("onest-latin-400-normal.woff"),
    leer("onest-latin-700-normal.woff"),
    leer("onest-latin-800-normal.woff"),
    leer("onest-latin-ext-400-normal.woff"),
    leer("onest-cyrillic-400-normal.woff"),
    leer("onest-cyrillic-800-normal.woff"),
  ]);
  return [
    { name: "Disco", data: disco, weight: 400 as const, style: "normal" as const },
    { name: "Onest", data: o4, weight: 400 as const, style: "normal" as const },
    { name: "Onest", data: o7, weight: 700 as const, style: "normal" as const },
    { name: "Onest", data: o8, weight: 800 as const, style: "normal" as const },
    { name: "Onest", data: oe, weight: 400 as const, style: "normal" as const },
    { name: "Onest", data: oc4, weight: 400 as const, style: "normal" as const },
    { name: "Onest", data: oc8, weight: 800 as const, style: "normal" as const },
  ];
}
