<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Run the migrations.
     */
    public function up(): void
    {
        Schema::create('votes', function (Blueprint $table) {
            $table->id();
            
            // Cambiamos el foreignId por un simple string para guardar el email de Google
            $table->string('user_email'); 
            
            $table->string('category_id');
            $table->string('nominee_id');
            $table->timestamps();

            // EL CANDADO: Actualizado para usar el email. 
            // Nadie con el mismo correo puede votar dos veces en la misma categoría.
            $table->unique(['user_email', 'category_id']);
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('votes');
    }
};
