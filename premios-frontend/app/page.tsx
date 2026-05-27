"use client";
import { useSession, signIn, signOut } from "next-auth/react";
import { useState, useEffect } from "react";

// 🌈 LA LISTA DE TERNAS Y NOMINADOS
const TERNAS = [
  {
    id: "duo-gay",
    titulo: "👯‍♂️ 1. Dúo Gay del Año",
    descripcion: "Las parejas que más dieron de qué hablar este año.",
    nominados: [
      { id: "pareja-1", nombre: "Lucas & Mati", descripcion: "Inseparables hasta para ir al baño. Comparten el gloss.", emoji: "💅" },
      { id: "pareja-2", nombre: "Fede & Tomi", descripcion: "Se pelean, se bloquean y se arreglan en la misma noche.", emoji: "🔥" },
      { id: "pareja-3", nombre: "Ale & Nico", descripcion: "El combo perfecto de chisme, veneno y drama.", emoji: "🐍" },
      { id: "pareja-4", nombre: "Santi & Fran", descripcion: "Combinan los outfits para salir sin avisarse.", emoji: "✨" },
    ]
  },
  {
    id: "inventor",
    titulo: "🧠 2. Inventor del Año",
    descripcion: "Para el que tira las mejores excusas o inventa los planes más falopa.",
    nominados: [
      { id: "inv-1", nombre: "Candidato A", descripcion: "Por la excusa de 'me quedé dormido' a las 9 PM.", emoji: "🛌" },
      { id: "inv-2", nombre: "Candidato B", descripcion: "Por inventar previas que terminan en la nada misma.", emoji: "🤡" },
    ]
  },
  {
    id: "escritor",
    titulo: "✍️ 3. Escritor del Año",
    descripcion: "Esa persona que te manda un testamento por WhatsApp cada vez que hay bardo.",
    nominados: [
      { id: "esc-1", nombre: "Candidato A", descripcion: "Revivió la literatura con 8 audios y 5 textos largos.", emoji: "📜" },
      { id: "esc-2", nombre: "Candidato B", descripcion: "Usa puntos y comas cuando está enojada.", emoji: "✒️" },
    ]
  },
  {
    id: "screenshot",
    titulo: "📸 4. Mejor Screenshot",
    descripcion: "La captura de pantalla que arruinó reputaciones o nos hizo estallar.",
    nominados: [
      { id: "ss-1", nombre: "El escrache del finde", descripcion: "Ese mensaje borrado que se llegó a leer.", emoji: "📱" },
      { id: "ss-2", nombre: "La traición", descripcion: "Cuando mandó captura al grupo equivocado.", emoji: "🖼️" },
    ]
  },
  {
    id: "puto-de-oro",
    titulo: "👑 5. Puto de Oro",
    descripcion: "El galardón máximo. La reina indiscutida, legend and star.",
    nominados: [
      { id: "oro-1", nombre: "Candidato A", descripcion: "Sirvió, devoró y no dejó migajas en todo el año.", emoji: "🌟" },
      { id: "oro-2", nombre: "Candidato B", descripcion: "Simplemente la más icónica de la juntada.", emoji: "🏆" },
    ]
  }
];

export default function Home() {
  const { data: session } = useSession();
  const [isMounted, setIsMounted] = useState(false);
  
  // ESTADOS DEL WIZARD (MULTIPASO)
  const [paso, setPaso] = useState(0); 
  const [votos, setVotos] = useState<Record<string, any>>({}); 
  const [isSubmitting, setIsSubmitting] = useState(false); // Estado para el botón de carga

  useEffect(() => {
    setIsMounted(true);
  }, []);

  const floatingIcons = [
    { icon: "🦄", animation: "animate-float-slow" },
    { icon: "✨", animation: "animate-float-medium" },
    { icon: "🌈", animation: "animate-float-fast" },
    { icon: "💅", animation: "animate-float-slow" },
    { icon: "👑", animation: "animate-float-medium" },
    { icon: "🔥", animation: "animate-float-fast" },
  ];

  if (!session) {
    return (
      <main className="flex min-h-screen flex-col items-center justify-center bg-gradient-to-br from-violet-950 via-purple-900 to-fuchsia-950 p-6 text-white overflow-hidden relative selection:bg-fuchsia-500 selection:text-white">
        {isMounted && floatingIcons.map((item, index) => (
          <div key={index} className={`absolute text-6xl opacity-30 ${item.animation}`} style={{ top: `${Math.random() * 80 + 10}%`, left: `${Math.random() * 80 + 10}%`, animationDelay: `${Math.random() * 5}s` }}>
            {item.icon}
          </div>
        ))}
        <div className="z-10 flex flex-col items-center bg-white/10 backdrop-blur-xl border border-white/20 p-10 md:p-16 rounded-3xl shadow-[0_0_80px_rgba(217,70,239,0.5)] animate-fade-in-up">
          <h1 className="text-5xl md:text-8xl font-black mb-8 text-center text-transparent bg-clip-text bg-gradient-to-r from-red-500 via-yellow-400 via-green-400 via-blue-500 via-purple-500 to-red-500 animate-rainbow-text-pulse drop-shadow-2xl uppercase tracking-wider leading-none">
            Premios <br /> de la cuerpa
          </h1>
          <p className="mb-12 text-fuchsia-100 text-center max-w-xl text-xl font-medium">
            ¡Llegó el momento de votar, mi ciela! Inicia sesión para garantizar que esta elección sea transparente. ✨💅👑
          </p>
          <button onClick={() => signIn("google")} className="group relative overflow-hidden bg-white text-purple-900 font-black py-5 px-12 rounded-full hover:scale-110 transition-all duration-300 shadow-[0_0_30px_rgba(255,255,255,0.6)] active:scale-95">
            <span className="relative z-10 flex items-center gap-3 text-lg">
              Ingresar con Google 🏳️‍🌈 <span className="group-hover:animate-wiggle">🎉</span>
            </span>
            <div className="absolute inset-0 h-full w-full bg-gradient-to-r from-transparent via-white/60 to-transparent -translate-x-full group-hover:animate-shimmer"></div>
          </button>
        </div>
      </main>
    );
  }

  const irAlSiguiente = () => setPaso(paso + 1);
  const irAlResumen = () => setPaso(TERNAS.length + 1);

  // 🚀 LA MAGIA SUCEDE ACÁ: Enviar datos a Laravel
  const confirmarVotos = async () => {
    if (Object.keys(votos).length === 0) {
      alert("¡No votaste en ninguna categoría, reina! 🛑 Vuelve atrás y elige a alguien.");
      return;
    }

    setIsSubmitting(true);

    // Preparamos el paquete de datos
    const payload = {
      user_email: session.user?.email,
      user_name: session.user?.name,
      votes: Object.entries(votos).map(([categoriaId, nominado]) => ({
        category_id: categoriaId,
        nominee_id: nominado.id
      }))
    };

    try {
      // Le pegamos a tu servidor local de Laravel
      const response = await fetch("http://127.0.0.1:8000/api/votes", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Accept": "application/json",
        },
        body: JSON.stringify(payload),
      });

      if (response.ok) {
        // Si Laravel responde con un 200 OK, pasamos a la pantalla de agradecimiento
        setPaso(TERNAS.length + 2);
      } else {
        const errorData = await response.json();
        alert(`Hubo un drama guardando los votos: ${errorData.message || "Error desconocido"}`);
      }
    } catch (error) {
      console.error("Error de conexión:", error);
      alert("No me pude comunicar con Laravel. ¿Te aseguraste de correr 'php artisan serve'? 🔌");
    } finally {
      setIsSubmitting(false);
    }
  };

  const ternaActual = paso > 0 && paso <= TERNAS.length ? TERNAS[paso - 1] : null;
  const votoActual = ternaActual ? votos[ternaActual.id] : null;

  return (
    <main className="min-h-screen bg-gradient-to-b from-slate-950 via-purple-950 to-slate-950 text-white p-6 md:p-12 font-sans selection:bg-pink-500 selection:text-white relative">
      <div className="max-w-6xl mx-auto">
        
        {paso <= TERNAS.length + 1 && (
          <header className="flex flex-col md:flex-row justify-between items-center mb-16 bg-white/5 backdrop-blur-md border border-white/10 p-7 rounded-3xl shadow-xl animate-fade-in-down relative z-10">
            <div className="text-center md:text-left mb-5 md:mb-0">
              <h1 className="text-4xl font-black text-transparent bg-clip-text bg-gradient-to-r from-pink-400 via-violet-400 to-pink-400 animate-rainbow-text">
                ¡Hola, {session.user?.name}! 💅👑
              </h1>
              <p className="text-fuchsia-300 font-semibold mt-1 text-lg">Sirviendo votos y devorando categorías.</p>
            </div>
            <button onClick={() => signOut()} className="text-md font-bold bg-white/10 hover:bg-white/20 border border-white/20 px-8 py-3 rounded-full transition-all hover:shadow-[0_0_20px_rgba(255,255,255,0.4)] hover:-translate-y-1 active:scale-95">
              Cerrar Sesión 👋
            </button>
          </header>
        )}

        {/* PASO 0: Menú Principal */}
        {paso === 0 && (
          <section className="text-center py-20 animate-fade-in-up">
            <div className="text-8xl mb-8 animate-wiggle">🏆</div>
            <h2 className="text-5xl font-black mb-6 drop-shadow-lg text-white">¡Bienvenide a la votación!</h2>
            <p className="text-xl text-fuchsia-200 mb-12 max-w-2xl mx-auto">
              Tenés {TERNAS.length} categorías por delante. Pensá bien tus votos porque acá las traiciones quedan registradas. ¿Estás listx para servir?
            </p>
            <button onClick={irAlSiguiente} className="bg-gradient-to-r from-pink-600 to-purple-600 hover:from-pink-500 hover:to-purple-500 text-white font-black py-5 px-12 rounded-full transition-all hover:scale-110 shadow-[0_0_40px_rgba(236,72,153,0.5)] active:scale-95 uppercase tracking-widest text-xl">
              Empezar a votar ✨
            </button>
          </section>
        )}

        {/* PASOS 1 a N: Pantallas de Votación */}
        {ternaActual && (
          <section className="mb-24 relative animate-fade-in-up" key={ternaActual.id}>
            <div className="absolute -inset-6 bg-gradient-to-r from-red-500 via-yellow-500 via-green-500 via-blue-500 to-purple-500 opacity-20 blur-3xl -z-10 rounded-full animate-pulse-slow"></div>
            
            <p className="text-center text-pink-400 font-black mb-2 uppercase tracking-widest">
              Categoría {paso} de {TERNAS.length}
            </p>
            <h2 className="text-4xl font-black mb-3 text-center text-white drop-shadow-lg uppercase tracking-tight">
              {ternaActual.titulo}
            </h2>
            <p className="text-center text-fuchsia-200 mb-10 font-medium text-lg">
              {ternaActual.descripcion}
            </p>
            
            <div className="grid grid-cols-1 md:grid-cols-2 gap-8 mb-12">
              {ternaActual.nominados.map((nominado) => {
                const seleccionado = votoActual?.id === nominado.id;
                return (
                  <div key={nominado.id} onClick={() => setVotos({ ...votos, [ternaActual.id]: nominado })} className={`group cursor-pointer backdrop-blur-lg border-4 p-8 rounded-[35px] transition-all duration-300 shadow-xl flex flex-col justify-between ${seleccionado ? "bg-pink-900/40 border-pink-500 shadow-[0_15px_50px_rgba(236,72,153,0.6)] scale-[1.02]" : "bg-white/10 border-white/10 hover:border-pink-400/50 hover:-translate-y-2"}`}>
                    <div>
                      <div className="text-6xl mb-6 text-center group-hover:scale-110 transition-transform duration-300">{nominado.emoji}</div>
                      <h3 className="text-3xl font-black mb-3 text-center text-pink-300">{nominado.nombre}</h3>
                      <p className="text-center text-pink-100/80 mb-4 font-medium text-lg leading-relaxed">{nominado.descripcion}</p>
                    </div>
                    <div className={`text-center font-black uppercase tracking-widest transition-opacity ${seleccionado ? "text-pink-400 opacity-100" : "opacity-0"}`}>
                      ¡Seleccionado! 💖
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="flex justify-center h-20">
              {votoActual && (
                <button onClick={paso === TERNAS.length ? irAlResumen : irAlSiguiente} className="bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-400 hover:to-teal-400 text-white font-black py-4 px-12 rounded-full transition-all hover:scale-105 shadow-[0_0_30px_rgba(16,185,129,0.5)] active:scale-95 uppercase tracking-widest text-xl animate-fade-in-up">
                  {paso === TERNAS.length ? "Ver Resumen Final 👀" : "Siguiente Categoría ➡️"}
                </button>
              )}
            </div>
          </section>
        )}

        {/* PASO FINAL: Resumen de Votos */}
        {paso === TERNAS.length + 1 && (
          <section className="max-w-4xl mx-auto animate-fade-in-up">
            <h2 className="text-5xl font-black mb-4 text-center text-transparent bg-clip-text bg-gradient-to-r from-pink-400 via-violet-400 to-pink-400">
              ¡Tu Boleta Electoral! 🗳️
            </h2>
            <p className="text-center text-fuchsia-200 mb-10 text-xl">Revisá bien a quién elegiste antes de mandar todo a la urna.</p>

            <div className="bg-white/5 backdrop-blur-md border border-white/10 rounded-[35px] p-8 mb-12 shadow-2xl">
              {TERNAS.map((terna, index) => {
                const voto = votos[terna.id];
                return (
                  <div key={terna.id} className="flex flex-col md:flex-row items-center justify-between border-b border-white/10 py-6 last:border-0 gap-4">
                    <div className="text-center md:text-left flex-1">
                      <p className="text-pink-400 font-bold uppercase text-sm mb-1">{terna.titulo}</p>
                      {voto ? <p className="text-2xl font-black text-white">{voto.emoji} {voto.nombre}</p> : <p className="text-xl font-bold text-red-400">⚠️ No votaste en esta categoría</p>}
                    </div>
                    <button onClick={() => setPaso(index + 1)} disabled={isSubmitting} className="bg-white/10 hover:bg-white/20 border border-white/20 text-white font-bold py-2 px-6 rounded-full transition-all active:scale-95 whitespace-nowrap disabled:opacity-50">
                      Modificar ✏️
                    </button>
                  </div>
                );
              })}
            </div>

            <div className="flex justify-center">
              <button onClick={confirmarVotos} disabled={isSubmitting} className="group relative overflow-hidden bg-gradient-to-r from-pink-600 via-purple-600 to-cyan-600 hover:from-pink-500 hover:via-purple-500 hover:to-cyan-500 text-white font-black py-6 px-16 rounded-full transition-all hover:scale-105 shadow-[0_0_50px_rgba(217,70,239,0.5)] active:scale-95 uppercase tracking-widest text-2xl disabled:opacity-50 disabled:hover:scale-100 disabled:cursor-not-allowed">
                <span className="relative z-10 flex items-center gap-3">
                  {isSubmitting ? "Enviando Votos... ⏳" : "Confirmar Votos 🏳️‍🌈"}
                </span>
                {!isSubmitting && <div className="absolute inset-0 h-full w-full bg-gradient-to-r from-transparent via-white/40 to-transparent -translate-x-full group-hover:animate-shimmer"></div>}
              </button>
            </div>
          </section>
        )}

        {/* PASO EXTRAS: Pantalla de Agradecimiento */}
        {paso === TERNAS.length + 2 && (
          <section className="text-center py-32 animate-fade-in-up">
            <div className="text-9xl mb-8 animate-bounce">💖</div>
            <h2 className="text-6xl font-black mb-6 text-white drop-shadow-xl">¡Listo, mi ciela!</h2>
            <p className="text-2xl text-fuchsia-200 mb-12 max-w-2xl mx-auto font-medium">
              Tus votos ya están guardados bajo siete llaves en la base de datos. ¡Gracias por participar y que gane el más icónico! ✨
            </p>
            <button onClick={() => signOut()} className="bg-white/10 hover:bg-white/20 border border-white/20 text-white font-bold py-4 px-10 rounded-full transition-all hover:scale-105">
              Cerrar Sesión 👋
            </button>
          </section>
        )}

      </div>
    </main>
  );
}