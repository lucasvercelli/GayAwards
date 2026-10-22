"use client";
// Sonidos de la gala, sintetizados con Web Audio (no hace falta ningún archivo).

let ctx: AudioContext | null = null;
let ruidoBlanco: AudioBuffer | null = null;

function audio() {
  if (typeof window === "undefined") return null;
  if (!ctx) {
    const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
  }
  if (ctx.state === "suspended") void ctx.resume();
  return ctx;
}

/** Llamar en el primer click/tecla: los navegadores no dejan sonar nada antes */
export function despertarAudio() {
  audio();
}

function ruido(c: AudioContext) {
  if (ruidoBlanco) return ruidoBlanco;
  const largo = c.sampleRate * 3;
  ruidoBlanco = c.createBuffer(1, largo, c.sampleRate);
  const d = ruidoBlanco.getChannelData(0);
  for (let i = 0; i < largo; i++) d[i] = Math.random() * 2 - 1;
  return ruidoBlanco;
}

function salida(c: AudioContext, volumen = 0.9) {
  const g = c.createGain();
  g.gain.value = volumen;
  const comp = c.createDynamicsCompressor();
  g.connect(comp).connect(c.destination);
  return g;
}

/** Redoble de tambor que va creciendo. Devuelve una función para cortarlo. */
export function redoble(segundos: number) {
  const c = audio();
  if (!c) return () => {};
  const master = salida(c, 1);
  const inicio = c.currentTime + 0.02;
  const golpes = Math.floor(segundos * 24);
  const fuentes: AudioBufferSourceNode[] = [];
  for (let i = 0; i < golpes; i++) {
    const t = inicio + i / 24 + (Math.random() - 0.5) * 0.006;
    const avance = i / golpes;
    const src = c.createBufferSource();
    src.buffer = ruido(c);
    const bp = c.createBiquadFilter();
    bp.type = "bandpass";
    bp.frequency.value = 1700 + Math.random() * 300;
    bp.Q.value = 0.9;
    const g = c.createGain();
    const pico = 0.06 + avance * avance * 0.5;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(pico, t + 0.004);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.07);
    src.connect(bp).connect(g).connect(master);
    src.start(t, Math.random() * 2, 0.08);
    fuentes.push(src);
  }
  return () => {
    const ahora = c.currentTime;
    master.gain.setTargetAtTime(0, ahora, 0.02);
    fuentes.forEach((f) => {
      try {
        f.stop(ahora + 0.1);
      } catch {
        /* ya terminó */
      }
    });
  };
}

/** Platillo + golpe de bombo: el momento de la revelación */
export function platillo() {
  const c = audio();
  if (!c) return;
  const t = c.currentTime + 0.01;
  const master = salida(c, 0.9);

  const src = c.createBufferSource();
  src.buffer = ruido(c);
  const hp = c.createBiquadFilter();
  hp.type = "highpass";
  hp.frequency.value = 5200;
  const g = c.createGain();
  g.gain.setValueAtTime(0.7, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + 2.8);
  src.connect(hp).connect(g).connect(master);
  src.start(t, 0, 3);

  const bombo = c.createOscillator();
  bombo.type = "sine";
  bombo.frequency.setValueAtTime(140, t);
  bombo.frequency.exponentialRampToValueAtTime(42, t + 0.35);
  const gb = c.createGain();
  gb.gain.setValueAtTime(0.9, t);
  gb.gain.exponentialRampToValueAtTime(0.0001, t + 0.6);
  bombo.connect(gb).connect(master);
  bombo.start(t);
  bombo.stop(t + 0.7);
}

/** Acorde de fanfarria ("ta-ráaa") */
export function fanfarria() {
  const c = audio();
  if (!c) return;
  const master = salida(c, 0.35);
  const lp = c.createBiquadFilter();
  lp.type = "lowpass";
  lp.frequency.value = 2600;
  lp.connect(master);
  const t = c.currentTime + 0.05;
  const notas: [number, number, number][] = [
    [523.25, 0, 0.18],
    [659.25, 0.12, 0.18],
    [783.99, 0.24, 0.18],
    [1046.5, 0.38, 1.3],
    [783.99, 0.38, 1.3],
    [659.25, 0.38, 1.3],
  ];
  for (const [f, desde, dur] of notas) {
    for (const det of [-6, 6]) {
      const o = c.createOscillator();
      o.type = "sawtooth";
      o.frequency.value = f;
      o.detune.value = det;
      const g = c.createGain();
      g.gain.setValueAtTime(0.0001, t + desde);
      g.gain.exponentialRampToValueAtTime(0.18, t + desde + 0.03);
      g.gain.setValueAtTime(0.18, t + desde + dur * 0.6);
      g.gain.exponentialRampToValueAtTime(0.0001, t + desde + dur);
      o.connect(g).connect(lp);
      o.start(t + desde);
      o.stop(t + desde + dur + 0.05);
    }
  }
}

/** Ráfaga de aire para las transiciones */
export function whoosh() {
  const c = audio();
  if (!c) return;
  const t = c.currentTime + 0.01;
  const master = salida(c, 0.5);
  const src = c.createBufferSource();
  src.buffer = ruido(c);
  const bp = c.createBiquadFilter();
  bp.type = "bandpass";
  bp.Q.value = 1.2;
  bp.frequency.setValueAtTime(250, t);
  bp.frequency.exponentialRampToValueAtTime(3200, t + 0.45);
  bp.frequency.exponentialRampToValueAtTime(600, t + 0.9);
  const g = c.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(0.6, t + 0.35);
  g.gain.exponentialRampToValueAtTime(0.0001, t + 0.95);
  src.connect(bp).connect(g).connect(master);
  src.start(t, Math.random(), 1);
}

/** Campanita suave cuando aparece cada nominado */
export function tin(indice = 0) {
  const c = audio();
  if (!c) return;
  const t = c.currentTime + 0.01;
  const master = salida(c, 0.25);
  const escala = [880, 987.77, 1108.73, 1318.51, 1479.98, 1760];
  const o = c.createOscillator();
  o.type = "triangle";
  o.frequency.value = escala[indice % escala.length];
  const g = c.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(0.5, t + 0.01);
  g.gain.exponentialRampToValueAtTime(0.0001, t + 0.5);
  o.connect(g).connect(master);
  o.start(t);
  o.stop(t + 0.55);
}
