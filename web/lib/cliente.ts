"use client";
import confetti from "canvas-confetti";

export const COLORES_ORGULLO = ["#e40303", "#ff8c00", "#ffed00", "#008026", "#24408e", "#732982"];
export const FRANJA_CLARA = ["#ff6b6b", "#ffaa4d", "#fff06a", "#4cd787", "#8fb0ff", "#d79bf0"];

const MESES = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];

export function nombreMes(mes?: string | null) {
  if (!mes) return "";
  const [anio, m] = mes.split("-");
  return `${MESES[Number(m) - 1] ?? mes} ${anio}`;
}

export async function pedir<T = unknown>(url: string, init?: RequestInit & { body?: BodyInit | null }): Promise<T> {
  const res = await fetch(url, {
    ...init,
    headers: { "Content-Type": "application/json", ...(init?.headers ?? {}) },
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error((data as { error?: string }).error ?? `Error ${res.status}`);
  return data as T;
}

const sinMovimiento = () =>
  typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Estallido de confeti donde hiciste click */
export function confetiEn(x: number, y: number, fuerza = 1) {
  if (sinMovimiento()) return;
  confetti({
    particleCount: Math.round(80 * fuerza),
    spread: 70 + 20 * fuerza,
    startVelocity: 30 + 10 * fuerza,
    origin: { x: x / window.innerWidth, y: y / window.innerHeight },
    colors: COLORES_ORGULLO,
    zIndex: 9999,
  });
}

/** Lluvia de confeti desde los dos costados (para ganadores) */
export function confetiGanador() {
  if (sinMovimiento()) return;
  const fin = Date.now() + 1800;
  (function cuadro() {
    confetti({ particleCount: 6, angle: 60, spread: 60, origin: { x: 0, y: 0.7 }, colors: COLORES_ORGULLO, zIndex: 9999 });
    confetti({ particleCount: 6, angle: 120, spread: 60, origin: { x: 1, y: 0.7 }, colors: COLORES_ORGULLO, zIndex: 9999 });
    if (Date.now() < fin) requestAnimationFrame(cuadro);
  })();
}
