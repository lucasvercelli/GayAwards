import { db, dbLista } from "@/lib/db";
import { ajustesAuto, apodos, categorias, config, correcciones, estadisticas, nominados, votos } from "@/lib/schema";
import { soloAdmin } from "@/lib/api";

export const dynamic = "force-dynamic";

// Copia de seguridad: todo lo de la base en un JSON para bajar (antes de la gala, por las dudas)
export async function GET() {
  const a = await soloAdmin();
  if (a.error) return a.error;
  await dbLista();
  const [cats, noms, vots, est, corr, ajus, apod, conf] = await Promise.all([
    db.select().from(categorias),
    db.select().from(nominados),
    db.select().from(votos),
    db.select().from(estadisticas),
    db.select().from(correcciones),
    db.select().from(ajustesAuto),
    db.select().from(apodos),
    db.select().from(config),
  ]);
  const ahora = new Date();
  const copia = {
    hecha: ahora.toISOString(),
    por: a.usuario.nombre ?? a.usuario.id,
    tablas: {
      categorias: cats,
      nominados: noms,
      votos: vots,
      estadisticas: est,
      correcciones: corr,
      ajustes_auto: ajus,
      apodos: apod,
      config: conf,
    },
  };
  const fecha = ahora.toISOString().slice(0, 10);
  return new Response(JSON.stringify(copia, null, 1), {
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Content-Disposition": `attachment; filename="gay-awards-copia-${fecha}.json"`,
      "Cache-Control": "no-store",
    },
  });
}
