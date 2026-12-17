<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (!Schema::hasColumn('orders', 'payment_status')) {
            Schema::table('orders', function (Blueprint $table) {
                $table->string('payment_status')->nullable();
            });
        }

        if (!Schema::hasColumn('orders', 'midtrans_transaction_id')) {
            Schema::table('orders', function (Blueprint $table) {
                $table->string('midtrans_transaction_id')
                    ->nullable()
                    ->unique();
            });
        }

        if (!Schema::hasColumn('orders', 'snap_token')) {
            Schema::table('orders', function (Blueprint $table) {
                $table->text('snap_token')->nullable();
            });
        }

        if (!Schema::hasColumn('orders', 'snap_redirect_url')) {
            Schema::table('orders', function (Blueprint $table) {
                $table->text('snap_redirect_url')->nullable();
            });
        }
    }

    public function down(): void
    {
        // Tidak menghapus kolom agar data Midtrans lama tetap aman.
    }
};
