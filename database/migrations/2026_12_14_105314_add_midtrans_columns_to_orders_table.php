
<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('orders', function (Blueprint $table) {
            $table->string('payment_status')->nullable()->after('payment_verified');
            $table->string('midtrans_transaction_id')->nullable()->unique();
            $table->text('snap_token')->nullable();
            $table->text('snap_redirect_url')->nullable();
        });
    }

    public function down(): void
    {
        Schema::table('orders', function (Blueprint $table) {
            $table->dropUnique(['midtrans_transaction_id']);
            $table->dropColumn([
                'payment_status',
                'midtrans_transaction_id',
                'snap_token',
                'snap_redirect_url',
            ]);
        });
    }
};
