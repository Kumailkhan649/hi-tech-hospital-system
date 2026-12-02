<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Resources\UserResource;
use App\Models\Role;
use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Validation\Rule;

class UserController extends Controller
{
    private function actorRole(User $actor): ?string
    {
        $actor->loadMissing('role');

return $actor->role?->slug;
    }

private function ensureRoleAssignable(User $actor, Role $role): void
    {
        $actorRole = $this->actorRole($actor);

if ($actorRole === 'super-admin') {
            return;
        }

if (
            $actorRole === 'admin' &&
            in_array($role->slug, ['super-admin', 'admin'], true)
        ) {
            abort(403, 'Only Super Admin can assign administrator roles.');
        }

if (
            $actorRole === 'manager' &&
            in_array(
                $role->slug,
                ['super-admin', 'admin', 'manager'],
                true
            )
        ) {
            abort(403, 'Managers cannot assign privileged roles.');
        }

if (!in_array($actorRole, ['admin', 'manager'], true)) {
            abort(403, 'You are not authorized to assign staff roles.');
        }
    }

private function ensureCanManageTarget(
        User $actor,
        User $target
    ): void {
        $actorRole = $this->actorRole($actor);
        $target->loadMissing('role');

if ($actor->id === $target->id) {
            return;
        }

$targetRole = $target->role?->slug;

if (!$targetRole) {
            abort(403, 'The target account has no assigned role.');
        }

if (
            $targetRole === 'super-admin' &&
            $actorRole !== 'super-admin'
        ) {
            abort(403, 'Only Super Admin can manage this account.');
        }

if (
            $targetRole === 'admin' &&
            $actorRole !== 'super-admin'
        ) {
            abort(403, 'Only Super Admin can manage administrator accounts.');
        }

if (
            $targetRole === 'manager' &&
            !in_array($actorRole, ['super-admin', 'admin'], true)
        ) {
            abort(403, 'Only administrators can manage managers.');
        }
    }

public function index(Request $request)
    {
        $actorRole = $this->actorRole($request->user());

$query = User::with(['role', 'department']);

if ($actorRole === 'manager') {
            $query->whereHas('role', function ($q) {
                $q->whereNotIn('slug', ['super-admin', 'admin']);
            });
        }

if ($actorRole === 'admin') {
            $query->whereHas('role', function ($q) {
                $q->where('slug', '!=', 'super-admin');
            });
        }

if ($request->filled('role')) {
            $query->whereHas('role', function ($q) use ($request) {
                $q->where('slug', $request->role);
            });
        }

return UserResource::collection(
            $query->latest()->paginate(20)
        );
    }

public function show(Request $request, User $user)
    {
        $this->ensureCanManageTarget($request->user(), $user);

return new UserResource(
            $user->load(['role', 'department'])
        );
    }

public function store(Request $request)
    {
        $data = $request->validate([
            'name' => ['required', 'string', 'max:255'],
            'email' => [
                'required',
                'email',
                'max:255',
                Rule::unique('users', 'email'),
            ],
            'password' => ['required', 'string', 'min:8'],
            'phone' => ['nullable', 'string', 'max:20'],
            'role_id' => ['required', 'integer', 'exists:roles,id'],
            'department_id' => [
                'nullable',
                'integer',
                'exists:departments,id',
            ],
        ]);

$role = Role::findOrFail($data['role_id']);

$this->ensureRoleAssignable($request->user(), $role);

$user = User::create([
            'name' => $data['name'],
            'email' => $data['email'],
            'password' => Hash::make($data['password']),
            'phone' => $data['phone'] ?? null,
            'role_id' => $role->id,
            'department_id' => $data['department_id'] ?? null,
            'status' => 'active',
        ]);

return response()->json(
            new UserResource(
                $user->load(['role', 'department'])
            ),
            201
        );
    }

public function update(Request $request, User $user)
    {
        $actor = $request->user();

$this->ensureCanManageTarget($actor, $user);

$data = $request->validate([
            'name' => [
                'sometimes',
                'required',
                'string',
                'max:255',
            ],
            'email' => [
                'sometimes',
                'required',
                'email',
                'max:255',
                Rule::unique('users', 'email')->ignore($user->id),
            ],
            'phone' => ['nullable', 'string', 'max:20'],
            'role_id' => [
                'sometimes',
                'required',
                'integer',
                'exists:roles,id',
            ],
            'department_id' => [
                'nullable',
                'integer',
                'exists:departments,id',
            ],
            'status' => [
                'sometimes',
                'required',
                Rule::in(['active', 'suspended']),
            ],
        ]);

$roleChanged = (
            array_key_exists('role_id', $data) &&
            (int) $data['role_id'] !== (int) $user->role_id
        );

$statusChanged = (
            array_key_exists('status', $data) &&
            $data['status'] !== $user->status
        );

if ($roleChanged) {
            $requestedRole = Role::findOrFail($data['role_id']);

$this->ensureRoleAssignable($actor, $requestedRole);
        }

if ($actor->id === $user->id) {
            if ($roleChanged) {
                abort(403, 'You cannot change your own role.');
            }

if (
                isset($data['status']) &&
                $data['status'] === 'suspended'
            ) {
                abort(403, 'You cannot suspend your own account.');
            }
        }

DB::transaction(function () use (
            $user,
            $data,
            $roleChanged,
            $statusChanged
        ) {
            $user->update($data);

if ($roleChanged || $statusChanged) {
                $user->tokens()->delete();
            }
        });

return new UserResource(
            $user->fresh()->load(['role', 'department'])
        );
    }

public function destroy(Request $request, User $user)
    {
        $actor = $request->user();

$actor->loadMissing('role');
        $user->loadMissing('role');

if ($actor->id === $user->id) {
            return response()->json([
                'message' => 'You cannot remove your own account.',
            ], 403);
        }

if (
            !$user->role ||
            in_array(
                $user->role->slug,
                ['super-admin', 'admin'],
                true
            )
        ) {
            return response()->json([
                'message' => 'Administrator accounts cannot be removed here.',
            ], 403);
        }

if (
            $user->role->slug === 'manager' &&
            !in_array(
                $actor->role?->slug,
                ['super-admin', 'admin'],
                true
            )
        ) {
            return response()->json([
                'message' => 'Only administrators can remove managers.',
            ], 403);
        }

DB::transaction(function () use ($user) {
            $user->tokens()->delete();
            $user->delete();
        });

return response()->json([
            'message' => 'Staff member removed successfully.',
        ]);
    }
}
