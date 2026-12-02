<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class EnsureActiveUser
{
    public function handle(Request $request, Closure $next): Response
    {
        $user = $request->user();

if (!$user) {
            return response()->json([
                'message' => 'Unauthenticated.',
            ], 401);
        }

if ($user->status !== 'active') {
            return response()->json([
                'message' => 'Your account is suspended. Contact the administrator.',
            ], 403);
        }

return $next($request);
    }
}
