import { soloAdmin } from "@/lib/api";
import { traerMensaje } from "@/lib/discord";

// Los links de Discord vencen: se pide el mensaje con el bot y se redirige al link fresco.
const cache = new Map<string, { urls: string[]; vence: number }>();

export async function GET(req: Request) {
  const a = await soloAdmin();
  if (a.error) return a.error;
  const p = new URL(req.url).searchParams;
  const canal = p.get("c") ?? "";
  const mensaje = p.get("m") ?? "";
  const i = Number(p.get("i") ?? 0) || 0;
  if (!/^\d{5,25}$/.test(canal) || !/^\d{5,25}$/.test(mensaje)) return new Response("Falta el mensaje", { status: 400 });

  const clave = `${canal}/${mensaje}`;
  let c = cache.get(clave);
  if (!c || c.vence < Date.now()) {
    const m = await traerMensaje(canal, mensaje);
    if (!m) return new Response("No encontré el mensaje", { status: 404 });
    const urls = m.attachments
      .filter((x) => x.content_type?.startsWith("image/") || /\.(png|jpe?g|gif|webp)$/i.test(x.filename))
      .map((x) => x.url);
    c = { urls, vence: Date.now() + 6 * 60 * 60 * 1000 };
    cache.set(clave, c);
  }
  const url = c.urls[i] ?? c.urls[0];
  if (!url) return new Response("Sin imagen", { status: 404 });
  return new Response(null, { status: 302, headers: { Location: url, "Cache-Control": "private, max-age=3600" } });
}
