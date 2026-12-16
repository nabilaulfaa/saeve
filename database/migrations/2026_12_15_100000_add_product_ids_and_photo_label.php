<?php
use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration {
    public function up(): void
    {
        Schema::table('vouchers', fn (Blueprint $t) => $t->json('product_ids')->nullable()->after('category'));
        Schema::table('product_photos', fn (Blueprint $t) => $t->string('label', 40)->nullable()->after('color'));
    }

    public function down(): void
    {
        Schema::table('vouchers', fn (Blueprint $t) => $t->dropColumn('product_ids'));
        Schema::table('product_photos', fn (Blueprint $t) => $t->dropColumn('label'));
    }
};
