import type { Persona } from "./premios";

/** La "personalidad del año" de cada uno, según sus números (para Tu año y su tarjeta) */
export function personalidad(p: Persona, mesesGanados: number): { nombre: string; texto: string } {
  const fotos = p.fotos ?? 0;
  if (mesesGanados >= 2) return { nombre: "La Leyenda", texto: `Ganaste ${mesesGanados} PUTOM. No hay nada más que decir.` };
  if (p.racha >= 4) return { nombre: "La Ametralladora", texto: `${p.racha} frases seguidas. Nadie te pudo parar.` };
  if (fotos >= 5 && fotos >= p.anoto) return { nombre: "El Paparazzi", texto: `${fotos} capturas. Nada se te escapa.` };
  if (p.anoto >= 5 && p.anoto >= p.anotado * 2) return { nombre: "El Buchón", texto: "Anotás mucho más de lo que te anotan. Sospechoso." };
  if (p.anotado >= 5 && p.anotado >= p.anoto * 2) return { nombre: "La Musa", texto: "Todos te anotan y vos ni te gastás. Inspirás." };
  if (p.finalista >= 2 && mesesGanados === 0) return { nombre: "El Eterno Finalista", texto: `${p.finalista} veces en la encuesta y ninguna corona. Todavía.` };
  if (p.anotado + p.anoto <= 3) return { nombre: "El Santo", texto: "Casi no apareciste. ¿Qué estás escondiendo?" };
  return { nombre: "El Equilibrado", texto: "Anotás y te anotan parejo. Das y recibís." };
}
