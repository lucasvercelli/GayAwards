import type { NextAuthOptions } from "next-auth";
import { getServerSession } from "next-auth";
import DiscordProvider from "next-auth/providers/discord";

type GuildParcial = { id: string };

/** Admins de la página: solo los IDs de Discord de ADMIN_DISCORD_IDS (separados por coma). */
export function esAdminId(id?: string | null) {
  if (!id) return false;
  return (process.env.ADMIN_DISCORD_IDS ?? "").split(",").map((s) => s.trim()).includes(id);
}

export const authOptions: NextAuthOptions = {
  providers: [
    DiscordProvider({
      clientId: process.env.DISCORD_CLIENT_ID ?? "",
      clientSecret: process.env.DISCORD_CLIENT_SECRET ?? "",
      authorization: { params: { scope: "identify guilds" } },
      // Discord ahora devuelve un id_token (OpenID) junto al access_token, y la librería
      // intenta validarlo y falla ("issuer must be configured"). Pedimos el token a mano
      // y nos quedamos solo con lo que usamos.
      token: {
        url: "https://discord.com/api/oauth2/token",
        async request({ params, provider, checks }) {
          const cuerpo = new URLSearchParams({
            grant_type: "authorization_code",
            code: String(params.code ?? ""),
            redirect_uri: provider.callbackUrl,
            client_id: process.env.DISCORD_CLIENT_ID ?? "",
            client_secret: process.env.DISCORD_CLIENT_SECRET ?? "",
          });
          if (checks.code_verifier) cuerpo.set("code_verifier", checks.code_verifier);
          const res = await fetch("https://discord.com/api/oauth2/token", {
            method: "POST",
            headers: { "Content-Type": "application/x-www-form-urlencoded" },
            body: cuerpo,
          });
          const datos = await res.json();
          if (!res.ok) throw new Error(`Discord rechazó el login: ${JSON.stringify(datos)}`);
          // eslint-disable-next-line @typescript-eslint/no-unused-vars
          const { id_token, ...tokens } = datos;
          return { tokens };
        },
      },
    }),
  ],
  session: { strategy: "jwt" },
  pages: { error: "/" },
  callbacks: {
    // Solo entran los miembros del servidor
    async signIn({ account }) {
      const guildId = process.env.DISCORD_GUILD_ID;
      if (!guildId) return true; // sin servidor configurado entra cualquiera (útil para probar)
      if (!account?.access_token) return false;

      const res = await fetch("https://discord.com/api/v10/users/@me/guilds", {
        headers: { Authorization: `Bearer ${account.access_token}` },
      });
      if (!res.ok) return false;
      const guilds = (await res.json()) as GuildParcial[];
      const guild = guilds.find((g) => g.id === guildId);
      if (!guild) return "/?error=NoMiembro";
      return true;
    },
    async jwt({ token, account, profile }) {
      if (account && profile) {
        const p = profile as { id: string; username: string; global_name?: string | null };
        token.discordId = p.id;
        token.name = p.global_name || p.username;
      }
      return token;
    },
    async session({ session, token }) {
      if (session.user) {
        session.user.id = String(token.discordId ?? "");
        // Se calcula en cada pedido: si sacás a alguien de la lista, deja de ser admin al toque
        session.user.esAdmin = esAdminId(session.user.id);
      }
      return session;
    },
  },
};

export function sesion() {
  return getServerSession(authOptions);
}

export function noAutorizado(msg = "Tenés que iniciar sesión.", status = 401) {
  return Response.json({ error: msg }, { status });
}

/** Devuelve el usuario logueado o null */
export async function usuarioActual() {
  const s = await sesion();
  if (!s?.user?.id) return null;
  return { id: s.user.id, nombre: s.user.name ?? "Anónimo", esAdmin: Boolean(s.user.esAdmin) };
}
