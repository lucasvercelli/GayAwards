<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class Vote extends Model
{
    use HasFactory;

    // Los campos que permitimos llenar desde el controlador
    protected $fillable = [
        'category_id',
        'nominee_id',
        'user_email',
    ];
    #vercel hijo de puta
}