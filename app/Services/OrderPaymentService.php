<?php

namespace App\Services;

use App\Models\Order;
use App\Models\ProductVariant;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

class OrderPaymentService
{
    public function confirm(
        Order $order,
        ?string $transactionId = null,
        ?string $paymentStatus = null
    ): Order {
        return DB::transaction(function () use ($order, $transactionId, $paymentStatus) {
            $o = Order::with('items')
                ->lockForUpdate()
                ->findOrFail($order->id);

            // Webhook bisa dikirim lebih dari satu kali.
            if ($o->payment_verified) {
                return $o;
            }

            if ($o->status !== 'menunggu_bayar') {
                throw ValidationException::withMessages([
                    'error' => 'Status pesanan tidak sesuai untuk pembayaran.',
                ]);
            }

            $variants = ProductVariant::whereIn(
                'id',
                $o->items->pluck('variant_id')->filter()->unique()
            )->lockForUpdate()->get()->keyBy('id');

            // Periksa seluruh stok sebelum mengurangi satu pun.
            $stockAvailable = true;

            foreach ($o->items as $item) {
                if ($item->variant_id === null) {
                    continue;
                }

                if (($variants[$item->variant_id]->stock ?? 0) < $item->qty) {
                    $stockAvailable = false;
                    break;
                }
            }

            // Kurangi stok hanya jika seluruh item tersedia.
            if ($stockAvailable) {
                foreach ($o->items as $item) {
                    if ($item->variant_id === null) {
                        continue;
                    }

                    $variants[$item->variant_id]->decrement('stock', $item->qty);
                }
            }

            $o->update([
                'payment_verified' => true,
                'paid_at' => now(),
                'stock_deducted' => $stockAvailable,
                'status' => $stockAvailable ? 'diproses' : 'tindak_lanjut',
                'payment_method' => $transactionId ? 'midtrans' : $o->payment_method,
                'payment_status' => $paymentStatus ?? $o->payment_status,
                'midtrans_transaction_id' => $transactionId ?? $o->midtrans_transaction_id,
            ]);

            return $o->fresh('items');
        });
    }
}
