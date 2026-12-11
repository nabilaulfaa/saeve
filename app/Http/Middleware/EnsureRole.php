<?php
namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;

class EnsureRole
{
    public function handle(Request $r, Closure $next, string ...$roles)
    {
        foreach ($roles as $role) {
            $guard = Auth::guard($role);
            if ($guard->check() && $guard->user()->role === $role) {
                Auth::shouldUse($role); // Auth::user() di controller ikut guard ini
                $r->setUserResolver(fn () => $guard->user());
                return $next($r);
            }
        }

        if ($r->expectsJson()) {
            return response()->json(['message' => 'Tidak diizinkan'], 403);
        }
        return redirect('/masuk');
    }
}