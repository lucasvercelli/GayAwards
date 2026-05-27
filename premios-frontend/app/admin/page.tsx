"use client";
import { useSession } from "next-auth/react";
import Link from "next/link";
import { useState, useEffect } from "react";

export default function AdminDashboard() {
  const { data: session, status } = useSession();
  const [isMounted, setIsMounted] = useState(false);

  // 🛑 PONE TU CORREO REAL ACÁ PARA SER EL ÚNICO ADMIN
  const ADMIN_EMAIL = "lucasvercelli22@gmail.com"; 

  useEffect(() => {
    setIsMounted(true);
  }, []);

  // 📊 DATOS DE PRUEBA (Mock) - Después los traeremos de Laravel
  const metricas = [
    {
      titulo: "Dúo Gay del Año",
      totalVotos: 45,
      resultados: [
        { nombre: "Lucas & Mati", votos: 25, emoji: "💅", porcentaje: 55 },
        { nombre: "Santi & Fran", votos: 10, emoji: "✨", porcentaje: 22 },
        { nombre: "Ale & Nico", votos: 7, emoji: "🐍", porcentaje: 15 },
        { nombre: "Fede & Tomi", votos: 3, emoji: "🔥", porcentaje: 8 },
      ]
    },
    {
      titulo: "Puto de Oro",
      totalVotos: 45,
      resultados: [
        { nombre: "Candidato A", votos: 30, emoji: "🌟", porcentaje: 66 },
        { nombre: "Candidato B", votos: 15, emoji: "🏆", porcentaje: 34 },
      ]
    }
  ];

  // Pantalla de carga
  if (status === "loading" || !isMounted) {
    return <div className="min-h-screen bg-slate-950 flex items-center justify-center text-white">Cargando el VIP... 🍸</div>;
  }

  // 🛑 EL PATOVICA: Si no hay sesión o el correo no es el tuyo
  if (!session || session.user?.email !== ADMIN_EMAIL) {
    return (
      <main className="min-h-screen bg-gradient-to-br from-red-950 to-black flex flex-col items-center justify-center p-6 text-white text-center">
        <div className="text-8xl mb-6">🛑</div>
        <h1 className="text-4xl font-black mb-4 text-red-500 uppercase tracking-widest">Acceso Denegado</h1>
        <p className="text-xl text-zinc-400 mb-8 max-w-md">
          Lo siento mi ciela, pero tu nombre no está en la lista de invitados VIP de esta noche. 💅
        </p>
        <Link href="/" className="bg-white/10 hover:bg-white/20 border border-white/20 text-white font-bold py-3 px-8 rounded-full transition-all">
          Volver al inicio
        </Link>
      </main>
    );
  }

  // 👑 PANTALLA VIP (Solo la ves vos)
  return (
    <main className="min-h-screen bg-gradient-to-b from-slate-950 via-purple-950 to-slate-950 text-white p-6 md:p-12 font-sans selection:bg-pink-500 selection:text-white">
      <div className="max-w-5xl mx-auto">
        
        {/* Header del Admin */}
        <header className="flex flex-col md:flex-row justify-between items-center mb-12 bg-black/40 backdrop-blur-md border border-white/10 p-7 rounded-3xl shadow-xl">
          <div>
            <p className="text-pink-500 font-bold tracking-widest uppercase text-sm mb-1">Panel de Control VIP</p>
            <h1 className="text-3xl font-black text-transparent bg-clip-text bg-gradient-to-r from-cyan-400 to-purple-400">
              Métricas y Resultados 📊
            </h1>
          </div>
          <div className="mt-4 md:mt-0 flex gap-4 items-center">
            <span className="bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 px-4 py-2 rounded-full font-bold text-sm flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse"></span>
              45 Votos Totales
            </span>
            <Link href="/" className="text-sm font-bold bg-white/10 hover:bg-white/20 border border-white/20 px-6 py-2 rounded-full transition-all">
              Ir a Votar ➡️
            </Link>
          </div>
        </header>

        {/* Gráficos de Resultados */}
        <div className="grid grid-cols-1 gap-10">
          {metricas.map((categoria, idx) => (
            <section key={idx} className="bg-white/5 backdrop-blur-lg border border-white/10 p-8 rounded-[35px] shadow-2xl">
              <h2 className="text-2xl font-black mb-2 text-white">{categoria.titulo}</h2>
              <p className="text-fuchsia-300/60 font-medium mb-8 text-sm uppercase tracking-widest">
                Total de votos: {categoria.totalVotos}
              </p>

              <div className="flex flex-col gap-6">
                {categoria.resultados.map((res, i) => (
                  <div key={i} className="w-full">
                    <div className="flex justify-between items-end mb-2">
                      <div className="flex items-center gap-3">
                        <span className="text-2xl">{res.emoji}</span>
                        <span className={`font-black text-lg ${i === 0 ? "text-yellow-400" : "text-zinc-200"}`}>
                          {res.nombre}
                        </span>
                      </div>
                      <span className="font-bold text-pink-400">{res.votos} votos ({res.porcentaje}%)</span>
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
          ))}
        </div>

      </div>
    </main>
  );
}