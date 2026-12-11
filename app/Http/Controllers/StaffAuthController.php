<?php
namespace App\Http\Controllers;

use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;

class StaffAuthController extends Controller
{
    private const AREAS = ['admin', 'kasir'];

    public function form()
    {
        return view('login');
    }

    public function login(Request $r)
    {
        $c = $r->validate(['email' => 'required|email', 'password' => 'required']);
        $failed = ['email' => 'Email atau password salah.'];

        // Guard ditentukan dari peran akun yang email-nya diketik
        $role = DB::table('users')->where('email', $c['email'])->value('role');
        if (!in_array($role, self::AREAS, true) || !Auth::guard($role)->attempt($c)) {
            return back()->withErrors($failed)->onlyInput('email');
        }

        $r->session()->regenerate(); // data guard lain tetap aman
        return redirect($role === 'admin' ? '/admin' : '/kasir');
    }

    public function logout(Request $r)
    {
        // Area dari field "peran" atau dari halaman asal (referer)
        $area = $r->input('peran');
        if (!in_array($area, self::AREAS, true)) {
            $path = parse_url((string) $r->headers->get('referer'), PHP_URL_PATH) ?? '';
            $seg = explode('/', ltrim($path, '/'))[0];
            $area = in_array($seg, self::AREAS, true) ? $seg : null;
        }

        // Hanya keluar dari area itu; area lain tetap login
        foreach ($area ? [$area] : self::AREAS as $g) {
            Auth::guard($g)->logout();
        }
        $r->session()->regenerateToken();

        return redirect('/masuk');
    }
}