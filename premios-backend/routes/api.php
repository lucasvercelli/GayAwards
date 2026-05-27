<?php

use Illuminate\Http\Request;
use Illuminate\Support\Facades\Route;
use App\Http\Controllers\VoteController;

// Esta es la ruta pública temporalmente para probar. 
// Más adelante la meteremos dentro del middleware de autenticación.
Route::post('/votes', [VoteController::class, 'store']);