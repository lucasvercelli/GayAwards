// Lecturas a la API de Discord usando el token del bot (mismo bot que corre en Render).

const API = "https://discord.com/api/v10";

export type MensajeDiscord = {
  id: string;
  channel_id: string;
  content: string;
  author: { id: string; username: string; global_name?: string | null };
  mentions: { id: string; username: string; global_name?: string | null }[];
  attachments: { url: string; content_type?: string; filename: string }[];
  embeds: { image?: { url: string }; thumbnail?: { url: string } }[];
  timestamp: string;
};

/** "https://discord.com/channels/G/C/M" → { guildId, channelId, messageId } */
export function parsearLinkDiscord(link: string) {
  const m = link.trim().match(/discord(?:app)?\.com\/channels\/(\d+|@me)\/(\d+)\/(\d+)/);
  if (!m) return null;
  return { guildId: m[1], channelId: m[2], messageId: m[3] };
}

export async function traerMensaje(channelId: string, messageId: string): Promise<MensajeDiscord | null> {
  const token = process.env.DISCORD_BOT_TOKEN;
  if (!token) return null;
  const res = await fetch(`${API}/channels/${channelId}/messages/${messageId}`, {
    headers: { Authorization: `Bot ${token}` },
    cache: "no-store",
  });
  if (!res.ok) return null;
  return (await res.json()) as MensajeDiscord;
}

export function primeraImagen(m: MensajeDiscord): string | null {
  const adj = m.attachments.find(
    (a) => a.content_type?.startsWith("image/") || /\.(png|jpe?g|gif|webp)$/i.test(a.filename)
  );
  if (adj) return adj.url;
  for (const e of m.embeds) {
    if (e.image?.url) return e.image.url;
    if (e.thumbnail?.url) return e.thumbnail.url;
  }
  return null;
}

export function nombreDe(u: { username: string; global_name?: string | null }) {
  return u.global_name || u.username;
}

/**
 * Separa una anotación con formato "@pepe: se me resbaló y se me metió".
 * Devuelve quién lo dijo (la mención) y la frase limpia.
 */
export function separarFrase(m: MensajeDiscord) {
  let texto = m.content;
  for (const u of m.mentions) {
    texto = texto.replace(new RegExp(`<@!?${u.id}>`, "g"), `@${nombreDe(u)}`);
  }
  const acusado = m.mentions[0] ? nombreDe(m.mentions[0]) : null;
  let frase = texto.trim();
  if (acusado) {
    const prefijo = new RegExp(`^@${acusado.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\s*[:\\-–—]?\\s*`);
    frase = frase.replace(prefijo, "").trim();
  }
  return { acusado, frase };
}
