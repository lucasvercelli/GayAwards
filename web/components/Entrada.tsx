"use client";
import { signIn } from "next-auth/react";
import { useSearchParams } from "next/navigation";
import { Suspense } from "react";

const ERRORES: Record<string, string> = {
  NoMiembro: "Tu cuenta de Discord no está en el servidor del grupo. Entrá con la cuenta que usás ahí.",
  AccessDenied: "Tu cuenta de Discord no está en el servidor del grupo. Entrá con la cuenta que usás ahí.",
  OAuthCallback: "Discord no respondió bien. Probá entrar de nuevo.",
};

function MensajeError() {
  const p = useSearchParams();
  const e = p.get("error");
  if (!e) return null;
  return (
    <p role="alert" className="mt-6 max-w-md text-sm bg-rojo/20 border border-rojo/50 rounded-xl px-4 py-3">
      {ERRORES[e] ?? "No pudiste entrar. Probá de nuevo."}
    </p>
  );
}

/** Pantalla de entrada: franjas que barren y el título holográfico */
export function Entrada() {
  const anio = new Date().getFullYear();
  return (
    <main className="relative min-h-dvh overflow-hidden flex flex-col justify-center px-4 sm:px-10 py-16">
      {/* Las seis franjas cruzan en diagonal */}
      <div
        aria-hidden
        className="franjas barrido absolute left-[-20%] right-[-20%] top-1/2 h-[46vh] -translate-y-1/2 -rotate-[8deg] opacity-90"
      >
        <span /><span /><span /><span /><span /><span />
      </div>
      <div aria-hidden className="absolute inset-0 bg-noche/55" />

      <div className="relative max-w-5xl w-full mx-auto">
        <p className="aparecer text-lila text-lg mb-4" style={{ animationDelay: "0.6s" }}>
          Edición {anio}
        </p>
        <h1 className="disco holo text-[clamp(4.5rem,17vw,13rem)] aparecer" style={{ animationDelay: "0.75s" }}>
          Gay
          <br />
          Awards
        </h1>
        <p className="aparecer mt-6 max-w-xl text-xl text-crema/90" style={{ animationDelay: "1s" }}>
          Todo lo que dijeron este año quedó anotado. Ahora toca votar quién fue el más putazo.
        </p>
        <div className="aparecer mt-10 flex flex-wrap items-center gap-4" style={{ animationDelay: "1.15s" }}>
          <button onClick={() => signIn("discord")} className="btn btn-chicle text-lg">
            <svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor" aria-hidden>
              <path d="M20.3 4.4A19.6 19.6 0 0 0 15.4 3l-.6 1.3a18 18 0 0 0-5.6 0L8.6 3a19.6 19.6 0 0 0-4.9 1.5C.6 9.1-.3 13.6.1 18.1A19.8 19.8 0 0 0 6.1 21l1.3-2a12.7 12.7 0 0 1-2-1l.5-.4a14 14 0 0 0 12.2 0l.5.4c-.6.4-1.3.7-2 1l1.3 2a19.7 19.7 0 0 0 6-3c.5-5.2-.8-9.7-3.6-13.6ZM8 15.4c-1.2 0-2.2-1.1-2.2-2.4S6.8 10.6 8 10.6s2.2 1.1 2.2 2.4-1 2.4-2.2 2.4Zm8 0c-1.2 0-2.2-1.1-2.2-2.4s1-2.4 2.2-2.4 2.2 1.1 2.2 2.4-1 2.4-2.2 2.4Z" />
            </svg>
            Entrar con Discord
          </button>
          <span className="text-sm text-lila">Solo para los del servidor.</span>
        </div>
        <Suspense>
          <MensajeError />
        </Suspense>
      </div>
    </main>
  );
}
