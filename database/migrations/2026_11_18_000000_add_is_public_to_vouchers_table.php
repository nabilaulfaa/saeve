<?php
use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration {
    public function up(): void
    {
        Schema::table('vouchers', function (Blueprint $t) {
            // true  = tampil di daftar voucher pelanggan (seperti marketplace)
            // false = voucher khusus: hanya bisa dipakai kalau pelanggan mengetik kodenya
            $t->boolean('is_public')->default(true)->after('is_active');
        });
    }

    public function down(): void
    {
        Schema::table('vouchers', fn (Blueprint $t) => $t->dropColumn('is_public'));
    }
};
