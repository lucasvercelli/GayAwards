"use client";
import { useEffect, useRef } from "react";
import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";

/**
 * Trofeo dorado en 3D (un penecito, o la copa clásica) que gira, con una placa en la base que lleva grabados el premio y el nombre.
 * Se puede girar arrastrando. Con "reducir movimiento" no gira solo.
 */
export type Forma = "pene" | "curvo" | "chibi" | "copa";

type Mats = { oro: THREE.Material; rosa: THREE.Material; ojo: THREE.Material; rubor: THREE.Material };

/** La cabeza: un perfil con el borde marcado y la punta redonda */
function cabeza(r: number) {
  const p = [
    [0.0, 0.0], [r * 0.92, 0.0], [r * 1.18, 0.06], [r * 1.24, 0.16], [r * 1.18, 0.42], [r * 0.98, 0.62],
    [r * 0.66, 0.78], [r * 0.3, 0.86], [r * 0.08, 0.84], [0.0, 0.8],
  ].map(([x, y]) => new THREE.Vector2(x, y));
  return new THREE.LatheGeometry(p, 72);
}

function bolitas(m: Mats, radio: number, y: number, separacion: number, z = 0.12) {
  const g = new THREE.Group();
  for (const lado of [-1, 1]) {
    const bola = new THREE.Mesh(new THREE.SphereGeometry(radio, 48, 32), m.oro);
    // Un poco caídas y no idénticas, para que no parezcan dos pelotas
    bola.position.set(lado * separacion, y + (lado < 0 ? -0.05 : 0.02), z);
    bola.scale.set(1, 1.08, 0.92);
    bola.rotation.z = lado * 0.15;
    g.add(bola);
  }
  return g;
}

function armarPene(forma: Forma, m: Mats) {
  const g = new THREE.Group();
  if (forma === "chibi") {
    // Dibujito: petiso, gordito, cabeza grande con carita
    g.add(bolitas(m, 0.46, 1.42, 0.44, 0.22));
    const tronco = new THREE.Mesh(
      new THREE.LatheGeometry(
        [[0, 1.3], [0.52, 1.34], [0.55, 1.8], [0.53, 2.5], [0.5, 2.7]].map(([x, y]) => new THREE.Vector2(x, y)),
        72
      ),
      m.oro
    );
    g.add(tronco);
    const cab = new THREE.Mesh(cabeza(0.5), m.rosa);
    cab.position.y = 2.65;
    cab.scale.set(1.05, 1.15, 1.05);
    g.add(cab);
    // Carita en el tronco, mirando para adelante
    for (const lado of [-1, 1]) {
      const o = new THREE.Mesh(new THREE.SphereGeometry(0.075, 24, 16), m.ojo);
      o.position.set(lado * 0.19, 2.36, 0.5);
      o.scale.set(1, 1.35, 0.6);
      g.add(o);
      const brillo = new THREE.Mesh(new THREE.SphereGeometry(0.025, 12, 8), m.oro);
      brillo.position.set(lado * 0.19 + 0.025, 2.41, 0.545);
      g.add(brillo);
      const cachete = new THREE.Mesh(new THREE.CircleGeometry(0.09, 24), m.rubor);
      cachete.position.set(lado * 0.33, 2.22, 0.475);
      cachete.rotation.y = lado * 0.55;
      g.add(cachete);
    }
    const sonrisa = new THREE.Mesh(new THREE.TorusGeometry(0.1, 0.022, 12, 32, Math.PI), m.ojo);
    sonrisa.position.set(0, 2.22, 0.535);
    sonrisa.rotation.z = Math.PI;
    g.add(sonrisa);
    return g;
  }

  if (forma === "curvo") {
    // Más realista: un poco curvado hacia arriba, con venitas y la cabeza en oro rosa
    g.add(bolitas(m, 0.44, 1.45, 0.37));
    const curva = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 1.3, -0.02),
      new THREE.Vector3(0, 1.9, 0.0),
      new THREE.Vector3(0, 2.5, 0.12),
      new THREE.Vector3(0, 2.95, 0.32),
    ]);
    const radio = 0.35;
    g.add(new THREE.Mesh(new THREE.TubeGeometry(curva, 64, radio, 48, false), m.oro));
    const tapa = new THREE.Mesh(new THREE.SphereGeometry(radio, 32, 16, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), m.oro);
    tapa.position.copy(curva.getPoint(0));
    g.add(tapa);
    // Venitas: siguen la curva por encima de la superficie y serpentean un poco
    const marcos = curva.computeFrenetFrames(64, false);
    for (const [angulo, fase, desde, hasta] of [
      [0.35, 0, 0.08, 0.85],
      [-0.9, 1.7, 0.15, 0.7],
      [2.6, 3.1, 0.2, 0.75],
    ]) {
      const puntos: THREE.Vector3[] = [];
      for (let k = 0; k <= 24; k++) {
        const t = desde + ((hasta - desde) * k) / 24;
        const idx = Math.round(t * 64);
        const a = angulo + Math.sin(t * 9 + fase) * 0.22;
        const dir = marcos.normals[idx].clone().multiplyScalar(Math.cos(a)).add(marcos.binormals[idx].clone().multiplyScalar(Math.sin(a)));
        puntos.push(curva.getPointAt(t).add(dir.multiplyScalar(radio * 0.97)));
      }
      g.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(puntos), 48, 0.03, 8, false), m.oro));
    }
    const cab = new THREE.Mesh(cabeza(radio * 0.98), m.rosa);
    const fin = curva.getPoint(1);
    const tangente = curva.getTangent(1);
    cab.position.copy(fin).add(tangente.clone().multiplyScalar(-0.02));
    cab.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), tangente);
    g.add(cab);
    return g;
  }

  // "pene": el recto, con la cabeza marcada y apenas inclinado
  g.add(bolitas(m, 0.45, 1.46, 0.38));
  const tronco = new THREE.Mesh(
    new THREE.LatheGeometry(
      [[0, 1.3], [0.36, 1.34], [0.39, 1.6], [0.38, 2.3], [0.36, 2.9], [0.35, 2.95]].map(([x, y]) => new THREE.Vector2(x, y)),
      72
    ),
    m.oro
  );
  const cab = new THREE.Mesh(cabeza(0.36), m.oro);
  cab.position.y = 2.92;
  const palo = new THREE.Group();
  palo.add(tronco, cab);
  palo.rotation.x = -0.07;
  palo.position.z = -0.04;
  g.add(palo);
  return g;
}

export function Trofeo3D({
  nombre,
  premio,
  anio,
  className = "",
  zoom = 1,
  forma = "pene",
  quieto = false,
  angulo = 0,
}: {
  nombre: string;
  premio: string;
  anio: number;
  className?: string;
  zoom?: number;
  /** El de los Gay Awards en sus versiones (pene, curvo, chibi) o la copa clásica */
  forma?: Forma;
  /** Sin girar solo (para fotos) y desde qué ángulo arranca */
  quieto?: boolean;
  angulo?: number;
}) {
  const caja = useRef<HTMLDivElement>(null);
  const placa = useRef<((n: string, p: string) => void) | null>(null);
  // Lo último que hay que grabar, para regrabar cuando cargan las fuentes
  const nombreRef = useRef(nombre);
  const premioRef = useRef(premio);

  // La escena se arma una sola vez; cambiar de ganador solo redibuja la placa
  useEffect(() => {
    const el = caja.current;
    if (!el) return;
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    } catch {
      el.textContent = "🏆";
      return;
    }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.1;
    el.appendChild(renderer.domElement);
    renderer.domElement.style.width = "100%";
    renderer.domElement.style.height = "100%";
    renderer.domElement.style.touchAction = "pan-y";

    const escena = new THREE.Scene();
    const pmrem = new THREE.PMREMGenerator(renderer);
    const entorno = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    escena.environment = entorno;

    const camara = new THREE.PerspectiveCamera(32, 1, 0.1, 100);
    camara.position.set(0, 2.3, 9.4 / zoom);
    camara.lookAt(0, 2.0, 0);

    // Luces de colores para que brille "a lo gala"
    escena.add(new THREE.AmbientLight(0xffffff, 0.35));
    const sol = new THREE.DirectionalLight(0xffffff, 2.2);
    sol.position.set(3, 6, 5);
    escena.add(sol);
    const luzRosa = new THREE.PointLight(0xff4fcb, 30, 20);
    luzRosa.position.set(-4, 3, 3);
    escena.add(luzRosa);
    const lila = new THREE.PointLight(0x7b5cff, 30, 20);
    lila.position.set(4, 1.5, -2);
    escena.add(lila);

    const oro = new THREE.MeshStandardMaterial({ color: 0xffc94a, metalness: 1, roughness: 0.2 });
    const marmol = new THREE.MeshStandardMaterial({ color: 0x1d0d33, metalness: 0.3, roughness: 0.25 });
    const rosa = new THREE.MeshStandardMaterial({ color: 0xf4b39a, metalness: 1, roughness: 0.22 }); // oro rosa
    const ojo = new THREE.MeshStandardMaterial({ color: 0x1a0b12, metalness: 0.2, roughness: 0.15 });
    const rubor = new THREE.MeshStandardMaterial({ color: 0xff6fa8, metalness: 0, roughness: 0.6, transparent: true, opacity: 0.75 });
    const trofeo = new THREE.Group();

    // Base de dos escalones
    const base = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.85, 1.7), marmol);
    base.position.y = 0.425;
    trofeo.add(base);
    const base2 = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.22, 1.35), marmol);
    base2.position.y = 0.96;
    trofeo.add(base2);
    const filete = new THREE.Mesh(new THREE.BoxGeometry(2.64, 0.05, 1.74), oro);
    filete.position.y = 0.86;
    trofeo.add(filete);

    if (forma === "copa") {
      // Copa: un perfil que se hace girar (pie, tallo, nudo y copa)
      const perfil = [
        [0.0, 1.07], [0.62, 1.07], [0.62, 1.15], [0.36, 1.24], [0.2, 1.38], [0.16, 1.7], [0.3, 1.8],
        [0.16, 1.9], [0.2, 2.04], [0.5, 2.18], [0.82, 2.45], [0.98, 2.85], [1.05, 3.3], [1.1, 3.38],
        [1.02, 3.38], [0.96, 3.3], [0.88, 2.9], [0.7, 2.55], [0.2, 2.3], [0.0, 2.28],
      ].map(([x, y]) => new THREE.Vector2(x, y));
      const copa = new THREE.Mesh(new THREE.LatheGeometry(perfil, 96), oro);
      trofeo.add(copa);

      // Asas
      for (const lado of [-1, 1]) {
        const asa = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.065, 20, 64, Math.PI * 1.15), oro);
        asa.position.set(lado * 1.0, 2.82, 0);
        // El arco abre hacia la copa: centrado a la derecha (0) o a la izquierda (π)
        asa.rotation.z = lado > 0 ? -Math.PI * 0.575 : Math.PI * 0.425;
        trofeo.add(asa);
      }
    } else {
      trofeo.add(armarPene(forma, { oro, rosa, ojo, rubor }));
    }

    // Estrella que flota arriba
    const silueta = new THREE.Shape();
    for (let i = 0; i < 10; i++) {
      const r = i % 2 ? 0.17 : 0.42;
      const a = (i / 10) * Math.PI * 2 + Math.PI / 2;
      if (i) silueta.lineTo(Math.cos(a) * r, Math.sin(a) * r);
      else silueta.moveTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    const estrella = new THREE.Mesh(
      new THREE.ExtrudeGeometry(silueta, { depth: 0.12, bevelEnabled: true, bevelThickness: 0.04, bevelSize: 0.03, bevelSegments: 3 }),
      oro
    );
    const alturaEstrella = forma === "copa" ? 4.0 : forma === "chibi" ? 4.0 : 4.25;
    estrella.position.set(0, alturaEstrella, -0.06);
    trofeo.add(estrella);

    // Placa grabada (se dibuja en un canvas)
    const lienzo = document.createElement("canvas");
    lienzo.width = 1024;
    lienzo.height = 300;
    const textura = new THREE.CanvasTexture(lienzo);
    textura.colorSpace = THREE.SRGBColorSpace;
    textura.anisotropy = 8;
    const matPlaca = new THREE.MeshStandardMaterial({ map: textura, metalness: 0.75, roughness: 0.3 });
    const chapa = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 0.72), matPlaca);
    chapa.position.set(0, 0.43, 0.856);
    trofeo.add(chapa);

    const dibujar = (n: string, p: string) => {
      const c = lienzo.getContext("2d")!;
      const g = c.createLinearGradient(0, 0, 1024, 300);
      g.addColorStop(0, "#f7d774");
      g.addColorStop(0.5, "#d4a017");
      g.addColorStop(1, "#a87a0a");
      c.fillStyle = g;
      c.fillRect(0, 0, 1024, 300);
      c.strokeStyle = "rgba(70,45,0,.6)";
      c.lineWidth = 6;
      c.strokeRect(14, 14, 996, 272);
      c.fillStyle = "#3b2600";
      c.textAlign = "center";
      c.textBaseline = "middle";
      const ajustar = (texto: string, max: number, fuente: (t: number) => string, inicial: number) => {
        let t = inicial;
        c.font = fuente(t);
        while (c.measureText(texto).width > max && t > 20) c.font = fuente((t -= 4));
      };
      ajustar(p.toUpperCase(), 940, (t) => `800 ${t}px Onest, system-ui, sans-serif`, 62);
      c.fillText(p.toUpperCase(), 512, 72);
      ajustar(n, 950, (t) => `${t}px Shrikhand, Georgia, serif`, 128);
      c.fillText(n, 512, 170);
      c.font = `700 40px Onest, system-ui, sans-serif`;
      c.fillText(`Gay Awards ${anio}`, 512, 258);
      textura.needsUpdate = true;
    };
    placa.current = dibujar;
    dibujar(nombreRef.current, premioRef.current);
    // Cuando terminan de cargar las fuentes, se vuelve a grabar con la letra buena
    document.fonts?.ready.then(() => placa.current?.(nombreRef.current, premioRef.current));

    trofeo.position.y = -0.1;
    escena.add(trofeo);

    // Tamaño
    const ajustarTam = () => {
      const w = el.clientWidth || 1;
      const h = el.clientHeight || 1;
      renderer.setSize(w, h, false);
      camara.aspect = w / h;
      // En pantallas angostas (celular) la cámara se aleja para que entren las asas
      camara.position.z = (9.4 / zoom) * Math.max(1, 0.95 / camara.aspect);
      camara.lookAt(0, 2.0, 0);
      camara.updateProjectionMatrix();
    };
    const ro = new ResizeObserver(ajustarTam);
    ro.observe(el);
    ajustarTam();

    // Arrastrar para girar
    const reducido = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    trofeo.rotation.y = angulo;
    let arrastrando = false;
    let ultimoX = 0;
    let velocidad = quieto ? 0 : 0.6;
    if (reducido) velocidad = 0;
    const bajar = (e: PointerEvent) => {
      arrastrando = true;
      ultimoX = e.clientX;
      renderer.domElement.setPointerCapture(e.pointerId);
    };
    const mover = (e: PointerEvent) => {
      if (!arrastrando) return;
      trofeo.rotation.y += (e.clientX - ultimoX) * 0.012;
      ultimoX = e.clientX;
    };
    const soltar = () => {
      arrastrando = false;
    };
    renderer.domElement.addEventListener("pointerdown", bajar);
    renderer.domElement.addEventListener("pointermove", mover);
    renderer.domElement.addEventListener("pointerup", soltar);
    renderer.domElement.addEventListener("pointercancel", soltar);

    let raf = 0;
    const reloj = new THREE.Clock();
    const cuadro = () => {
      const dt = reloj.getDelta();
      const t = reloj.elapsedTime;
      if (!arrastrando) trofeo.rotation.y += velocidad * dt;
      estrella.rotation.y = t * 1.6;
      estrella.position.y = alturaEstrella + Math.sin(t * 2) * 0.06;
      luzRosa.position.x = Math.sin(t * 0.7) * 4;
      renderer.render(escena, camara);
      raf = requestAnimationFrame(cuadro);
    };
    cuadro();
    // Con la pestaña oculta no se gasta nada
    const visible = () => {
      cancelAnimationFrame(raf);
      if (!document.hidden) {
        reloj.getDelta();
        cuadro();
      }
    };
    document.addEventListener("visibilitychange", visible);

    return () => {
      velocidad = 0;
      cancelAnimationFrame(raf);
      document.removeEventListener("visibilitychange", visible);
      ro.disconnect();
      escena.traverse((o) => {
        if (o instanceof THREE.Mesh) o.geometry.dispose();
      });
      oro.dispose();
      marmol.dispose();
      rosa.dispose();
      ojo.dispose();
      rubor.dispose();
      matPlaca.dispose();
      textura.dispose();
      entorno.dispose();
      pmrem.dispose();
      renderer.dispose();
      renderer.domElement.remove();
      placa.current = null;
    };
  }, [anio, zoom, forma, quieto, angulo]);

  useEffect(() => {
    nombreRef.current = nombre;
    premioRef.current = premio;
    placa.current?.(nombre, premio);
  }, [nombre, premio]);

  return <div ref={caja} className={className} role="img" aria-label={`Trofeo de ${premio} para ${nombre}`} />;
}
