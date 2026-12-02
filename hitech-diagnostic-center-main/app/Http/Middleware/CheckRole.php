<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class CheckRole
{

public function handle(
        Request $request,
        Closure $next,
        ...$roles
    ): Response {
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

if (!$user->role) {
            return response()->json([
                'message' => 'Unauthorized. No role assigned.',
            ], 403);
        }

        $role = $user->role->slug;

if ($role === 'super-admin') {
            return $next($request);
        }

if (!empty($roles) && !in_array($role, $roles, true)) {
            return response()->json([
                'message' => 'Forbidden. You do not have permission to perform this action.',
            ], 403);
        }

        return $next($request);
    }
}
