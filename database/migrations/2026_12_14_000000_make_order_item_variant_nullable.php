<?php
use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration {
    public function up(): void
    {
        // Item custom / jasa di kasir tidak punya varian produk
        Schema::table('order_items', fn (Blueprint $t) => $t->unsignedBigInteger('variant_id')->nullable()->change());
    }

    public function down(): void
    {
        // Sengaja dibiarkan nullable supaya riwayat item custom tidak hilang
    }
};
