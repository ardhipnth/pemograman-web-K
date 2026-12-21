<?php

use Illuminate\Support\Facades\Route;
use App\Http\Controllers\AuthController;
use App\Http\Controllers\ServiceController;
use App\Http\Controllers\OrderController;

/*
|--------------------------------------------------------------------------
| PUBLIC ROUTES — tidak butuh token
|--------------------------------------------------------------------------
*/

// Login admin (sudah ada dari Week 11)
Route::post('/login', [AuthController::class, 'login']);

// Customer portal: lihat daftar layanan tanpa login
Route::get('/services', [ServiceController::class, 'index']);

/*
|--------------------------------------------------------------------------
| PROTECTED ROUTES — butuh JWT Bearer (middleware auth:api)
|--------------------------------------------------------------------------
*/

Route::middleware('auth:api')->group(function () {

    // Auth
    Route::get('/me', [AuthController::class, 'me']);
    Route::post('/logout', [AuthController::class, 'logout']);

    // Services CRUD (admin) — Week 9-12
    Route::post('/services', [ServiceController::class, 'store']);
    Route::put('/services/{id}', [ServiceController::class, 'update']);
    Route::delete('/services/{id}', [ServiceController::class, 'destroy']);

    // Orders (kalau sudah ada dari Week 12, biarkan apa adanya)
    Route::get('/orders', [OrderController::class, 'index']);
    Route::get('/orders/{id}', [OrderController::class, 'show']);
    Route::post('/orders', [OrderController::class, 'store']);
    Route::put('/orders/{id}', [OrderController::class, 'update']);
    Route::delete('/orders/{id}', [OrderController::class, 'destroy']);
});
