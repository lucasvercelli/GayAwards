import { usuarioActual } from "./auth";

export function json(data: unknown, status = 200) {
  return Response.json(data, { status });
}

export function error(msg: string, status = 400) {
  return Response.json({ error: msg }, { status });
}

/** Para rutas de admin: devuelve el usuario o una Response de error */
export async function soloAdmin() {
  const u = await usuarioActual();
  if (!u) return { error: error("Tenés que iniciar sesión.", 401) };
  if (!u.esAdmin) return { error: error("Solo los admins del servidor pueden hacer esto.", 403) };
  return { usuario: u };
}

/** Para rutas que usa el bot: Authorization: Bearer <BOT_API_KEY> */
export function esElBot(req: Request) {
  const clave = process.env.BOT_API_KEY;
  if (!clave) return false;
  return req.headers.get("authorization") === `Bearer ${clave}`;
}

export function slug(texto: string) {
  return texto
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40);
}
