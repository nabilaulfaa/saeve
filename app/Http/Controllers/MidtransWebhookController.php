<?php

namespace App\Http\Controllers;

use App\Models\Order;
use App\Models\ProductVariant;
use App\Models\Voucher;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;

class MidtransWebhookController extends Controller
{
    public function handle(Request $request)
    {
        $data = $request->all();

        foreach ([
            'order_id',
            'status_code',
            'gross_amount',
            'signature_key',
            'transaction_status',
        ] as $field) {
            if (!isset($data[$field])) {
                return response()->json([
                    'message' => "Field {$field} tidak ditemukan."
                ], 422);
            }
        }

        $expectedSignature = hash(
            'sha512',
            $data['order_id'] .
            $data['status_code'] .
            $data['gross_amount'] .
            config('services.midtrans.signature_secret_key')
        );

        if (!hash_equals($expectedSignature, $data['signature_key'])) {
        Log::error('Midtrans signature mismatch', [
            'order_id' => $data['order_id'] ?? null,
            'status_code' => $data['status_code'] ?? null,
            'gross_amount' => $data['gross_amount'] ?? null,
            'key_loaded' => !empty(config('services.midtrans.signature_secret_key')),
            'secret_length' => strlen(config('services.midtrans.signature_secret_key') ?? ''),
        ]);

    return response()->json([
        'message' => 'Invalid signature.'
    ], 403);
}

        $order = Order::where('code', $data['order_id'])->first();

        if (!$order) {
            return response()->json([
                'message' => 'Pesanan tidak ditemukan.'
            ], 404);
        }

        if (
            number_format((float) $order->total, 2, '.', '') !==
            number_format((float) $data['gross_amount'], 2, '.', '')
        ) {
            return response()->json([
                'message' => 'Nominal pembayaran tidak sesuai.'
            ], 422);
        }

        $transactionStatus = $data['transaction_status'];

        DB::transaction(function () use ($data, $transactionStatus) {
            $order = Order::where('code', $data['order_id'])
                ->lockForUpdate()
                ->with('items')
                ->firstOrFail();

            $order->midtrans_transaction_id =
                $data['transaction_id'] ?? $order->midtrans_transaction_id;

            $order->payment_status = $transactionStatus;

            $isPaid = $transactionStatus === 'settlement'
                || (
                    $transactionStatus === 'capture'
                    && ($data['fraud_status'] ?? '') === 'accept'
                );

            if (!$isPaid || $order->payment_verified) {
                $order->save();
                return;
            }

            $variants = ProductVariant::whereIn(
                'id',
                $order->items->pluck('variant_id')->filter()
            )->lockForUpdate()->get()->keyBy('id');

            $stockAvailable = true;

            foreach ($order->items as $item) {
                if (
                    !isset($variants[$item->variant_id]) ||
                    $variants[$item->variant_id]->stock < $item->qty
                ) {
                    $stockAvailable = false;
                    break;
                }
            }

            if ($stockAvailable) {
                foreach ($order->items as $item) {
                    $variants[$item->variant_id]->decrement('stock', $item->qty);
                }

                $order->stock_deducted = true;
                $order->status = 'diproses';
            } else {
                $order->stock_deducted = false;
                $order->status = 'tindak_lanjut';
            }

            if ($order->voucher_code) {
                Voucher::where('code', $order->voucher_code)
                    ->lockForUpdate()
                    ->increment('used_count');
            }

            $order->payment_verified = true;
            $order->paid_at = now();
            $order->save();
        });

        return response()->json([
            'ok' => true,
            'message' => 'Notifikasi pembayaran berhasil diproses.'
        ]);
    }
}