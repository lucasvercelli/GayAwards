# Gay Awards 🏳️‍🌈

Los premios del grupo. Funcionan con dos piezas:

| Pieza | Qué hace | Dónde corre |
|---|---|---|
| **Bot** (carpeta `bot` del escritorio) | Lee el canal de frases. El día 1 de cada mes publica la encuesta con las 10 frases más reaccionadas, anuncia al ganador y lo manda a la página. Sube las estadísticas del año todos los días. | Render |
| **Página** (`web/`) | Login con Discord (solo miembros del servidor), votación de fin de año, gala para revelar ganadores, Putoms (la frase ganadora de cada mes) y panel de admin. | Vercel + Turso |

## Cómo funciona el año

1. **Durante el mes** anotan frases en el canal como siempre: `@pepe: se me resbaló y se me metió`. Las que les gustan, las reaccionan.
2. **El día 1 a las 12:00** el bot publica solo la encuesta del mes anterior con las 10 frases con más reacciones (si no llegan a 10 con reacciones, completa al azar). Dura 24 horas.
3. **Cuando cierra**, el bot responde con la ganadora (o las empatadas, que pasan todas) y la manda a la página como nominada a **Puto de Oro**.
4. **En diciembre** cargás o revisás los nominados en `/admin`, elegís los ganadores de las categorías de jurado y abrís la votación.
5. **La noche de la gala** cerrás la votación y abrís el **modo pantalla** (`/gala/pantalla`, botón en Admin) en la tele: intro, cada categoría con sus nominados, redoble, ganador con confeti y cierre con todos los ganadores. Se maneja con → / ← (o click), F para pantalla completa y M para el sonido. Si se recarga, sigue donde estaba. Si querés que cada uno lo vea en su celu, publicá los resultados y entran a `/gala`.
6. **Después de la gala** prendés **Tu año** en Admin: cada uno ve su resumen tipo Wrapped en `/tu-anio` y lo puede guardar como imagen.

## Categorías

En Admin cada categoría tiene un tipo, y el orden de la lista (flechas ↑ ↓) es el orden de la votación y de la gala:

- **Se vota**: la vota todo el grupo en la página (Dúo Gay, Puto de Oro, etc.).
- **Elige el jurado**: cargan los nominados y marcan el ganador con **Elegir ganador**. No se vota; se revela en la gala.
- **Automática**: la calcula el bot con lo que pasa en el canal. Ya vienen creadas:
  - **Stalker de Oro**: el que más anotó a una misma persona.
  - **Ovación de Oro**: la frase con más reacciones del año.
  - **Reincidente**: el que más veces llegó a la encuesta del mes.
  - **Frases Consecutivas**: más frases seguidas del mismo, sin que haya una frase de otra persona en el medio (no importa si fueron en días distintos).
  - **Revelación del Año**: el que más creció en anotaciones respecto del año anterior. Necesita dos años de datos: este año aparece "sin datos" y no sale en la gala; arranca sola el año que viene.

  También se puede crear una automática de "el más anotado" o "el que más anota" si alguna vez quieren que esas salgan solas.

Si algún mes querés elegir las frases a mano, usá `/generar_encuesta` en Discord.

## Comandos del bot

Solo los pueden usar los IDs de `ADMIN_DISCORD_IDS` (la misma lista que los admins de la página, cargada también en Render). A cualquier otro el bot le contesta que es solo para admins. Para que ni siquiera les aparezcan: Ajustes del servidor → Integraciones → el bot → permitir solo a esos usuarios.

| Comando | Para qué |
|---|---|
| `/generar_encuesta [mes] [horas]` | Elegir a mano las frases (con páginas, sin el límite de 25). |
| `/encuesta_automatica [mes] [forzar] [horas]` | Publicar ya la encuesta automática. `horas:1` sirve para probar. |
| `/cerrar_encuesta` | Anunciar ya los ganadores de encuestas terminadas (igual lo hace solo cada 20 min). |
| `/estadisticas [año]` | Ranking del año + CSV para Excel. También actualiza la página. |
| `/recopilar_imagenes [año]` | HTML con todas las imágenes del año. |
| `/importar_encuestas_viejas [canal] [año] [pregunta] [confirmar]` | Carga en la página a los ganadores de las encuestas mensuales que hicieron antes (a mano o con el bot viejo). Primero muestra una vista previa; con `confirmar: True` lo carga. No escribe en ningún canal y no duplica. |

`mes` acepta `septiembre`, `septiembre 2025`, `9` o `2026-09`.

---

## Puesta en marcha

### 1. Discord Developer Portal

Usá la **misma aplicación** que ya tiene el bot ([discord.com/developers/applications](https://discord.com/developers/applications)).

- **Bot → Privileged Gateway Intents:** activá *Message Content Intent*.
- **OAuth2:** copiá el *Client ID* y el *Client Secret* (para el login de la página) y en *Redirects* agregá:
  - `http://localhost:3000/api/auth/callback/discord`
  - `https://TU-DOMINIO.vercel.app/api/auth/callback/discord`
- **Permisos del bot en el canal:** ver canal, leer historial, enviar mensajes, **enviar encuestas**, agregar reacciones y mencionar @everyone.
- **ID del servidor:** en Discord, Ajustes → Avanzado → Modo desarrollador. Después, click derecho en el servidor → Copiar ID.

### 2. Base de datos (Turso, gratis)

1. Creá una cuenta en [turso.tech](https://turso.tech) y una base (por ejemplo `gay-awards`).
2. Copiá la **URL** (`libsql://...`) y generá un **token**.

Las tablas y las categorías iniciales se crean solas la primera vez que alguien entra.

### 3. Página en Vercel

1. En Vercel: *Add New → Project* → importá el repo `GayAwards`.
2. **Root Directory:** `web`.
3. **Environment Variables:** todas las de [`web/.env.example`](web/.env.example). La clave `BOT_API_KEY` la inventás vos y va igual en el bot.
4. Deploy. Después de tener el dominio, actualizá `NEXTAUTH_URL` y el redirect en Discord.

### 4. Bot en Render

En el servicio que ya tenías:

- **Start command:** `python bot.py`
- **Environment:** las de `.env.example` del bot (`DISCORD_TOKEN`, `CANAL_ID`, `WEB_URL`, `BOT_API_KEY`, `ADMIN_DISCORD_IDS`).
- El plan gratis de Render apaga el servicio si no recibe visitas en 15 minutos. Para que el bot no se duerma, creá un monitor gratis en [UptimeRobot](https://uptimerobot.com) que visite la URL del servicio cada 5 minutos. Si igual se duerme el día 1, no pasa nada: cuando vuelve (hasta el día 7) publica la encuesta pendiente.

---

## Probar en tu PC

**Página**

```bash
cd web
npm install
copy .env.example .env.local   # y completá DISCORD_CLIENT_ID, DISCORD_CLIENT_SECRET, NEXTAUTH_SECRET
npm run dev
```

Abrí http://localhost:3000. En tu PC la base es el archivo `web/premios.db`, no hace falta Turso.

**Bot**

```bash
cd bot
pip install -r requirements.txt
copy .env.example .env         # y completá DISCORD_TOKEN
python bot.py
python -m unittest test_frases.py   # pruebas de la lógica
```

## Cómo está hecha la página

- Next.js 16 + Tailwind 4, NextAuth con Discord, Drizzle + libSQL (archivo local o Turso).
- `lib/db.ts` crea las tablas y carga las categorías iniciales. `lib/datos.ts` tiene las consultas.
- Rutas para el bot: `POST /api/bot/ganadores` y `POST /api/bot/estadisticas`, protegidas con `Authorization: Bearer BOT_API_KEY`. Las estadísticas incluyen los premios automáticos y los datos de "Tu año" de cada persona (guardados por ID de Discord).
- `lib/premios.ts` arma los nominados de las categorías automáticas; `app/gala/pantalla` es el modo pantalla (sonidos sintetizados en `lib/sonidos.ts`, sin archivos).
- El año de la edición es el actual, salvo en enero y febrero, que toma el anterior (por si la gala es a principio de año).
- Las capturas que vienen de Discord se muestran por `/api/imagen/[id]`, que pide el mensaje de nuevo con el bot: los links de Discord vencen a las 24 horas y así nunca se rompen.
- Admins de la página: solo los IDs de Discord de `ADMIN_DISCORD_IDS` (separados por coma). Se revisa en cada visita, así que agregar o sacar a alguien funciona al toque (después del redeploy).
