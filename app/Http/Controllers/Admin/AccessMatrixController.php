<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\Permission;
use App\Models\Role;
use App\Models\User;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Str;
use Illuminate\Validation\Rules\Password;
use Inertia\Inertia;
use Inertia\Response;

class AccessMatrixController extends Controller
{
    public function index(): Response
    {
        $roles = Role::with('permissions:id,slug')
            ->withCount('users')
            ->orderBy('id')
            ->get()
            ->map(fn (Role $r) => [
                'id' => $r->id,
                'slug' => $r->slug,
                'name' => $r->name,
                'description' => $r->description,
                'is_system' => $r->is_system,
                'users_count' => $r->users_count,
                'permission_ids' => $r->permissions->pluck('id')->values()->all(),
            ]);

        $permissions = Permission::orderBy('id')->get(['id', 'slug', 'name', 'module', 'description']);

        $users = User::with('role:id,slug,name')
            ->orderBy('name')
            ->get()
            ->map(fn (User $u) => [
                'id' => $u->id,
                'name' => $u->name,
                'email' => $u->email,
                'role_id' => $u->role_id,
                'role_name' => $u->role?->name ?? 'Belum Ditetapkan',
                'role_slug' => $u->role?->slug,
                'created_at' => $u->created_at?->timezone('Asia/Jakarta')->format('d M Y') ?? '-',
            ]);

        return Inertia::render('admin/access-matrix/index', [
            'roles' => $roles,
            'permissions' => $permissions,
            'users' => $users,
            'stats' => [
                'totalRoles' => $roles->count(),
                'totalPermissions' => $permissions->count(),
                'totalUsers' => $users->count(),
                'protectedModules' => $permissions->pluck('module')->unique()->count(),
            ],
        ]);
    }

    public function syncMatrix(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'matrix' => ['required', 'array'],
            'matrix.*' => ['array'],
            'matrix.*.*' => ['integer', 'exists:permissions,id'],
        ]);

        $allPermissionIds = Permission::pluck('id')->all();

        foreach ($validated['matrix'] as $roleId => $permissionIds) {
            $role = Role::find($roleId);
            if (! $role) {
                continue;
            }

            if ($role->slug === 'super_admin') {
                $role->permissions()->sync($allPermissionIds);

                continue;
            }

            $role->permissions()->sync($permissionIds);
        }

        return back()->with('success', 'Matriks hak akses berhasil diperbarui.');
    }

    public function storeRole(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'name' => ['required', 'string', 'max:100'],
            'description' => ['nullable', 'string', 'max:255'],
        ]);

        $baseSlug = Str::slug($validated['name'], '_');
        $slug = $baseSlug;
        $counter = 1;
        while (Role::where('slug', $slug)->exists()) {
            $slug = $baseSlug.'_'.$counter++;
        }

        $role = Role::create([
            'slug' => $slug,
            'name' => $validated['name'],
            'description' => $validated['description'] ?? null,
            'is_system' => false,
        ]);

        // Give default dashboard.view permission
        $dashboardPerm = Permission::where('slug', 'dashboard.view')->first();
        if ($dashboardPerm) {
            $role->permissions()->sync([$dashboardPerm->id]);
        }

        return back()->with('success', "Role \"{$role->name}\" berhasil ditambahkan.");
    }

    public function updateRole(Request $request, Role $role): RedirectResponse
    {
        $validated = $request->validate([
            'name' => ['required', 'string', 'max:100'],
            'description' => ['nullable', 'string', 'max:255'],
        ]);

        $role->update([
            'name' => $validated['name'],
            'description' => $validated['description'] ?? null,
        ]);

        return back()->with('success', "Role \"{$role->name}\" berhasil diperbarui.");
    }

    public function destroyRole(Role $role): RedirectResponse
    {
        if ($role->slug === 'super_admin') {
            return back()->withErrors(['role' => 'Role Super Admin tidak dapat dihapus.']);
        }

        $roleName = $role->name;
        $role->delete();

        return back()->with('success', "Role \"{$roleName}\" berhasil dihapus.");
    }

    public function assignUserRole(Request $request, User $user): RedirectResponse
    {
        $validated = $request->validate([
            'role_id' => ['required', 'integer', 'exists:roles,id'],
        ]);

        // Prevent removing the last super_admin from self
        if ($request->user()?->id === $user->id) {
            $targetRole = Role::find($validated['role_id']);
            if ($targetRole?->slug !== 'super_admin') {
                $otherSuperAdmins = User::where('id', '!=', $user->id)
                    ->whereHas('role', fn ($q) => $q->where('slug', 'super_admin'))
                    ->count();

                if ($otherSuperAdmins === 0) {
                    return back()->withErrors(['role_id' => 'Tidak dapat menurunkan role Super Admin terakhir.']);
                }
            }
        }

        $user->update(['role_id' => $validated['role_id']]);

        return back()->with('success', "Role untuk {$user->name} berhasil diperbarui.");
    }

    public function storeUser(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'name' => ['required', 'string', 'max:120'],
            'email' => ['required', 'email', 'max:160', 'unique:users,email'],
            'password' => ['required', Password::defaults()],
            'role_id' => ['required', 'integer', 'exists:roles,id'],
        ]);

        $user = User::create([
            'name' => $validated['name'],
            'email' => $validated['email'],
            'password' => $validated['password'],
            'role_id' => $validated['role_id'],
        ]);

        $user->forceFill(['email_verified_at' => now()])->save();

        return back()->with('success', "Akun {$user->name} berhasil dibuat.");
    }
}
