import { ImageResponse } from "next/og";
import type { NextRequest } from "next/server";
import { usuarioActual } from "@/lib/auth";
import { error, esElBot } from "@/lib/api";
import { leerConfig } from "@/lib/datos";
import { fuentes } from "@/lib/fuentes-og";
import { premiosDeLaGala } from "@/lib/ganadores";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const ORO = "#b8860b";
const VIOLETA = "#3a1a6b";
const FRANJAS = ["#e40303", "#ff8c00", "#ffed00", "#008026", "#24408e", "#732982"];

function Estrella({ tam, color = ORO }: { tam: number; color?: string }) {
  return (
    <svg width={tam} height={tam} viewBox="0 0 24 24">
      <path d="M12 0 L14.6 9.4 L24 12 L14.6 14.6 L12 24 L9.4 14.6 L0 12 L9.4 9.4 Z" fill={color} />
    </svg>
  );
}

function Sello({ anio }: { anio: number }) {
  // Sello dorado con borde dentado
  const puntas = Array.from({ length: 24 }, (_, i) => {
    const a = (i / 24) * Math.PI * 2;
    const r1 = 100, r2 = 88;
    const a2 = a + Math.PI / 24;
    return `${100 + r1 * Math.cos(a)},${100 + r1 * Math.sin(a)} ${100 + r2 * Math.cos(a2)},${100 + r2 * Math.sin(a2)}`;
  }).join(" ");
  return (
    <div style={{ display: "flex", position: "relative", width: 200, height: 200, alignItems: "center", justifyContent: "center" }}>
      <svg width="200" height="200" viewBox="0 0 200 200" style={{ position: "absolute", top: 0, left: 0 }}>
        <defs>
          <linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#ffe08a" />
            <stop offset="0.5" stopColor="#d4a017" />
            <stop offset="1" stopColor="#8a6100" />
          </linearGradient>
        </defs>
        <polygon points={puntas} fill="url(#g)" />
        <circle cx="100" cy="100" r="72" fill="none" stroke="#fff3c4" strokeWidth="3" />
        <circle cx="100" cy="100" r="64" fill="none" stroke="#8a6100" strokeWidth="1.5" />
      </svg>
      <div style={{ display: "flex", flexDirection: "column", alignItems: "center", color: "#4a3200" }}>
        <span style={{ fontFamily: "Disco", fontSize: 26, lineHeight: 1 }}>Gay</span>
        <span style={{ fontFamily: "Disco", fontSize: 26, lineHeight: 1 }}>Awards</span>
        <span style={{ fontSize: 22, fontWeight: 800, marginTop: 4 }}>{anio}</span>
      </div>
    </div>
  );
}

function Firma({ nombre, cargo = "JURADO" }: { nombre: string; cargo?: string }) {
  return (
    <div style={{ display: "flex", flexDirection: "column", alignItems: "center", width: 360 }}>
      <span style={{ fontFamily: "Disco", fontSize: 40, color: VIOLETA, opacity: 0.85, transform: "rotate(-4deg)", marginBottom: -6 }}>
        {nombre}
      </span>
      <div style={{ width: 320, height: 2, background: VIOLETA, opacity: 0.6, display: "flex" }} />
      <span style={{ fontSize: 22, color: VIOLETA, marginTop: 8, letterSpacing: 2 }}>{cargo}</span>
    </div>
  );
}

// Diploma para un ganador: /api/diploma/{categoria}?n=0 (con empate, n elige a cuál)
export async function GET(req: NextRequest, ctx: RouteContext<"/api/diploma/[categoria]">) {
  const anioPedido = Number(req.nextUrl.searchParams.get("anio")) || undefined;
  const gala = await premiosDeLaGala(anioPedido);
  if (!gala) return error("No hay ganadores de ese año.", 404);
  if (!esElBot(req)) {
    const u = await usuarioActual();
    if (!u) return error("Tenés que iniciar sesión.", 401);
    // Los de galas pasadas los ve cualquiera; los de este año, cuando se publican
    if (!gala.archivo && !u.esAdmin && !(await leerConfig()).resultadosPublicos)
      return error("Los ganadores todavía no se publicaron.", 403);
  }
  const { categoria } = await ctx.params;
  const n = Number(req.nextUrl.searchParams.get("n") ?? 0);
  const { anio, premios, jurado, fecha } = gala;
  const premio = premios.find((p) => p.categoriaId === categoria);
  const g = premio?.ganadores[n];
  if (!premio || !g) return error("Esa categoría no tiene ganador todavía.", 404);

  // Si no se sabe quiénes son los admins, una sola firma genérica
  const firmas = jurado.length ? jurado : ["El Jurado"];
  const tamNombre = g.nombre.length <= 10 ? 150 : g.nombre.length <= 18 ? 112 : 84;
  const tamPremio = premio.titulo.length <= 16 ? 76 : premio.titulo.length <= 26 ? 60 : 46;
  const frase = g.frase ? (g.frase.length > 140 ? `${g.frase.slice(0, 137)}…` : g.frase) : null;

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          padding: 34,
          background: "radial-gradient(circle at 50% 40%, #fffaf0 0%, #f7ead0 70%, #efdcb6 100%)",
          fontFamily: "Onest",
        }}
      >
        {/* Marco dorado doble */}
        <div
          style={{
            display: "flex",
            flex: 1,
            padding: 14,
            border: `10px solid ${ORO}`,
            borderRadius: 18,
          }}
        >
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              flex: 1,
              alignItems: "center",
              position: "relative",
              border: `2px solid ${ORO}`,
              borderRadius: 8,
              padding: "36px 80px 30px",
            }}
          >
            {/* Franjas arriba */}
            <div style={{ display: "flex", position: "absolute", top: 0, left: 0, right: 0, height: 10 }}>
              {FRANJAS.map((c) => (
                <div key={c} style={{ flex: 1, background: c, display: "flex" }} />
              ))}
            </div>
            {/* Estrellas en las esquinas */}
            <div style={{ display: "flex", position: "absolute", top: 30, left: 30 }}><Estrella tam={44} /></div>
            <div style={{ display: "flex", position: "absolute", top: 30, right: 30 }}><Estrella tam={44} /></div>
            <div style={{ display: "flex", position: "absolute", bottom: 30, left: 30 }}><Estrella tam={44} /></div>
            <div style={{ display: "flex", position: "absolute", bottom: 30, right: 30 }}><Estrella tam={44} /></div>

            <div
              style={{
                fontFamily: "Disco",
                fontSize: 64,
                marginTop: 18,
                backgroundImage: "linear-gradient(90deg, #8a6100, #e0b43a, #8a6100)",
                backgroundClip: "text",
                color: "transparent",
                display: "flex",
              }}
            >
              Gay Awards {anio}
            </div>
            <div style={{ display: "flex", alignItems: "center", marginTop: 6 }}>
              <div style={{ width: 120, height: 2, background: ORO, display: "flex" }} />
              <span style={{ fontSize: 26, letterSpacing: 10, color: VIOLETA, fontWeight: 700, margin: "0 20px" }}>DIPLOMA DE HONOR</span>
              <div style={{ width: 120, height: 2, background: ORO, display: "flex" }} />
            </div>

            {/* El centro del diploma ocupa el espacio libre, centrado */}
            <div style={{ display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", flex: 1, width: "100%" }}>
            <span style={{ fontSize: 32, color: "#5b4a6b" }}>Se certifica que</span>
            <span style={{ fontFamily: "Disco", fontSize: tamNombre, color: VIOLETA, lineHeight: 1.05, marginTop: 6, textAlign: "center" }}>
              {g.nombre}
            </span>
            <span style={{ fontSize: 32, color: "#5b4a6b", marginTop: 10 }}>
              {/ & | y /i.test(g.nombre) ? "obtuvieron el premio" : "obtuvo el premio"}
            </span>
            <span
              style={{
                fontFamily: "Disco",
                fontSize: tamPremio,
                marginTop: 6,
                lineHeight: 1.1,
                textAlign: "center",
                backgroundImage: "linear-gradient(90deg, #c2187a, #7b2fbf)",
                backgroundClip: "text",
                color: "transparent",
              }}
            >
              {premio.titulo}
            </span>
            {frase && (
              <span style={{ fontSize: 30, fontStyle: "italic", color: "#3d2f4a", marginTop: 18, maxWidth: 1100, textAlign: "center", lineHeight: 1.3 }}>
                “{frase}”
              </span>
            )}
            </div>

            {/* Firmas y sello */}
            <div style={{ display: "flex", alignItems: "flex-end", justifyContent: "space-between", width: "100%", padding: "0 40px" }}>
              <Firma nombre={firmas[0]} cargo={jurado.length ? "JURADO" : "GAY AWARDS"} />
              <div style={{ display: "flex", flexDirection: "column", alignItems: "center" }}>
                <Sello anio={anio} />
                <span style={{ fontSize: 22, color: "#5b4a6b", marginTop: 10 }}>{fecha}</span>
              </div>
              {firmas[1] ? <Firma nombre={firmas[1]} /> : <div style={{ display: "flex", width: 360 }} />}
            </div>
          </div>
        </div>
      </div>
    ),
    {
      width: 1754,
      height: 1240,
      fonts: await fuentes(),
      emoji: "twemoji",
      headers: { "Content-Disposition": `inline; filename="diploma-${categoria}-${n}.png"`, "Cache-Control": "no-store" },
    }
  );
}
