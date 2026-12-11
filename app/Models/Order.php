<?php
namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Facades\DB;

class Order extends Model
{
    protected $guarded = [];

    protected function casts(): array
    {
        return ['paid_at' => 'datetime'];
    }

    public function items()
    {
        return $this->hasMany(OrderItem::class);
    }

    /*
     * Kode pesanan: sumber - tanggal bulan tahun (WIB) - nomor antrian hari itu.
     *   WEB-101226-001  = pesanan pertama tanggal 10-12-2026, dari website
     *   POS-101226-002  = pesanan kedua di hari yang sama, dari kasir
     * Antrian dipakai bersama oleh website dan kasir, dan mulai lagi dari 001 setiap hari.
     * Kalau dua pesanan masuk bersamaan, baris penghitung dikunci: yang lebih dulu diproses database
     * mendapat nomor lebih kecil, yang lain menunggu giliran.
     * $channel: 'pos' untuk kasir, selain itu dianggap website.
     */
    public static function newCode(string $channel): string
    {
        $prefix = $channel === 'pos' ? 'POS' : 'WEB';
        $now = now('Asia/Jakarta');
        $date = $now->toDateString();

        $number = DB::transaction(function () use ($date) {
            // Satu perintah: buat baris hari ini (nomor 1), atau tambah 1 kalau sudah ada.
            DB::table('order_counters')->upsert(
                [['date' => $date, 'last_number' => 1]],
                ['date'],
                ['last_number' => DB::raw('order_counters.last_number + 1')]
            );

            return (int) DB::table('order_counters')->where('date', $date)->value('last_number');
        });

        return sprintf('%s-%s-%03d', $prefix, $now->format('dmy'), $number);
    }
}