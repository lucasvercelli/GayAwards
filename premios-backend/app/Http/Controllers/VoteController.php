<?php

namespace App\Http\Controllers;

use Illuminate\Http\Request;
use App\Models\Vote;
use Illuminate\Support\Facades\Auth;

class VoteController extends Controller
{
    public function store(Request $request)
    {
        // 1. Validamos que venga el paquete armado como lo manda Next.js
        $request->validate([
            'user_email' => 'required|email',
            'votes' => 'required|array',
            'votes.*.category_id' => 'required|string',
            'votes.*.nominee_id' => 'required|string',
        ]);

        // 2. Recorremos el array y guardamos terna por terna
        foreach ($request->votes as $voto) {
            // updateOrCreate busca si este usuario ya votó en esta categoría.
            // Si ya votó, lo actualiza. Si no, lo crea de cero.
            \App\Models\Vote::updateOrCreate(
                [
                    'user_email' => $request->user_email,
                    'category_id' => $voto['category_id']
                ],
                [
                    'nominee_id' => $voto['nominee_id']
                ]
            );
        }

        // 3. Le avisamos a Next.js que todo salió de 10
        return response()->json(['message' => '¡Votos guardados con éxito!'], 200);
    }
}
