import type { Config } from "@/lib/datos";
import { categoriasConNominados, guardarConfig, leerConfig, quienVotoQue, resultados } from "@/lib/datos";
import { db, dbLista } from "@/lib/db";
import { votos } from "@/lib/schema";
import { error, json, soloAdmin } from "@/lib/api";

export const dynamic = "force-dynamic";

// Todo lo del panel de admin en un solo pedido
export async function GET() {
  const a = await soloAdmin();
  if (a.error) return a.error;
  const [config, res, categorias, quien] = await Promise.all([
    leerConfig(),
    resultados(),
    categoriasConNominados(),
    quienVotoQue(),
  ]);
  // Quién votó (sin decir a quién votó)
  const porVotante = new Map<string, { nombre: string; categorias: number; ultimo: number }>();
  for (const v of quien) {
    const x = porVotante.get(v.votante) ?? { nombre: v.votante, categorias: 0, ultimo: 0 };
    x.categorias++;
    x.ultimo = Math.max(x.ultimo, v.actualizadoEn);
    porVotante.set(v.votante, x);
  }
  return json({
    config,
    resultados: res,
    categorias,
    votantes: [...porVotante.values()].sort((a, b) => b.ultimo - a.ultimo),
    discordConfigurado: Boolean(process.env.DISCORD_BOT_TOKEN),
  });
}

// Abrir/cerrar votación, publicar resultados y la cuenta regresiva
export async function PATCH(req: Request) {
  const a = await soloAdmin();
  if (a.error) return a.error;
  const body = (await req.json().catch(() => ({}))) as Partial<Config>;
  return json({ config: await guardarConfig(body) });
}

// Borrar todos los votos (para arrancar una edición nueva)
export async function DELETE(req: Request) {
  const a = await soloAdmin();
  if (a.error) return a.error;
  const { confirmar } = (await req.json().catch(() => ({}))) as { confirmar?: string };
  if (confirmar !== "BORRAR") return error("Para borrar todos los votos mandá confirmar: BORRAR");
  await dbLista();
  await db.delete(votos);
  return json({ ok: true });
}
