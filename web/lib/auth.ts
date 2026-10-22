import type { NextAuthOptions } from "next-auth";
import { getServerSession } from "next-auth";
import DiscordProvider from "next-auth/providers/discord";

// Permisos de Discord que te hacen admin de la página: Administrador o Gestionar servidor
const PERM_ADMINISTRADOR = BigInt(0x8);
const PERM_GESTIONAR_SERVIDOR = BigInt(0x20);

type GuildParcial = { id: string; owner: boolean; permissions: string };

function lista(env?: string) {
  return (env ?? "").split(",").map((s) => s.trim()).filter(Boolean);
}

export const authOptions: NextAuthOptions = {
  providers: [
    DiscordProvider({
      clientId: process.env.DISCORD_CLIENT_ID ?? "",
      clientSecret: process.env.DISCORD_CLIENT_SECRET ?? "",
      authorization: { params: { scope: "identify guilds" } },
    }),
  ],
  session: { strategy: "jwt" },
  pages: { error: "/" },
  callbacks: {
    async signIn({ account, profile }) {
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

      const perms = BigInt(guild.permissions ?? "0");
      const esAdmin =
        guild.owner ||
        (perms & PERM_ADMINISTRADOR) !== BigInt(0) ||
        (perms & PERM_GESTIONAR_SERVIDOR) !== BigInt(0) ||
        lista(process.env.ADMIN_DISCORD_IDS).includes(String((profile as { id?: string } | undefined)?.id ?? ""));
      // Lo guardamos en el account para leerlo en el callback jwt
      (account as Record<string, unknown>).esAdmin = esAdmin;
      return true;
    },
    async jwt({ token, account, profile }) {
      if (account && profile) {
        const p = profile as { id: string; username: string; global_name?: string | null };
        token.discordId = p.id;
        token.name = p.global_name || p.username;
        token.esAdmin =
          Boolean((account as Record<string, unknown>).esAdmin) ||
          lista(process.env.ADMIN_DISCORD_IDS).includes(p.id);
      }
      return token;
    },
    async session({ session, token }) {
      if (session.user) {
        session.user.id = String(token.discordId ?? "");
        session.user.esAdmin = Boolean(token.esAdmin);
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
