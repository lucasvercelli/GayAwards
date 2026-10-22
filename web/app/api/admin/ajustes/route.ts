import { and, eq } from "drizzle-orm";
import { db, dbLista } from "@/lib/db";
import { ajustesAuto } from "@/lib/schema";
import { error, json, soloAdmin } from "@/lib/api";

// Cambios a mano en los nominados de una categoría automática
type Cuerpo = { categoriaId?: string; claveFila?: string; nombre?: string | null; descripcion?: string | null; oculto?: boolean };

export async function POST(req: Request) {
  const a = await soloAdmin();
  if (a.error) return a.error;
  const b = (await req.json().catch(() => null)) as Cuerpo | null;
  if (!b?.categoriaId || !b.claveFila) return error("Faltan datos.");
  await dbLista();
  const [ya] = await db
    .select()
    .from(ajustesAuto)
    .where(and(eq(ajustesAuto.categoriaId, b.categoriaId), eq(ajustesAuto.claveFila, b.claveFila)));
  const datos = {
    nombre: b.nombre !== undefined ? b.nombre?.trim() || null : (ya?.nombre ?? null),
    descripcion: b.descripcion !== undefined ? (b.descripcion === null ? null : b.descripcion.trim()) : (ya?.descripcion ?? null),
    oculto: b.oculto ?? ya?.oculto ?? false,
  };
  await db
    .insert(ajustesAuto)
    .values({ categoriaId: b.categoriaId, claveFila: b.claveFila, ...datos })
    .onConflictDoUpdate({ target: [ajustesAuto.categoriaId, ajustesAuto.claveFila], set: datos });
  return json({ ok: true });
}

// Sin claveFila: vuelve a mostrar a todos los que se sacaron. Con claveFila: vuelve esa fila al original.
export async function DELETE(req: Request) {
  const a = await soloAdmin();
  if (a.error) return a.error;
  const b = (await req.json().catch(() => null)) as Cuerpo | null;
  if (!b?.categoriaId) return error("Falta la categoría.");
  await dbLista();
  if (b.claveFila) {
    await db.delete(ajustesAuto).where(and(eq(ajustesAuto.categoriaId, b.categoriaId), eq(ajustesAuto.claveFila, b.claveFila)));
  } else {
    await db.update(ajustesAuto).set({ oculto: false }).where(eq(ajustesAuto.categoriaId, b.categoriaId));
  }
  return json({ ok: true });
}
