<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Role;
use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Validator;

class AuthController extends Controller
{

public function register(Request $request)
    {
        $validator = Validator::make($request->all(), [
            'name' => 'required|string|max:255',
            'email' => 'required|string|email|max:255|unique:users',
            'password' => 'required|string|min:8|confirmed',
            'phone' => 'nullable|string|max:20',
            'role_id' => 'required|exists:roles,id',
            'department_id' => 'nullable|exists:departments,id',
        ]);

        if ($validator->fails()) {
            return response()->json([
                'message' => 'Validation failed',
                'errors' => $validator->errors(),
            ], 422);
        }

$requestedRole = Role::find($request->input('role_id'));

        $actor = $request->user();

        $actorRole = $actor?->role?->slug;

        if (
            in_array($requestedRole?->slug, ['super-admin', 'admin'], true) &&
            $actorRole !== 'super-admin'
        ) {
            return response()->json([
                'message' => 'Only Super Admin can create administrator accounts.',
            ], 403);
        }

$user = User::create([
            'name' => $request->name,
            'email' => $request->email,
            'password' => Hash::make($request->password),
            'phone' => $request->phone,
            'role_id' => $request->role_id,
            'department_id' => $request->department_id,
            'status' => 'active',
        ]);

        return response()->json([
            'message' => 'User created successfully',
            'user' => $user->load(
                'role.permissions',
                'department'
            ),
        ], 201);
    }

public function login(Request $request)
    {
        $validator = Validator::make($request->all(), [
            'email' => 'required|string|email',
            'password' => 'required|string',
        ]);

        if ($validator->fails()) {
            return response()->json([
                'message' => 'Validation failed',
                'errors' => $validator->errors(),
            ], 422);
        }

        $user = User::where(
            'email',
            $request->email
        )->first();

if (
            !$user ||
            !Hash::check(
                $request->password,
                $user->password
            )
        ) {
            return response()->json([
                'message' => 'Invalid credentials',
            ], 401);
        }

if ($user->status !== 'active') {
            return response()->json([
                'message' => 'Your account is suspended. Contact the administrator.',
            ], 403);
        }

$token = $user
            ->createToken('auth_token')
            ->plainTextToken;

$user->update([
            'last_login_at' => now(),
        ]);

        return response()->json([
            'message' => 'Login successful',
            'user' => $user->load(
                'role.permissions',
                'department'
            ),
            'token' => $token,
            'token_type' => 'Bearer',
        ]);
    }

public function logout(Request $request)
    {
        $user = $request->user();

        $currentToken = $user?->currentAccessToken();

        if ($currentToken) {
            $currentToken->delete();
        }

        return response()->json([
            'message' => 'Logged out successfully',
        ]);
    }

public function me(Request $request)
    {
        return response()->json([
            'user' => $request->user()->load(
                'role.permissions',
                'department'
            ),
        ]);
    }
}
