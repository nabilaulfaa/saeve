<?php
use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration {
    public function up(): void
    {
        Schema::table('vouchers', fn (Blueprint $t) => $t->string('category', 30)->nullable()->after('channel'));
        Schema::table('orders', fn (Blueprint $t) => $t->timestamp('delivered_at')->nullable());
        Schema::create('settings', function (Blueprint $t) {
            $t->string('key')->primary();
            $t->text('value')->nullable();
        });
    }

    public function down(): void
    {
        Schema::table('vouchers', fn (Blueprint $t) => $t->dropColumn('category'));
        Schema::table('orders', fn (Blueprint $t) => $t->dropColumn('delivered_at'));
        Schema::dropIfExists('settings');
    }
};
