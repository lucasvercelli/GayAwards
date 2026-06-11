"use client";
import { useSession, signIn, signOut } from "next-auth/react";
import { useState, useEffect, useRef } from "react";
import confetti from "canvas-confetti";

// 🌈 LA LISTA DE TERNAS Y NOMINADOS
const TERNAS = [
  {
    id: "duo-gay",
    titulo: "👯‍♂️ 1. Dúo Gay del Año",
    descripcion: "Elegi a la parejita mas llora pija del año.",
    nominados: [
      { id: "pareja-1", nombre: "Saba & Tomi", descripcion: "La lucha de LP es para tapar su amor.", emoji: "💅" },
      { id: "pareja-2", nombre: "Tomi & Facu", descripcion: "Mucha tension gay de roles Oso-Twink.", emoji: "🔥" },
      { id: "pareja-3", nombre: "Feli & Nico", descripcion: "Vecinos con derecho.", emoji: "🐍" },
      { id: "pareja-4", nombre: "Lucas & Gulli", descripcion: "Yo puto no soy.", emoji: "✨" },
    ]
  },
  {
    id: "inventor",
    titulo: "🧠 2. Inventor del Año",
    descripcion: "El chupa pija que anota frases que nunca pasaron",
    nominados: [
      { id: "inv-1", nombre: "Felipe", descripcion: "Encima esta colorado el hijo de puta.", emoji: "🛌" },
      { id: "inv-2", nombre: "Lucas", descripcion: "Si me van a votar se van a tener que parar de mano.", emoji: "🤡" },
    ]
  },
  {
    id: "escritor",
    titulo: "✍️ 3. Escritor del Año",
    descripcion: "No deja pasar una el muy hijo de puta",
    nominados: [
      { id: "esc-1", nombre: "Lucas", descripcion: "Y si.", emoji: "📜" },
      { id: "esc-2", nombre: "Gulli", descripcion: "Como debe ser.", emoji: "✒️" },
    ]
  },
  {
    id: "screenshot",
    titulo: "📸 4. Mejor Screenshot",
    descripcion: "Putazo captado in fraganti",
    nominados: [
      { id: "ss-1", nombre: "Captura 1", descripcion: "VER.", emoji: "📱" },
      { id: "ss-2", nombre: "Captura 2", descripcion: "VER.", emoji: "🖼️" },
    ]
  },
  {
    id: "puto-de-oro",
    titulo: "👑 5. Puto de Oro",
    descripcion: "El que nadie quiere, pero todos anhelan.",
    nominados: [
      { id: "oro-1", nombre: "PUTAZO 1", descripcion: "VER.", emoji: "🌟" },
      { id: "oro-2", nombre: "PUTAZO 2", descripcion: "VER.", emoji: "🏆" },
      { id: "oro-3", nombre: "PUTAZO 3", descripcion: "VER.", emoji: "👑" },
      { id: "oro-4", nombre: "PUTAZO 4", descripcion: "VER.", emoji: "🥇" },
      { id: "oro-5", nombre: "PUTAZO 5", descripcion: "VER.", emoji: "🏅" },
      { id: "oro-6", nombre: "PUTAZO 6", descripcion: "VER.", emoji: "🎖️" },
      { id: "oro-7", nombre: "PUTAZO 7", descripcion: "VER.", emoji: "🏅" },
      { id: "oro-8", nombre: "PUTAZO 8", descripcion: "VER.", emoji: "🥇" },
      { id: "oro-9", nombre: "PUTAZO 9", descripcion: "VER.", emoji: "🏆" },
      { id: "oro-10", nombre: "PUTAZO 10", descripcion: "VER.", emoji: "👑" },
      { id: "oro-11", nombre: "PUTAZO 11", descripcion: "VER.", emoji: "🌟" },
      { id: "oro-12", nombre: "PUTAZO 12", descripcion: "VER.", emoji: "🏆" }
    ]
  }
];

export default function Home() {
  const { data: session } = useSession();
  const [isMounted, setIsMounted] = useState(false);
  
  // ESTADOS DEL WIZARD (MULTIPASO)
  const [paso, setPaso] = useState(0); 
  const [votos, setVotos] = useState<Record<string, any>>({}); 
  const [isSubmitting, setIsSubmitting] = useState(false);

  // CONTROL DE LA MÚSICA DE FONDO
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [musicaSonando, setMusicaSonando] = useState(false);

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
            Gay <br /> Awards
          </h1>
          <p className="mb-12 text-fuchsia-100 text-center max-w-xl text-xl font-medium">
            El dia que Tomochos estaba esperando llegó.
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

  // FUNCIONES DE NAVEGACIÓN Y MÚSICA
  const toggleMusica = () => {
    if (audioRef.current) {
      if (musicaSonando) {
        audioRef.current.pause();
      } else {
        audioRef.current.play().catch(e => console.log(e));
      }
      setMusicaSonando(!musicaSonando);
    }
  };

  const irAlSiguiente = () => {
    // Si estamos en el paso 0 y pasamos al 1, mandamos play a la música
    if (paso === 0 && audioRef.current && !musicaSonando) {
      audioRef.current.play().catch(e => console.log("El navegador bloqueó el audio", e));
      setMusicaSonando(true);
    }
    setPaso(paso + 1);
  };
  
  const irAlResumen = () => setPaso(TERNAS.length + 1);

  // 💥 FUNCIÓN PARA VOTAR Y TIRAR CONFETI
  const handleVotar = (nominado: any, e: React.MouseEvent) => {
    const terna = paso > 0 && paso <= TERNAS.length ? TERNAS[paso - 1] : null;
    
    if (terna) {
      setVotos({ ...votos, [terna.id]: nominado });
    }

    const x = e.clientX / window.innerWidth;
    const y = e.clientY / window.innerHeight;

    const lgbtColors = ['#FF0018', '#FFA52C', '#FFFF41', '#008018', '#0000F9', '#86007D'];

    confetti({
      particleCount: 100,
      spread: 70,
      origin: { x, y },
      colors: lgbtColors,
      zIndex: 9999,
      disableForReducedMotion: true
    });
  };

  // 🚀 LA MAGIA SUCEDE ACÁ: Enviar datos a Laravel
  const confirmarVotos = async () => {
    if (Object.keys(votos).length === 0) {
      alert("Mogolico de mierda no votaste nada. Anda para atras y votá.");
      return;
    }

    setIsSubmitting(true);

    const payload = {
      user_email: session.user?.email,
      user_name: session.user?.name,
      votes: Object.entries(votos).map(([categoriaId, nominado]) => ({
        category_id: categoriaId,
        nominee_id: nominado.id
      }))
    };

    try {
      const response = await fetch("http://127.0.0.1:8000/api/votes", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Accept": "application/json",
        },
        body: JSON.stringify(payload),
      });

      if (response.ok) {
        setPaso(TERNAS.length + 2);
      } else {
        const errorData = await response.json();
        alert(`Error de guardado: ${errorData.message || "Error desconocido"}`);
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
      
      {/* EL REPRODUCTOR OCULTO */}
      <audio ref={audioRef} src="/himno-gay.mp3" loop />

      {/* BOTÓN FLOTANTE PARA PAUSAR/REPRODUCIR LA MÚSICA */}
      {paso > 0 && (
        <button 
          onClick={toggleMusica}
          className="fixed bottom-6 right-6 z-50 bg-pink-600/80 hover:bg-pink-500 backdrop-blur-md text-white p-4 rounded-full shadow-[0_0_20px_rgba(219,39,119,0.5)] transition-all hover:scale-110 active:scale-95 border border-pink-400 text-xl"
        >
          {musicaSonando ? "🔊" : "🔇"}
        </button>
      )}

      <div className="max-w-6xl mx-auto">
        
        {paso <= TERNAS.length + 1 && (
          <header className="flex flex-col md:flex-row justify-between items-center mb-16 bg-white/5 backdrop-blur-md border border-white/10 p-7 rounded-3xl shadow-xl animate-fade-in-down relative z-10">
            <div className="text-center md:text-left mb-5 md:mb-0">
              <h1 className="text-4xl font-black text-transparent bg-clip-text bg-gradient-to-r from-pink-400 via-violet-400 to-pink-400 animate-rainbow-text">
                ¡Hola, {session.user?.name}!
              </h1>
              <p className="text-fuchsia-300 font-semibold mt-1 text-lg">Vota bien.</p>
            </div>
            <button onClick={() => signOut()} className="text-md font-bold bg-white/10 hover:bg-white/20 border border-white/20 px-8 py-3 rounded-full transition-all hover:shadow-[0_0_20px_rgba(255,255,255,0.4)] hover:-translate-y-1 active:scale-95">
              Cerrar Sesión
            </button>
          </header>
        )}

        {/* PASO 0: Menú Principal */}
        {paso === 0 && (
          <section className="text-center py-20 animate-fade-in-up">
            <div className="text-8xl mb-8 animate-wiggle">🏆</div>
            <h2 className="text-5xl font-black mb-6 drop-shadow-lg text-white">¡Bienvenido a los Awards!</h2>
            <p className="text-xl text-fuchsia-200 mb-12 max-w-2xl mx-auto">
              Tenés {TERNAS.length} categorías por delante. Vota bien. No queremos otro Milei.
            </p>
            <button onClick={irAlSiguiente} className="bg-gradient-to-r from-pink-600 to-purple-600 hover:from-pink-500 hover:to-purple-500 text-white font-black py-5 px-12 rounded-full transition-all hover:scale-110 shadow-[0_0_40px_rgba(236,72,153,0.5)] active:scale-95 uppercase tracking-widest text-xl">
              Empezar a votar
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
            
              <div className={`grid gap-6 mb-12 ${ternaActual.nominados.length > 4 ? 'grid-cols-2 lg:grid-cols-3' : 'grid-cols-1 md:grid-cols-2'}`}>              {ternaActual.nominados.map((nominado) => {
                const seleccionado = votoActual?.id === nominado.id;
                return (
                  <div 
                    key={nominado.id} 
                    onClick={(e) => handleVotar(nominado, e)} 
                    className={`group cursor-pointer backdrop-blur-lg border-4 p-8 rounded-[35px] transition-all duration-300 shadow-xl flex flex-col justify-between ${seleccionado ? "bg-pink-900/40 border-pink-500 shadow-[0_15px_50px_rgba(236,72,153,0.6)] scale-[1.02]" : "bg-white/10 border-white/10 hover:border-pink-400/50 hover:-translate-y-2"}`}
                  >
                    <div>
                      <div className="text-6xl mb-6 text-center group-hover:scale-110 transition-transform duration-300">{nominado.emoji}</div>
                      <h3 className="text-3xl font-black mb-3 text-center text-pink-300">{nominado.nombre}</h3>
                      <p className="text-center text-pink-100/80 mb-4 font-medium text-lg leading-relaxed">{nominado.descripcion}</p>
                    </div>
                    <div className={`text-center font-black uppercase tracking-widest transition-opacity ${seleccionado ? "text-pink-400 opacity-100" : "opacity-0"}`}>
                      ¡Seleccionado!
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="flex justify-center h-20">
              {votoActual && (
                <button onClick={paso === TERNAS.length ? irAlResumen : irAlSiguiente} className="bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-400 hover:to-teal-400 text-white font-black py-4 px-12 rounded-full transition-all hover:scale-105 shadow-[0_0_30px_rgba(16,185,129,0.5)] active:scale-95 uppercase tracking-widest text-xl animate-fade-in-up">
                  {paso === TERNAS.length ? "Ver Resumen Final" : "Siguiente Categoría ➡️"}
                </button>
              )}
            </div>
          </section>
        )}

        {/* PASO FINAL: Resumen de Votos (OSCURO GLASSMORPHISM) */}
        {paso === TERNAS.length + 1 && (
          <section className="max-w-5xl mx-auto animate-fade-in-up">
            <div className="bg-white/5 backdrop-blur-md border border-white/10 rounded-[40px] p-8 md:p-12 shadow-2xl relative overflow-hidden">
              
              <div className="absolute top-4 right-8 text-5xl opacity-80 animate-wiggle">🏳️‍🌈</div>
              <div className="absolute bottom-10 left-6 text-4xl opacity-50">✨</div>
              <div className="absolute top-20 left-10 text-3xl opacity-60">🎉</div>

              <h2 className="text-6xl font-black mb-12 text-center text-transparent bg-clip-text bg-gradient-to-r from-pink-400 via-violet-400 to-pink-400 animate-rainbow-text drop-shadow-sm">
                Tu Resumen
              </h2>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-8 mb-14 relative z-10">
                {TERNAS.map((terna, index) => {
                  const voto = votos[terna.id];
                  const isLastOdd = index === TERNAS.length - 1 && TERNAS.length % 2 !== 0;

                  return (
                    <div 
                      key={terna.id} 
                      className={`relative p-[3px] rounded-[24px] bg-gradient-to-r from-pink-500 via-purple-500 to-cyan-500 shadow-lg transition-transform duration-300 hover:scale-[1.02] ${isLastOdd ? 'md:col-span-2 md:w-2/3 md:mx-auto' : ''}`}
                    >
                      <div className="bg-slate-950 rounded-[21px] p-8 h-full flex flex-col items-center justify-center text-center">
                        
                        {voto ? (
                          <>
                            <div className="text-7xl mb-4 animate-bounce-in-right">{voto.emoji}</div>
                            <h3 className="text-pink-400 font-black uppercase text-sm tracking-widest mb-1">
                              {terna.titulo}
                            </h3>
                            <p className="text-white text-2xl font-black mb-8 drop-shadow-md">
                              {voto.nombre}
                            </p>
                          </>
                        ) : (
                          <>
                            <div className="text-7xl mb-4 opacity-50">⚠️</div>
                            <h3 className="text-pink-400 font-black uppercase text-sm tracking-widest mb-1">
                              {terna.titulo}
                            </h3>
                            <p className="text-red-400 text-xl font-bold mb-8">
                              Te olvidaste de votar acá
                            </p>
                          </>
                        )}

                        <button 
                          onClick={() => setPaso(index + 1)} 
                          disabled={isSubmitting} 
                          className="bg-white/10 hover:bg-white/20 border border-white/20 text-white font-bold py-2 px-8 rounded-full shadow-md transition-all active:scale-95 flex items-center gap-2"
                        >
                          ✏️ Modificar
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="flex justify-center relative z-10">
                <button 
                  onClick={confirmarVotos} 
                  disabled={isSubmitting} 
                  className="group relative overflow-hidden bg-gradient-to-r from-pink-600 via-purple-600 to-cyan-600 hover:from-pink-500 hover:via-purple-500 hover:to-cyan-500 text-white font-black py-5 px-16 rounded-full transition-all hover:scale-105 shadow-[0_0_50px_rgba(217,70,239,0.5)] active:scale-95 text-xl disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  <span className="relative z-10 flex items-center gap-3">
                    {isSubmitting ? "Enviando Votos... ⏳" : "Confirmar y Enviar Votos 🏳️‍🌈"}
                  </span>
                </button>
              </div>

            </div>
          </section>
        )}

        {/* PASO EXTRAS: Pantalla de Agradecimiento */}
        {paso === TERNAS.length + 2 && (
          <section className="text-center py-32 animate-fade-in-up">
            <div className="text-9xl mb-8 animate-bounce">💖</div>
            <h2 className="text-6xl font-black mb-6 text-white drop-shadow-xl">¡Listo!</h2>
            <p className="text-2xl text-fuchsia-200 mb-12 max-w-2xl mx-auto font-medium">
              Tus votos ya están guardados. ¡Gracias por participar y que gane el más putazo! ✨
            </p>
            <button onClick={() => signOut()} className="bg-white/10 hover:bg-white/20 border border-white/20 text-white font-bold py-4 px-10 rounded-full transition-all hover:scale-105">
              Cerrar Sesión
            </button>
          </section>
        )}      

      </div>
    </main>
  );
}