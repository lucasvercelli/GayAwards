"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { signOut, useSession } from "next-auth/react";

const LINKS = [
  { href: "/", texto: "Votar" },
  { href: "/putoms", texto: "Putoms" },
  { href: "/gala", texto: "Gala" },
  { href: "/tu-anio", texto: "Tu año" },
];

/** Encabezado común de las páginas internas */
export function Marco({ children, ancho = "max-w-5xl" }: { children: React.ReactNode; ancho?: string }) {
  const { data } = useSession();
  const ruta = usePathname();
  const links = data?.user?.esAdmin
    ? [...LINKS, { href: "/salon", texto: "Salón" }, { href: "/datos", texto: "Datos" }, { href: "/admin", texto: "Admin" }]
    : LINKS;

  return (
    <div className="relative min-h-dvh flex flex-col isolate">
      {/* Fondo: manchas de color que flotan despacito */}
      <div className="fondo-vivo" aria-hidden>
        <span /><span /><span />
      </div>
      <div className="franjas h-1.5" aria-hidden>
        <span /><span /><span /><span /><span /><span />
      </div>
      <header className={`${ancho} w-full mx-auto px-4 sm:px-6 py-4 flex flex-wrap items-center gap-x-6 gap-y-3`}>
        <Link href="/" className="disco text-2xl holo mr-auto logo-salta">
          Gay Awards
        </Link>
        <nav className="flex flex-wrap gap-1 text-sm font-semibold order-3 sm:order-none w-full sm:w-auto">
          {links.map((l) => {
            const activo = l.href === "/" ? ruta === "/" : ruta.startsWith(l.href);
            return (
              <Link
                key={l.href}
                href={l.href}
                aria-current={activo ? "page" : undefined}
                className={`px-2.5 sm:px-3 py-1.5 rounded-full whitespace-nowrap transition-colors ${
                  activo ? "bg-crema text-noche shadow-[0_0_18px_rgba(255,242,250,.35)]" : "text-lila hover:text-crema hover:bg-white/5"
                }`}
              >
                {l.texto}
              </Link>
            );
          })}
        </nav>
        {data?.user && (
          <div className="flex items-center gap-2">
            {data.user.image && (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={data.user.image} alt="" className="w-8 h-8 rounded-full ring-2 ring-chicle/60" />
            )}
            <button onClick={() => signOut({ callbackUrl: "/" })} className="text-sm text-lila hover:text-crema">
              Salir
            </button>
          </div>
        )}
      </header>
      <main className={`${ancho} w-full mx-auto px-4 sm:px-6 pb-24 flex-1`}>{children}</main>
    </div>
  );
}

export function Cargando({ texto = "Cargando…" }: { texto?: string }) {
  return (
    <div className="min-h-[50dvh] grid place-items-center">
      <div className="flex flex-col items-center gap-4">
        <div className="franjas w-24 h-10 rounded-md overflow-hidden animate-pulse" aria-hidden>
          <span /><span /><span /><span /><span /><span />
        </div>
        <p className="text-lila">{texto}</p>
      </div>
    </div>
  );
}
