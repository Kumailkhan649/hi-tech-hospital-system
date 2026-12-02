<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

/**
 * Independent deny-by-default boundary for the restricted viewer role.
 * Existing roles flow through unchanged. Viewer may only use the new
 * appointment-scoped endpoints within the normal authenticated API group.
 * Auth /me and /logout live outside this group and remain available.
 */
class PrivateViewerApiIsolation
{
    public function handle(Request $request, Closure $next): Response
    {
        if ($request->user()?->role?->slug !== 'private_patient_viewer') {
            return $next($request);
        }

        if (!$request->is('api/private-viewer/*')) {
            return response()->json([
                'message' => 'Private Patient Viewer is restricted to selected visits.',
            ], 403);
        }

        return $next($request);
    }
}
