<?php

namespace App\Http\Controllers;

use App\Models\Order;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Log;
use Midtrans\Config;
use Midtrans\Snap;
use Throwable;
use App\Services\OrderPaymentService;
use Illuminate\Support\Facades\DB;
use Midtrans\Transaction;

class MidtransController extends Controller
{
    /**
     * Konfigurasi Midtrans dari config/services.php
     */
    private function configureMidtrans(): void
    {
        Config::$serverKey = config('services.midtrans.server_key');
        Config::$clientKey = config('services.midtrans.client_key');
        Config::$isProduction = (bool) config('services.midtrans.is_production', false);
        Config::$isSanitized = (bool) config('services.midtrans.is_sanitized', true);
        Config::$is3ds = (bool) config('services.midtrans.is_3ds', true);
    }

    /**
     * Membuat atau mengembalikan Snap Token untuk pesanan pelanggan.
     */
    public function createPayment(Request $request)
    {
        $data = $request->validate([
            'code' => 'required|string|max:50',
            'phone' => 'required|string|max:20',
        ]);

        $code = strtoupper(trim($data['code']));
        $phone = preg_replace('/\D/', '', $data['phone']);

        $order = Order::with('items')
            ->where('code', $code)
            ->where('phone', $phone)
            ->first();

        if (!$order || $order->channel !== 'online') {
            return response()->json([
                'message' => 'Pesanan tidak ditemukan.',
            ], 404);
        }

        if ($order->payment_verified || $order->payment_status === 'settlement') {
            return response()->json([
                'message' => 'Pesanan ini sudah dibayar.',
            ], 422);
        }

        if ($order->status !== 'menunggu_bayar') {
            return response()->json([
                'message' => $order->status === 'menunggu_ongkir'
                    ? 'Tunggu admin menetapkan ongkos kirim terlebih dahulu.'
                    : 'Pesanan ini belum bisa dibayar.',
            ], 422);
        }

        if ((int) $order->total <= 0) {
            return response()->json([
                'message' => 'Total pembayaran pesanan tidak valid.',
            ], 422);
        }

        // Gunakan token yang sudah dibuat jika transaksi masih menunggu pembayaran.
        if (
            $order->snap_token &&
            in_array($order->payment_status, ['pending', ''], true)
        ) {
            return response()->json([
                'token' => $order->snap_token,
                'redirect_url' => $order->snap_redirect_url,
                'order_code' => $order->code,
            ]);
        }

        $this->configureMidtrans();

        if (empty(Config::$serverKey)) {
            Log::error('Midtrans Server Key belum dikonfigurasi.');
            return response()->json([
                'message' => 'Konfigurasi pembayaran belum tersedia.',
            ], 500);
        }

        $params = [
            'transaction_details' => [
                'order_id' => $order->code,
                'gross_amount' => (int) $order->total,
            ],
            'item_details' => [
                [
                    'id' => $order->code,
                    'price' => (int) $order->total,
                    'quantity' => 1,
                    'name' => 'Pesanan SAEVE ' . $order->code,
                ],
            ],
            'customer_details' => [
                'first_name' => $order->customer_name,
                'phone' => $order->phone,
            ],
            'callbacks' => [
                'finish' => 'https://napping-heroics-untimed.ngrok-free.dev/',
            ],
        ];

        try {
            $snap = Snap::createTransaction($params);

            if (empty($snap->token) || empty($snap->redirect_url)) {
                throw new \RuntimeException('Respons Snap Token tidak lengkap.');
            }

            $order->update([
                'payment_method' => 'midtrans',
                'payment_status' => 'pending',
                'snap_token' => $snap->token,
                'snap_redirect_url' => $snap->redirect_url,
            ]);

            return response()->json([
                'token' => $snap->token,
                'redirect_url' => $snap->redirect_url,
                'order_code' => $order->code,
            ]);
        } catch (Throwable $e) {
            Log::error('Gagal membuat transaksi Midtrans.', [
                'order_code' => $order->code,
                'error' => $e->getMessage(),
            ]);

            return response()->json([
                'message' => 'Gagal menghubungkan pembayaran ke Midtrans. Silakan coba lagi.',
            ], 502);
        }
    }

    public function notification()
    {
        $this->configureMidtrans();

        $signatureSecret = config('services.midtrans.signature_secret_key');

        if (empty($signatureSecret)) {
            return response()->json(['message' => 'Payment configuration unavailable.'], 500);
        }

        $payload = request()->json()->all();

        $required = [
            'order_id',
            'status_code',
            'gross_amount',
            'signature_key',
            'transaction_id',
        ];

        foreach ($required as $field) {
            if (empty($payload[$field])) {
                return response()->json(['message' => 'Invalid notification.'], 400);
            }
        }

        // Verifikasi tanda tangan notifikasi dari Midtrans.
        $expectedSignature = hash(
            'sha512',
            $payload['order_id'] .
            $payload['status_code'] .
            $payload['gross_amount'] .
            $signatureSecret
        );

        if (!hash_equals($expectedSignature, $payload['signature_key'])) {
            return response()->json(['message' => 'Invalid signature.'], 403);
        }
        
                
        try {
            // Ambil status transaksi langsung dari Midtrans.
            $status = (object) Transaction::status($payload['transaction_id']);

            if (
                (string) $status->order_id !== (string) $payload['order_id'] ||
                (string) $status->transaction_id !== (string) $payload['transaction_id']
            ) {
                return response()->json(['message' => 'Transaction mismatch.'], 422);
            }

            $order = Order::where('code', $status->order_id)->first();

            if (!$order || $order->channel !== 'online') {
                return response()->json(['message' => 'Order not found.'], 404);
            }

            // Pastikan nominal pembayaran sesuai.
            $midtransAmount = number_format((float) $status->gross_amount, 2, '.', '');
            $orderAmount = number_format((float) $order->total, 2, '.', '');

            if ($midtransAmount !== $orderAmount) {
                return response()->json(['message' => 'Payment amount mismatch.'], 422);
            }

            $transactionStatus = (string) $status->transaction_status;
            $fraudStatus = (string) ($status->fraud_status ?? '');

            // Pembayaran berhasil.
            if (
                (string) $status->status_code === '200' &&
                (
                    $transactionStatus === 'settlement' ||
                    ($transactionStatus === 'capture' && $fraudStatus === 'accept')
                )
            ) {
                app(OrderPaymentService::class)->confirm(
                    $order,
                    (string) $status->transaction_id,
                    $transactionStatus
                );

                return response()->json(['message' => 'Payment processed.']);
            }

            // Proses status pembayaran selain berhasil.
            if (!$order->payment_verified) {
                $paymentStatus = match ($transactionStatus) {
                    'pending' => 'pending',
                    'deny' => 'deny',
                    'cancel' => 'cancel',
                    'expire' => 'expire',
                    'failure' => 'failure',
                    default => null,
                };

                if ($paymentStatus) {
                    $order->update([
                        'payment_status' => $paymentStatus,
                        'midtrans_transaction_id' => $status->transaction_id,
                    ]);
                }
            }

            return response()->json(['message' => 'Notification received.']);

        } catch (\Illuminate\Validation\ValidationException $e) {
            Log::warning('Midtrans notification validation failed.', [
                'error' => $e->getMessage(),
                'order_id' => $payload['order_id'] ?? null,
            ]);

            return response()->json(['message' => 'Notification acknowledged.']);

        } catch (Throwable $e) {
            Log::error('Midtrans notification error.', [
                'error' => $e->getMessage(),
                'order_id' => $payload['order_id'] ?? null,
            ]);

            return response()->json(['message' => 'Notification processing failed.'], 500);
        }

        }
};