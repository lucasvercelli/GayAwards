import { ImageResponse } from "next/og";
import { fuentes } from "@/lib/fuentes-og";
import type { NextRequest } from "next/server";
import { esAdminId } from "@/lib/auth";
import { error, esElBot } from "@/lib/api";
import { ganadoresDelAnio, leerConfig } from "@/lib/datos";
import { anioEdicion, buscarPersona, leerPersonas } from "@/lib/premios";
import { leerApodos, normalClave } from "@/lib/apodos";
import { personalidad } from "@/lib/personalidad";
import { fraseEnUnaLinea } from "@/lib/frase";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const FRANJAS = ["#e40303", "#ff8c00", "#ffed00", "#008026", "#24408e", "#732982"];
const CLAROS = ["#ff8a8a", "#ffc46b", "#fff27a", "#7fe0a0", "#8fb4ff", "#d29bff"];

// La tarjeta de Tu año como imagen, para que el bot la publique en Discord (/tu_anio)
export async function GET(req: NextRequest, ctx: RouteContext<"/api/bot/tu-anio/[id]">) {
  if (!esElBot(req)) return error("No autorizado", 401);
  const { id } = await ctx.params;
  const pedidoPor = req.nextUrl.searchParams.get("pedido_por");
  const config = await leerConfig();
  if (!config.tuAnioPublico && !esAdminId(pedidoPor)) return error("Tu año todavía no está publicado.", 403);

  const anio = anioEdicion();
  const personas = (await leerPersonas(anio)) ?? {};
  const [idPrincipal, p] = buscarPersona(personas, id) ?? [id, undefined];
  const misIds = new Set([idPrincipal, ...(p?.otros_ids ?? [])]);
  if (!p || (!p.anotado && !p.anoto)) return error("Sin datos", 404);

  const apodos = await leerApodos();
  const real = (t: string) => normalClave(apodos.get(normalClave(t)) ?? t);
  const meses = (await ganadoresDelAnio(anio)).filter((g) =>
    g.discordUserId ? misIds.has(g.discordUserId) : real(g.nombre) === real(p.nombre)
  ).length;

  const filas: [string, string][] = [];
  if (p.anotado) filas.push(["Te anotaron", `${p.anotado} ${p.anotado === 1 ? "vez" : "veces"}`]);
  if (p.anoto) filas.push(["Anotaste", `${p.anoto} ${p.anoto === 1 ? "frase" : "frases"}`]);
  if (p.quien_mas && p.quien_mas.cantidad >= 2) filas.push(["Tu fan", p.quien_mas.nombre]);
  if (p.a_quien_mas) filas.push(["Tu víctima", p.a_quien_mas.nombre]);
  if (p.racha >= 2) filas.push(["Mejor racha", `${p.racha} seguidas`]);
  if (p.finalista) filas.push(["En la encuesta", `${p.finalista} ${p.finalista === 1 ? "vez" : "veces"}`]);
  if (meses) filas.push(["Meses ganados", String(meses)]);

  const frase = p.frase_top ? fraseEnUnaLinea(p.frase_top.texto) : null;
  const tamFrase = !frase ? 0 : frase.length < 40 ? 50 : frase.length < 90 ? 40 : frase.length < 160 ? 32 : 26;
  const tamNombre = p.nombre.length <= 8 ? 150 : p.nombre.length <= 14 ? 110 : 80;

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          position: "relative",
          background: "linear-gradient(160deg, #3a1a6b 0%, #2a1150 45%, #1b0a33 100%)",
          color: "#fff2fa",
          fontFamily: "Onest",
        }}
      >
        {/* manchas de color */}
        <div style={{ position: "absolute", top: -220, right: -160, width: 700, height: 700, borderRadius: 700, background: "rgba(255,79,203,.28)", filter: "blur(120px)", display: "flex" }} />
        <div style={{ position: "absolute", bottom: -260, left: -200, width: 760, height: 760, borderRadius: 760, background: "rgba(123,92,255,.28)", filter: "blur(120px)", display: "flex" }} />
        {/* franjas */}
        <div style={{ position: "absolute", top: 0, right: 0, bottom: 0, width: 26, display: "flex", flexDirection: "column" }}>
          {FRANJAS.map((c) => (
            <div key={c} style={{ flex: 1, background: c, display: "flex" }} />
          ))}
        </div>

        <div style={{ display: "flex", flexDirection: "column", padding: "80px 110px 70px 80px", width: "100%" }}>
          <div
            style={{
              fontFamily: "Disco",
              fontSize: 54,
              backgroundImage: "linear-gradient(90deg, #ff9ad5, #ffd38a, #9ff0c8, #9fc4ff)",
              backgroundClip: "text",
              color: "transparent",
              display: "flex",
            }}
          >
            Gay Awards {anio}
          </div>
          <div style={{ fontFamily: "Disco", fontSize: tamNombre, lineHeight: 1, marginTop: 24, display: "flex" }}>{p.nombre}</div>
          <div style={{ display: "flex", marginTop: 20 }}>
            <div style={{ display: "flex", background: "#ffc93c", color: "#1b0a33", fontSize: 30, fontWeight: 800, borderRadius: 999, padding: "8px 26px" }}>
              {personalidad(p, meses).nombre}
            </div>
          </div>

          {frase && (
            <div style={{ display: "flex", flexDirection: "column", marginTop: 48 }}>
              <div style={{ fontSize: 24, color: "#b9a3e3", letterSpacing: 4, display: "flex" }}>TU FRASE MÁS FESTEJADA</div>
              <div style={{ fontSize: tamFrase, fontWeight: 700, lineHeight: 1.2, marginTop: 14, display: "flex" }}>
                “{frase.length > 220 ? `${frase.slice(0, 217)}…` : frase}”
              </div>
            </div>
          )}

          <div style={{ display: "flex", flexWrap: "wrap", marginTop: "auto", paddingTop: 50 }}>
            {filas.slice(0, 6).map(([k, v], n) => (
              <div key={k} style={{ display: "flex", flexDirection: "column", width: "50%", marginBottom: 34 }}>
                <div style={{ fontSize: 26, color: "#b9a3e3", display: "flex" }}>{k}</div>
                <div style={{ fontSize: 50, fontWeight: 800, color: CLAROS[n % 6], display: "flex" }}>{v}</div>
              </div>
            ))}
          </div>
          <div style={{ fontSize: 24, color: "rgba(255,242,250,.55)", display: "flex" }}>
            {(process.env.NEXTAUTH_URL ?? "gay-awards.vercel.app").replace(/^https?:\/\//, "")}
          </div>
        </div>
      </div>
    ),
    { width: 1080, height: 1350, fonts: await fuentes(), emoji: "twemoji" }
  );
}
