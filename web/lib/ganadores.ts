import { resultados, leerConfig } from "@/lib/datos";
import { anioEdicion, leerPersonas } from "@/lib/premios";
import { esFraseNominado, fraseEnUnaLinea } from "@/lib/frase";

// Los ganadores de la gala, listos para diplomas y trofeos
export type Ganador = { id: number; nombre: string; frase: string | null };
export type Premio = { categoriaId: string; titulo: string; ganadores: Ganador[] };

export async function premiosDeLaGala(): Promise<{ anio: number; premios: Premio[]; jurado: string[]; fecha: string }> {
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

  // Las firmas del jurado: los admins, con el nombre que tienen en Tu año
  const personas = (await leerPersonas(anio)) ?? {};
  const jurado = (process.env.ADMIN_DISCORD_IDS ?? "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean)
    .map((id) => personas[id]?.nombre)
    .filter((n): n is string => Boolean(n))
    .slice(0, 2);

  const fecha = new Date(config.fechaGala ?? Date.now()).toLocaleDateString("es-AR", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "America/Argentina/Buenos_Aires",
  });
  return { anio, premios, jurado, fecha };
}
