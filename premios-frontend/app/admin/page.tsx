"use client";
import { useSession } from "next-auth/react";
import Link from "next/link";
import { useState, useEffect } from "react";

export default function AdminDashboard() {
  const { data: session, status } = useSession();
  const [isMounted, setIsMounted] = useState(false);
  const [votacionCerrada, setVotacionCerrada] = useState(false);
  
  // 📊 ESTADOS PARA LOS DATOS REALES
  const [metricas, setMetricas] = useState<any[]>([]);
  const [cargandoDatos, setCargandoDatos] = useState(true);

  // 🛑 PONE TU CORREO REAL ACÁ PARA SER EL ÚNICO ADMIN
  const ADMIN_EMAIL = "lucasvercelli22@gmail.com"; 

  // 🚨 SWITCH DE PRODUCCIÓN 🚨
  // En diciembre, cambiá esto a 'false' y va a empezar a leer de tu base de datos en Laravel.
  const USAR_DATOS_FALSOS = true;

  useEffect(() => {
    setIsMounted(true);
    if (session?.user?.email === ADMIN_EMAIL) {
      cargarResultados();
    }
  }, [session]);

  // 🚀 LA MAGIA SUCEDE ACÁ: Fetch al backend
  const cargarResultados = async () => {
    if (USAR_DATOS_FALSOS) {
      // 1. MODO PRUEBA: Cargamos el mock al instante para poder diseñar
      setMetricas([
        {
          titulo: "👯‍♂️ 1. Dúo Gay del Año",
          totalVotos: 45,
          resultados: [
            { nombre: "Saba & Tomi", votos: 25, emoji: "💅", porcentaje: 55 },
            { nombre: "Tomi & Facu", votos: 10, emoji: "🔥", porcentaje: 22 },
            { nombre: "Feli & Nico", votos: 7, emoji: "🐍", porcentaje: 15 },
            { nombre: "Lucas & Gulli", votos: 3, emoji: "✨", porcentaje: 8 },
          ]
        },
        {
          titulo: "🧠 2. Inventor del Año",
          totalVotos: 45,
          resultados: [
            { nombre: "Lucas", votos: 35, emoji: "🤡", porcentaje: 77 },
            { nombre: "Felipe", votos: 10, emoji: "🛌", porcentaje: 23 },
          ]
        },
        {
          titulo: "✍️ 3. Escritor del Año",
          totalVotos: 45,
          resultados: [
            { nombre: "Lucas", votos: 23, emoji: "📜", porcentaje: 51 },
            { nombre: "Gulli", votos: 22, emoji: "✒️", porcentaje: 49 },
          ]
        },
        {
          titulo: "📸 4. Mejor Screenshot",
          totalVotos: 45,
          resultados: [
            { nombre: "Captura 1", votos: 30, emoji: "📱", porcentaje: 66 },
            { nombre: "Captura 2", votos: 15, emoji: "🖼️", porcentaje: 34 },
          ]
        },
        {
          titulo: "👑 5. Puto de Oro",
          totalVotos: 45,
          resultados: [
            { nombre: "PUTAZO 1", votos: 20, emoji: "🌟", porcentaje: 44 },
            { nombre: "PUTAZO 5", votos: 15, emoji: "🏅", porcentaje: 33 },
            { nombre: "PUTAZO 12", votos: 10, emoji: "🏆", porcentaje: 23 },
          ]
        }
      ]);
      setCargandoDatos(false);
      return;
    }

    // 2. MODO PRODUCCIÓN: Le pegamos a la variable de entorno de Vercel/Render
    try {
      // Acá asumo que en Laravel te vas a armar una ruta tipo /api/admin/results
      const response = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/admin/results`, {
        method: "GET",
        headers: {
          "Content-Type": "application/json",
          "Accept": "application/json",
          // Le pasamos tu mail en los headers por si en Laravel querés doble chequeo
          "X-Admin-Email": session?.user?.email || "" 
        }
      });

      if (response.ok) {
        const data = await response.json();
        // Asumiendo que Laravel te va a devolver la estructura igualita a la del mock
        setMetricas(data);
      } else {
        alert("El backend mandó todo a la mierda. Revisá Laravel.");
      }
    } catch (error) {
      console.error("Error de conexión con la DB:", error);
      alert("No me pude comunicar con la base de datos.");
    } finally {
      setCargandoDatos(false);
    }
  };

  // Pantalla de carga de sesión o datos
  if (status === "loading" || !isMounted || (session?.user?.email === ADMIN_EMAIL && cargandoDatos)) {
    return <div className="min-h-screen bg-slate-950 flex items-center justify-center text-white font-black text-2xl animate-pulse">Cargando el VIP... 🍸</div>;
  }

  // 🛑 EL PATOVICA: Si no hay sesión o el correo no es el tuyo
  if (!session || session.user?.email !== ADMIN_EMAIL) {
    return (
      <main className="min-h-screen bg-gradient-to-br from-red-950 to-black flex flex-col items-center justify-center p-6 text-white text-center">
        <div className="text-8xl mb-6 animate-bounce">🛑</div>
        <h1 className="text-4xl font-black mb-4 text-red-500 uppercase tracking-widest">Acceso Denegado</h1>
        <p className="text-xl text-zinc-400 mb-8 max-w-md">
          Lo siento mi ciela, pero tu nombre no está en la lista de invitados VIP de esta noche. 💅
        </p>
        <Link href="/" className="bg-white/10 hover:bg-white/20 border border-white/20 text-white font-bold py-3 px-8 rounded-full transition-all hover:scale-105 active:scale-95">
          Volver al inicio
        </Link>
      </main>
    );
  }

  // Calculamos el total global de votos (tomando como base la primera categoría, ya que todos votan todas)
  const votosTotalesGlobales = metricas.length > 0 ? metricas[0].totalVotos : 0;

  // 👑 PANTALLA VIP (Solo la ves vos)
  return (
    <main className="min-h-screen bg-gradient-to-b from-slate-950 via-purple-950 to-slate-950 text-white p-6 md:p-12 font-sans selection:bg-pink-500 selection:text-white">
      <div className="max-w-5xl mx-auto">
        
        {/* Header del Admin */}
        <header className="flex flex-col md:flex-row justify-between items-center mb-12 bg-black/40 backdrop-blur-md border border-white/10 p-7 rounded-3xl shadow-xl">
          <div className="text-center md:text-left mb-4 md:mb-0">
            <p className="text-pink-500 font-bold tracking-widest uppercase text-sm mb-1">Panel de Control VIP</p>
            <h1 className="text-3xl font-black text-transparent bg-clip-text bg-gradient-to-r from-cyan-400 to-purple-400">
              Métricas y Resultados 📊
            </h1>
          </div>
          
          <div className="flex flex-wrap justify-center gap-4 items-center">
            <span className={`border px-4 py-2 rounded-full font-bold text-sm flex items-center gap-2 transition-all ${votacionCerrada ? 'bg-red-500/20 text-red-400 border-red-500/30' : 'bg-emerald-500/20 text-emerald-400 border-emerald-500/30'}`}>
              <span className={`w-2 h-2 rounded-full ${votacionCerrada ? 'bg-red-500' : 'bg-emerald-400 animate-pulse'}`}></span>
              {votacionCerrada ? 'Votación Cerrada' : `${votosTotalesGlobales} Votos Totales`}
            </span>
            
            <button 
              onClick={() => setVotacionCerrada(!votacionCerrada)}
              className="text-sm font-bold bg-white/10 hover:bg-white/20 border border-white/20 px-6 py-2 rounded-full transition-all active:scale-95"
            >
              {votacionCerrada ? 'Abrir Votación 🔓' : 'Cerrar Votación 🔒'}
            </button>

            <Link href="/" className="text-sm font-bold bg-gradient-to-r from-pink-600 to-purple-600 hover:from-pink-500 hover:to-purple-500 border border-transparent px-6 py-2 rounded-full transition-all hover:scale-105 active:scale-95 shadow-lg shadow-pink-500/20">
              Ir a Votar ➡️
            </Link>
          </div>
        </header>

        {/* Gráficos de Resultados */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
          {metricas.map((categoria, idx) => {
            const isLastOdd = idx === metricas.length - 1 && metricas.length % 2 !== 0;
            
            return (
              <section key={idx} className={`bg-white/5 backdrop-blur-lg border border-white/10 p-8 rounded-[35px] shadow-2xl transition-transform hover:scale-[1.01] ${isLastOdd ? 'md:col-span-2' : ''}`}>
                <h2 className="text-2xl font-black mb-2 text-white">{categoria.titulo}</h2>
                <p className="text-fuchsia-300/60 font-medium mb-8 text-sm uppercase tracking-widest">
                  Total de votos acá: {categoria.totalVotos}
                </p>

                <div className="flex flex-col gap-6">
                  {categoria.resultados.map((res: any, i: number) => (
                    <div key={i} className="w-full">
                      <div className="flex justify-between items-end mb-2">
                        <div className="flex items-center gap-3">
                          <span className="text-3xl drop-shadow-md">{res.emoji}</span>
                          <span className={`font-black text-lg flex items-center gap-2 ${i === 0 ? "text-yellow-400 drop-shadow-[0_0_8px_rgba(250,204,21,0.5)]" : "text-zinc-200"}`}>
                            {res.nombre}
                            {i === 0 && <span className="text-sm animate-bounce">👑</span>}
                          </span>
                        </div>
                        <span className="font-bold text-pink-400 bg-pink-500/10 px-3 py-1 rounded-full text-sm">
                          {res.votos} votos ({res.porcentaje}%)
                        </span>
                      </div>
                      
                      {/* Barra de Progreso */}
                      <div className="w-full h-4 bg-black/50 rounded-full overflow-hidden border border-white/5">
                        <div 
                          className={`h-full rounded-full transition-all duration-1000 ${i === 0 ? "bg-gradient-to-r from-yellow-500 to-yellow-300 shadow-[0_0_15px_rgba(253,224,71,0.5)]" : "bg-gradient-to-r from-pink-600 to-purple-500"}`}
                          style={{ width: `${res.porcentaje}%` }}
                        ></div>
                      </div>
                    </div>
                  ))}
                </div>
              </section>
            );
          })}
        </div>

      </div>
    </main>
  );
}