<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Department;
use App\Models\Role;
use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Validator;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

class StaffDirectoryController extends Controller
{
    private const CLINICAL_ROLES = [
        'doctor',
        'nurse',
        'pharmacist',
        'physiotherapist',
        'laboratory_assistant',
        'radiology_technician',
        'radiologist',
    ];

private function staffQuery()
{
    return User::query()
        ->whereHas('role', function ($query) {
            $query->whereNotIn('slug', [
                'super-admin',
                'admin',
            ]);
        });
}

private function formatUser(User $user): array
    {
        $user->loadMissing(['role', 'department']);

return [
            'id' => $user->id,
            'name' => $user->name,
            'email' => $user->email,
            'phone' => $user->phone,
            'status' => $user->status,
            'role_id' => $user->role_id,
            'role_name' => $user->role?->name,
            'role_slug' => $user->role?->slug,
            'department_id' => $user->department_id,
            'department_name' => $user->department?->name,
            'last_login_at' => $user->last_login_at,
            'created_at' => $user->created_at,
        ];
    }

private function validateRole(int $roleId, User $actor): void
    {
        $role = Role::find($roleId);

if (
    !$role ||
    in_array($role->slug, ['super-admin', 'admin'], true)
) {
            throw ValidationException::withMessages([
                'role_id' => 'This role cannot be assigned from Staff Management.',
            ]);
        }

if (
          !in_array(
    $actor->role?->slug,
    ['super-admin', 'admin'],
    true
) &&
            $role->slug === 'manager'
        ) {
            throw ValidationException::withMessages([
                'role_id' => 'Only administrators can assign the Manager role.',
            ]);
        }
    }

public function index(Request $request): JsonResponse
    {
        $data = $request->validate([
            'search' => ['nullable', 'string', 'max:120'],
            'role' => ['nullable', 'string', 'max:100'],
            'status' => ['nullable', 'in:active,suspended'],
            'department_id' => ['nullable', 'integer'],
            'page' => ['nullable', 'integer', 'min:1'],
        ]);

$query = $this->staffQuery()->with([
            'role:id,name,slug',
            'department:id,name',
        ]);

if ($search = trim($data['search'] ?? '')) {
            $query->where(function ($q) use ($search) {
                $q->where('name', 'like', '%' . $search . '%')
                    ->orWhere('email', 'like', '%' . $search . '%')
                    ->orWhere('phone', 'like', '%' . $search . '%');
            });
        }

if (!empty($data['role'])) {
            $query->whereHas('role', function ($q) use ($data) {
                $q->where('slug', $data['role']);
            });
        }

if (!empty($data['status'])) {
            $query->where('status', $data['status']);
        }

if (!empty($data['department_id'])) {
            $query->where(
                'department_id',
                (int) $data['department_id']
            );
        }

$staff = $query->orderByDesc('id')->paginate(20);

$clinical = $this->staffQuery()
            ->whereHas('role', function ($q) {
                $q->whereIn('slug', self::CLINICAL_ROLES);
            })
            ->count();

$actor = $request->user();

$restrictedRoles = ['super-admin', 'admin'];

if ($actor->role?->slug === 'manager') {
            $restrictedRoles[] = 'manager';
        }

$roles = Role::query()
            ->whereNotIn('slug', $restrictedRoles)
            ->orderBy('name')
            ->get(['id', 'name', 'slug']);

$departments = Department::query()
            ->orderBy('name')
            ->get(['id', 'name']);

return response()->json([
            'data' => collect($staff->items())
                ->map(fn ($user) => $this->formatUser($user))
                ->values(),

'meta' => [
                'current_page' => $staff->currentPage(),
                'last_page' => $staff->lastPage(),
                'per_page' => $staff->perPage(),
                'total' => $staff->total(),
            ],

'stats' => [
                'total' => $this->staffQuery()->count(),
                'active' => $this->staffQuery()
                    ->where('status', 'active')
                    ->count(),
                'suspended' => $this->staffQuery()
                    ->where('status', 'suspended')
                    ->count(),
                'clinical' => $clinical,
            ],

'roles' => $roles,
            'departments' => $departments,
'can_manage_managers' =>
    in_array(
        $actor->role?->slug,
        ['super-admin', 'admin'],
        true
    ),
        ]);
    }

public function store(Request $request): JsonResponse
    {
        $validator = Validator::make($request->all(), [
            'name' => ['required', 'string', 'max:255'],
            'email' => ['required', 'email', 'max:255', 'unique:users,email'],
            'phone' => ['nullable', 'string', 'max:20'],
            'role_id' => ['required', 'integer', 'exists:roles,id'],
            'department_id' => [
                'nullable',
                'integer',
                'exists:departments,id',
            ],
            'password' => [
                'required',
                'string',
                'min:8',
                'confirmed',
            ],
        ]);

if ($validator->fails()) {
            return response()->json([
                'message' => 'Validation failed.',
                'errors' => $validator->errors(),
            ], 422);
        }

$data = $validator->validated();

$this->validateRole(
            (int) $data['role_id'],
            $request->user()
        );

$user = User::create([
            'name' => $data['name'],
            'email' => $data['email'],
            'phone' => $data['phone'] ?? null,
            'role_id' => $data['role_id'],
            'department_id' => $data['department_id'] ?? null,
            'password' => $data['password'],
            'status' => 'active',
        ]);

return response()->json([
            'message' => 'Staff account created successfully.',
            'staff' => $this->formatUser($user),
        ], 201);
    }

public function update(
        Request $request,
        User $user
    ): JsonResponse {
        $user->loadMissing('role');

if (
    !$user->role ||
    in_array(
        $user->role->slug,
        ['super-admin', 'admin'],
        true
    )
) {
    abort(
        403,
        'Privileged administrator accounts cannot be modified here.'
    );
}

if (
    !in_array(
        $request->user()->role?->slug,
        ['super-admin', 'admin'],
        true
    ) &&
    $user->role->slug === 'manager'
) {
    abort(
        403,
        'Only administrators can modify managers.'
    );
}

$data = $request->validate([
            'name' => ['sometimes', 'required', 'string', 'max:255'],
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
                'integer',
                'exists:roles,id',
            ],
            'department_id' => [
                'nullable',
                'integer',
                'exists:departments,id',
            ],
            'status' => ['sometimes', 'in:active,suspended'],
        ]);

if (isset($data['role_id'])) {
            $this->validateRole(
                (int) $data['role_id'],
                $request->user()
            );
        }

if (
            $user->id === $request->user()->id &&
            isset($data['status']) &&
            $data['status'] === 'suspended'
        ) {
            throw ValidationException::withMessages([
                'status' => 'You cannot suspend your own account.',
            ]);
        }

if (
            $user->id === $request->user()->id &&
            isset($data['role_id']) &&
            (int) $data['role_id'] !== (int) $user->role_id
        ) {
            throw ValidationException::withMessages([
                'role_id' => 'You cannot change your own role.',
            ]);
        }

$roleChanged = (
            array_key_exists('role_id', $data) &&
            (int) $data['role_id'] !== (int) $user->role_id
        );

$statusChanged = (
            array_key_exists('status', $data) &&
            $data['status'] !== $user->status
        );

\Illuminate\Support\Facades\DB::transaction(
            function () use ($user, $data, $roleChanged, $statusChanged) {
                $user->update($data);

if ($roleChanged || $statusChanged) {
                    $user->tokens()->delete();
                }
            }
        );

return response()->json([
            'message' => 'Staff account updated successfully.',
            'staff' => $this->formatUser($user->fresh()),
        ]);
    }
}
