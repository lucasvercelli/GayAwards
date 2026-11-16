import { resultados, leerConfig } from "@/lib/datos";
import { anioEdicion, leerPersonas } from "@/lib/premios";
import { esFraseNominado, fraseEnUnaLinea } from "@/lib/frase";
import { leerArchivo } from "@/lib/archivo";

// Los ganadores de la gala, listos para diplomas y trofeos
export type Ganador = { id: number; nombre: string; frase: string | null };
export type Premio = { categoriaId: string; titulo: string; ganadores: Ganador[] };

/** Los premios de la gala de este año (de los resultados) o de un año anterior (del archivo) */
export async function premiosDeLaGala(
  anioPedido?: number
): Promise<{ anio: number; premios: Premio[]; jurado: string[]; fecha: string; archivo: boolean } | null> {
  if (anioPedido && anioPedido !== anioEdicion()) {
    const a = await leerArchivo(anioPedido);
    if (!a) return null;
    return {
      anio: a.anio,
      archivo: true,
      premios: a.premios.map((p) => ({
        categoriaId: p.categoriaId,
        titulo: p.titulo,
        ganadores: p.ganadores.map((g, i) => ({ id: i, nombre: g.nombre, frase: g.frase })),
      })),
      jurado: await firmasDelJurado(anioEdicion()),
      fecha: `diciembre de ${a.anio}`,
    };
  }
  const [r, config] = await Promise.all([resultados(), leerConfig()]);
  const anio = r.anio ?? anioEdicion();
  const premios = r.categorias
    .map((c) => ({
      categoriaId: c.id,
      titulo: c.titulo,
      ganadores: c.resultados
        .filter((f) => f.ganador)
        .map((f) => ({ id: f.id, nombre: f.nombre, frase: esFraseNominado(f) ? fraseEnUnaLinea(f.descripcion) : null })),
    }))
    .filter((p) => p.ganadores.length);

  const jurado = await firmasDelJurado(anio);

  const fecha = new Date(config.fechaGala ?? Date.now()).toLocaleDateString("es-AR", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "America/Argentina/Buenos_Aires",
  });
  return { anio, premios, jurado, fecha, archivo: false };
}

/** Las firmas del jurado: los admins, con el nombre que tienen en Tu año */
async function firmasDelJurado(anio: number) {
  const personas = (await leerPersonas(anio)) ?? {};
  return (process.env.ADMIN_DISCORD_IDS ?? "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean)
    .map((id) => personas[id]?.nombre)
    .filter((n): n is string => Boolean(n))
    .slice(0, 2);
}
