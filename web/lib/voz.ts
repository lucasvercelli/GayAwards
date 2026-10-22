"use client";
// Leer frases en voz alta con la voz del navegador (sin archivos ni servicios).

function vozEnCastellano(): SpeechSynthesisVoice | null {
  const voces = window.speechSynthesis.getVoices();
  const orden = ["es-AR", "es-419", "es-US", "es-MX", "es-ES"];
  for (const l of orden) {
    const v = voces.find((x) => x.lang === l || x.lang.replace("_", "-") === l);
    if (v) return v;
  }
  return voces.find((x) => x.lang.toLowerCase().startsWith("es")) ?? null;
}

const sinEmojis = (t: string) => t.replace(/\p{Extended_Pictographic}|‍|️/gu, "").replace(/\s+/g, " ").trim();

export function hayVoz() {
  return typeof window !== "undefined" && "speechSynthesis" in window;
}

/** Lee los textos uno atrás del otro. Corta lo que se estaba leyendo. */
export function hablar(textos: string[], { pausa = 0 }: { pausa?: number } = {}) {
  if (!hayVoz()) return;
  const s = window.speechSynthesis;
  s.cancel();
  const voz = vozEnCastellano();
  const decir = () =>
    textos.map(sinEmojis).filter(Boolean).forEach((t) => {
      const u = new SpeechSynthesisUtterance(t);
      if (voz) u.voice = voz;
      u.lang = voz?.lang ?? "es-AR";
      u.rate = 0.95;
      u.pitch = 1.05;
      s.speak(u);
    });
  if (pausa) setTimeout(decir, pausa);
  else decir();
}

export function callar() {
  if (hayVoz()) window.speechSynthesis.cancel();
}
