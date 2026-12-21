import { Head, router, useForm, usePage } from '@inertiajs/react';
import {
    CheckCircle2,
    KeyRound,
    Layers,
    Lock,
    Pencil,
    Plus,
    Save,
    ShieldCheck,
    Trash2,
    UserPlus,
    Users,
} from 'lucide-react';
import { type FormEvent, Fragment, useEffect, useMemo, useState } from 'react';
import InputError from '@/components/input-error';
import { PageBanner } from '@/components/page-banner';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import { Spinner } from '@/components/ui/spinner';

interface RoleItem {
    id: number;
    slug: string;
    name: string;
    description: string | null;
    is_system: boolean;
    users_count: number;
    permission_ids: number[];
}

interface PermissionItem {
    id: number;
    slug: string;
    name: string;
    module: string;
    description: string | null;
}

interface UserItem {
    id: number;
    name: string;
    email: string;
    role_id: number | null;
    role_name: string;
    role_slug: string | null;
    created_at: string;
}

interface AccessMatrixProps {
    roles: RoleItem[];
    permissions: PermissionItem[];
    users: UserItem[];
    stats: {
        totalRoles: number;
        totalPermissions: number;
        totalUsers: number;
        protectedModules: number;
    };
}

export default function AccessMatrixIndex({
    roles,
    permissions,
    users,
    stats,
}: AccessMatrixProps) {
    const { auth } = usePage().props;
    const userPermissions = auth?.permissions ?? [];
    const canManageMatrix = userPermissions.includes('access_matrix.manage');
    const canManageUsers = userPermissions.includes('users.manage');

    const [activeTab, setActiveTab] = useState<'matrix' | 'users'>('matrix');

    // Local matrix state: roleId -> Set of permissionIds
    const buildInitialMatrix = (roleList: RoleItem[]) => {
        const state: Record<number, number[]> = {};
        for (const role of roleList) {
            state[role.id] = [...role.permission_ids];
        }
        return state;
    };

    const [matrix, setMatrix] = useState<Record<number, number[]>>(() =>
        buildInitialMatrix(roles),
    );
    const [matrixDirty, setMatrixDirty] = useState(false);
    const [savingMatrix, setSavingMatrix] = useState(false);
    const [saveNotice, setSaveNotice] = useState<string | null>(null);

    useEffect(() => {
        setMatrix(buildInitialMatrix(roles));
        setMatrixDirty(false);
    }, [roles]);

    // Group permissions by module
    const groupedPermissions = useMemo(() => {
        const groups: Record<string, PermissionItem[]> = {};
        for (const perm of permissions) {
            if (!groups[perm.module]) {
                groups[perm.module] = [];
            }
            groups[perm.module].push(perm);
        }
        return Object.entries(groups);
    }, [permissions]);

    const toggleCell = (roleId: number, permissionId: number) => {
        if (!canManageMatrix) return;
        setMatrix((prev) => {
            const current = prev[roleId] ?? [];
            const exists = current.includes(permissionId);
            const next = exists
                ? current.filter((id) => id !== permissionId)
                : [...current, permissionId];
            return { ...prev, [roleId]: next };
        });
        setMatrixDirty(true);
        setSaveNotice(null);
    };

    const handleSaveMatrix = () => {
        setSavingMatrix(true);
        setSaveNotice(null);
        router.post(
            '/admin/hak-akses/matrix',
            { matrix },
            {
                preserveScroll: true,
                onSuccess: () => {
                    setMatrixDirty(false);
                    setSaveNotice('Matriks hak akses berhasil disimpan.');
                },
                onFinish: () => setSavingMatrix(false),
            },
        );
    };

    // Add New Role Form
    const roleForm = useForm({
        name: '',
        description: '',
    });

    const handleAddRole = (e: FormEvent) => {
        e.preventDefault();
        roleForm.post('/admin/hak-akses/roles', {
            preserveScroll: true,
            onSuccess: () => roleForm.reset(),
        });
    };

    // Edit Role Dialog State
    const [editingRole, setEditingRole] = useState<RoleItem | null>(null);
    const editRoleForm = useForm({
        name: '',
        description: '',
    });

    const openEditRole = (role: RoleItem) => {
        setEditingRole(role);
        editRoleForm.setData({
            name: role.name,
            description: role.description ?? '',
        });
        editRoleForm.clearErrors();
    };

    const handleUpdateRole = (e: FormEvent) => {
        e.preventDefault();
        if (!editingRole) return;
        editRoleForm.patch(`/admin/hak-akses/roles/${editingRole.id}`, {
            preserveScroll: true,
            onSuccess: () => {
                setEditingRole(null);
                setSaveNotice('Nama dan deskripsi role berhasil diperbarui.');
            },
        });
    };

    const handleDeleteRole = (role: RoleItem) => {
        if (role.slug === 'super_admin') return;
        const confirmed = window.confirm(
            `Hapus role "${role.name}"? Pengguna yang memiliki role ini akan dilepas dari role tersebut.`,
        );
        if (!confirmed) return;

        router.delete(`/admin/hak-akses/roles/${role.id}`, {
            preserveScroll: true,
            onSuccess: () => {
                setSaveNotice(`Role "${role.name}" berhasil dihapus.`);
            },
        });
    };

    // Add New Internal User Form
    const userForm = useForm({
        name: '',
        email: '',
        password: '',
        role_id: String(
            roles.find((r) => r.slug === 'operator')?.id ?? roles[0]?.id ?? '',
        ),
    });

    const handleAddUser = (e: FormEvent) => {
        e.preventDefault();
        userForm.post('/admin/hak-akses/users', {
            preserveScroll: true,
            onSuccess: () => userForm.reset('name', 'email', 'password'),
        });
    };

    const handleAssignUserRole = (userId: number, roleId: string) => {
        router.patch(
            `/admin/hak-akses/users/${userId}/role`,
            { role_id: Number(roleId) },
            { preserveScroll: true },
        );
    };

    return (
        <>
            <Head title="Matriks Hak Akses — RBAC DKPP Indramayu" />

            <div className="space-y-5">
                {/* ==================== BANNER + 4 KPI CARDS ==================== */}
                <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-border dark:bg-card">
                    <PageBanner
                        title="Matriks Hak Akses & Role Pengguna"
                        badge="Role-Based Access Control (RBAC)"
                    />

                    <div className="grid grid-cols-2 gap-3 px-4 py-3 lg:grid-cols-4">
                        <div className="flex items-center gap-3 rounded-xl border border-blue-200/70 bg-gradient-to-br from-[#EAF4FF] via-[#F3F8FF] to-white px-3 py-2.5 dark:border-blue-500/25 dark:from-blue-950/40 dark:to-slate-900/50">
                            <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-primary/12 text-primary">
                                <ShieldCheck className="size-4" />
                            </span>
                            <div className="min-w-0">
                                <p className="text-base leading-tight font-extrabold text-[#0F172A] dark:text-white">
                                    {stats.totalRoles}
                                </p>
                                <p className="truncate text-[11px] font-medium text-slate-600 dark:text-slate-300">
                                    Total Role
                                </p>
                            </div>
                        </div>

                        <div className="flex items-center gap-3 rounded-xl border border-cyan-200/70 bg-gradient-to-br from-[#E2F7FC] via-[#EDF9FD] to-[#F7FCFE] px-3 py-2.5 dark:border-cyan-500/25 dark:from-cyan-950/40 dark:to-slate-900/50">
                            <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-cyan-500/15 text-[#0E8A9E]">
                                <KeyRound className="size-4" />
                            </span>
                            <div className="min-w-0">
                                <p className="text-base leading-tight font-extrabold text-[#0F172A] dark:text-white">
                                    {stats.totalPermissions}
                                </p>
                                <p className="truncate text-[11px] font-medium text-slate-600 dark:text-slate-300">
                                    Hak Akses (Izin)
                                </p>
                            </div>
                        </div>

                        <div className="flex items-center gap-3 rounded-xl border border-amber-200/80 bg-gradient-to-br from-[#FEF6D8] via-[#FEF9E7] to-[#FFFDF5] px-3 py-2.5 dark:border-amber-500/25 dark:from-amber-950/40 dark:to-slate-900/50">
                            <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-amber-500/15 text-[#A16207]">
                                <Layers className="size-4" />
                            </span>
                            <div className="min-w-0">
                                <p className="text-base leading-tight font-extrabold text-[#0F172A] dark:text-white">
                                    {stats.protectedModules}
                                </p>
                                <p className="truncate text-[11px] font-medium text-slate-600 dark:text-slate-300">
                                    Modul Terlindungi
                                </p>
                            </div>
                        </div>

                        <div className="flex items-center gap-3 rounded-xl border border-emerald-200/75 bg-gradient-to-br from-[#ECFDF5] via-[#F3FDF8] to-white px-3 py-2.5 dark:border-emerald-500/25 dark:from-emerald-950/40 dark:to-slate-900/50">
                            <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-emerald-500/15 text-emerald-700">
                                <Users className="size-4" />
                            </span>
                            <div className="min-w-0">
                                <p className="text-base leading-tight font-extrabold text-[#0F172A] dark:text-white">
                                    {stats.totalUsers}
                                </p>
                                <p className="truncate text-[11px] font-medium text-slate-600 dark:text-slate-300">
                                    Akun Pengguna
                                </p>
                            </div>
                        </div>
                    </div>
                </section>

                {/* ==================== MAIN TABS SECTION ==================== */}
                <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-border dark:bg-card">
                    {/* Tab Header Bar */}
                    <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-slate-50/70 px-5 py-3.5 dark:border-border dark:bg-secondary/40">
                        <div className="inline-flex rounded-xl border border-slate-200 bg-white p-1 dark:border-border dark:bg-card">
                            <button
                                type="button"
                                onClick={() => setActiveTab('matrix')}
                                className={`inline-flex cursor-pointer items-center gap-2 rounded-lg px-3.5 py-1.5 text-xs font-semibold transition ${
                                    activeTab === 'matrix'
                                        ? 'bg-[#EAF4FF] text-primary'
                                        : 'text-slate-600 hover:text-[#1E293B] dark:text-muted-foreground'
                                }`}
                            >
                                <KeyRound className="size-3.5" />
                                Matriks Hak Akses
                            </button>
                            <button
                                type="button"
                                onClick={() => setActiveTab('users')}
                                className={`inline-flex cursor-pointer items-center gap-2 rounded-lg px-3.5 py-1.5 text-xs font-semibold transition ${
                                    activeTab === 'users'
                                        ? 'bg-[#EAF4FF] text-primary'
                                        : 'text-slate-600 hover:text-[#1E293B] dark:text-muted-foreground'
                                }`}
                            >
                                <Users className="size-3.5" />
                                Penetapan Role Pengguna ({users.length})
                            </button>
                        </div>

                        {activeTab === 'matrix' && canManageMatrix && (
                            <div className="flex items-center gap-2.5">
                                {matrixDirty && (
                                    <Badge variant="warning" className="text-[11px]">
                                        Ada perubahan belum disimpan
                                    </Badge>
                                )}
                                <Button
                                    type="button"
                                    size="sm"
                                    onClick={handleSaveMatrix}
                                    disabled={savingMatrix || !matrixDirty}
                                    className="gap-1.5"
                                >
                                    {savingMatrix ? (
                                        <Spinner className="size-3.5" />
                                    ) : (
                                        <Save className="size-3.5" />
                                    )}
                                    Simpan Matriks Hak Akses
                                </Button>
                            </div>
                        )}
                    </div>

                    {/* ==================== TAB 1: MATRIKS HAK AKSES ==================== */}
                    {activeTab === 'matrix' && (
                        <div className="space-y-5 p-5">
                            {saveNotice && (
                                <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-semibold text-emerald-700">
                                    <CheckCircle2 className="size-4 shrink-0" />
                                    <span>{saveNotice}</span>
                                </div>
                            )}

                            {/* Interactive Matrix Table */}
                            <div className="overflow-x-auto rounded-2xl border border-slate-200 dark:border-border">
                                <table className="w-full min-w-[780px] border-collapse text-left text-xs">
                                    <thead>
                                        <tr className="border-b border-slate-200 bg-slate-50/90 dark:border-border dark:bg-secondary/50">
                                            <th className="w-[340px] px-4 py-3.5 text-[11px] font-bold tracking-wider text-slate-500 uppercase">
                                                Modul &amp; Hak Akses
                                            </th>
                                            {roles.map((role) => (
                                                <th
                                                    key={role.id}
                                                    className="px-3 py-3.5 text-center align-top"
                                                >
                                                    <div className="inline-flex flex-col items-center gap-1">
                                                        <div className="flex items-center gap-1.5">
                                                            <span className="text-xs font-bold text-[#0F172A] dark:text-foreground">
                                                                {role.name}
                                                            </span>
                                                            {role.slug ===
                                                                'super_admin' && (
                                                                <Lock className="size-3 text-primary" />
                                                            )}
                                                        </div>
                                                        <span className="rounded-full bg-slate-200/70 px-2 py-0.5 font-mono text-[10px] text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                                                            {role.users_count}{' '}
                                                            user
                                                        </span>
                                                        {canManageMatrix && (
                                                            <div className="mt-1 flex items-center gap-1.5">
                                                                <button
                                                                    type="button"
                                                                    onClick={() =>
                                                                        openEditRole(
                                                                            role,
                                                                        )
                                                                    }
                                                                    className="inline-flex cursor-pointer items-center gap-1 rounded-md border border-blue-200 bg-[#EAF4FF]/70 px-2 py-0.5 text-[10px] font-semibold text-primary transition hover:bg-[#EAF4FF]"
                                                                    title={`Edit nama role ${role.name}`}
                                                                >
                                                                    <Pencil className="size-2.5" />
                                                                    Edit
                                                                </button>
                                                                {role.slug !==
                                                                    'super_admin' && (
                                                                    <button
                                                                        type="button"
                                                                        onClick={() =>
                                                                            handleDeleteRole(
                                                                                role,
                                                                            )
                                                                        }
                                                                        className="inline-flex cursor-pointer items-center gap-1 rounded-md border border-rose-200 bg-rose-50 px-2 py-0.5 text-[10px] font-semibold text-rose-600 transition hover:bg-rose-100"
                                                                        title={`Hapus role ${role.name}`}
                                                                    >
                                                                        <Trash2 className="size-2.5" />
                                                                        Hapus
                                                                    </button>
                                                                )}
                                                            </div>
                                                        )}
                                                    </div>
                                                </th>
                                            ))}
                                        </tr>
                                    </thead>

                                    <tbody className="divide-y divide-slate-200/80 dark:divide-border">
                                        {groupedPermissions.map(
                                            ([moduleName, perms]) => (
                                                <Fragment key={moduleName}>
                                                    {/* Module Group Header Row */}
                                                    <tr className="bg-[#EAF4FF]/45 dark:bg-primary/10">
                                                        <td
                                                            colSpan={
                                                                roles.length + 1
                                                            }
                                                            className="px-4 py-2 text-[11px] font-bold tracking-wider text-primary uppercase"
                                                        >
                                                            {moduleName}
                                                        </td>
                                                    </tr>

                                                    {/* Permission Rows */}
                                                    {perms.map((perm) => (
                                                        <tr
                                                            key={perm.id}
                                                            className="transition-colors hover:bg-slate-50/70 dark:hover:bg-secondary/20"
                                                        >
                                                            <td className="px-4 py-3">
                                                                <p className="font-bold text-[#0F172A] dark:text-foreground">
                                                                    {perm.name}
                                                                </p>
                                                                {perm.description && (
                                                                    <p className="mt-0.5 text-[11px] text-slate-500">
                                                                        {
                                                                            perm.description
                                                                        }
                                                                    </p>
                                                                )}
                                                                <span className="mt-1 inline-block font-mono text-[10px] text-slate-400">
                                                                    {perm.slug}
                                                                </span>
                                                            </td>

                                                            {roles.map(
                                                                (role) => {
                                                                    const isSuperAdmin =
                                                                        role.slug ===
                                                                        'super_admin';
                                                                    const isChecked =
                                                                        isSuperAdmin ||
                                                                        (
                                                                            matrix[
                                                                                role
                                                                                    .id
                                                                            ] ??
                                                                            []
                                                                        ).includes(
                                                                            perm.id,
                                                                        );

                                                                    return (
                                                                        <td
                                                                            key={`${role.id}-${perm.id}`}
                                                                            className="px-3 py-3 text-center align-middle"
                                                                        >
                                                                            <div className="flex justify-center">
                                                                                <Checkbox
                                                                                    checked={
                                                                                        isChecked
                                                                                    }
                                                                                    disabled={
                                                                                        isSuperAdmin ||
                                                                                        !canManageMatrix
                                                                                    }
                                                                                    onCheckedChange={() =>
                                                                                        toggleCell(
                                                                                            role.id,
                                                                                            perm.id,
                                                                                        )
                                                                                    }
                                                                                    aria-label={`${perm.name} untuk ${role.name}`}
                                                                                />
                                                                            </div>
                                                                        </td>
                                                                    );
                                                                },
                                                            )}
                                                        </tr>
                                                    ))}
                                                </Fragment>
                                            ),
                                        )}
                                    </tbody>
                                </table>
                            </div>

                            {/* Add New Role Form */}
                            {canManageMatrix && (
                                <form
                                    onSubmit={handleAddRole}
                                    className="space-y-3 rounded-2xl border border-slate-200 bg-slate-50/60 p-4 dark:border-border dark:bg-secondary/30"
                                >
                                    <div className="flex items-center gap-2">
                                        <span className="size-2 rounded-full bg-primary" />
                                        <h3 className="text-sm font-bold text-[#0F172A] dark:text-foreground">
                                            Tambah Role Kustom Baru
                                        </h3>
                                    </div>

                                    <div className="grid gap-3 sm:grid-cols-12">
                                        <div className="sm:col-span-4">
                                            <Input
                                                value={roleForm.data.name}
                                                onChange={(e) =>
                                                    roleForm.setData(
                                                        'name',
                                                        e.target.value,
                                                    )
                                                }
                                                placeholder="Nama Role (mis: Verifikator Lapangan)"
                                                required
                                            />
                                            <InputError
                                                message={roleForm.errors.name}
                                            />
                                        </div>
                                        <div className="sm:col-span-6">
                                            <Input
                                                value={
                                                    roleForm.data.description
                                                }
                                                onChange={(e) =>
                                                    roleForm.setData(
                                                        'description',
                                                        e.target.value,
                                                    )
                                                }
                                                placeholder="Deskripsi singkat tanggung jawab role (opsional)"
                                            />
                                        </div>
                                        <div className="sm:col-span-2">
                                            <Button
                                                type="submit"
                                                className="w-full gap-1.5"
                                                disabled={roleForm.processing}
                                            >
                                                <Plus className="size-4" />
                                                Tambah Role
                                            </Button>
                                        </div>
                                    </div>
                                </form>
                            )}
                        </div>
                    )}

                    {/* ==================== TAB 2: PENETAPAN ROLE PENGGUNA ==================== */}
                    {activeTab === 'users' && (
                        <div className="space-y-5 p-5">
                            {/* Add Internal User Form */}
                            {canManageUsers && (
                                <form
                                    onSubmit={handleAddUser}
                                    className="space-y-4 rounded-2xl border border-slate-200 bg-slate-50/60 p-4 dark:border-border dark:bg-secondary/30"
                                >
                                    <div className="flex items-center gap-2">
                                        <UserPlus className="size-4 text-primary" />
                                        <h3 className="text-sm font-bold text-[#0F172A] dark:text-foreground">
                                            Tambah Akun Admin / Operator Baru
                                        </h3>
                                    </div>

                                    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                                        <div className="grid gap-1">
                                            <Label className="text-xs">
                                                Nama Lengkap
                                            </Label>
                                            <Input
                                                value={userForm.data.name}
                                                onChange={(e) =>
                                                    userForm.setData(
                                                        'name',
                                                        e.target.value,
                                                    )
                                                }
                                                placeholder="Nama operator"
                                                required
                                            />
                                            <InputError
                                                message={userForm.errors.name}
                                            />
                                        </div>
                                        <div className="grid gap-1">
                                            <Label className="text-xs">
                                                Email
                                            </Label>
                                            <Input
                                                type="email"
                                                value={userForm.data.email}
                                                onChange={(e) =>
                                                    userForm.setData(
                                                        'email',
                                                        e.target.value,
                                                    )
                                                }
                                                placeholder="nama@dkpp.indramayukab.go.id"
                                                required
                                            />
                                            <InputError
                                                message={userForm.errors.email}
                                            />
                                        </div>
                                        <div className="grid gap-1">
                                            <Label className="text-xs">
                                                Password Awal
                                            </Label>
                                            <Input
                                                type="password"
                                                value={userForm.data.password}
                                                onChange={(e) =>
                                                    userForm.setData(
                                                        'password',
                                                        e.target.value,
                                                    )
                                                }
                                                placeholder="Minimal 8 karakter"
                                                required
                                            />
                                            <InputError
                                                message={
                                                    userForm.errors.password
                                                }
                                            />
                                        </div>
                                        <div className="grid gap-1">
                                            <Label className="text-xs">
                                                Role Hak Akses
                                            </Label>
                                            <Select
                                                value={userForm.data.role_id}
                                                onValueChange={(v) =>
                                                    userForm.setData(
                                                        'role_id',
                                                        v,
                                                    )
                                                }
                                            >
                                                <SelectTrigger className="h-10 rounded-xl bg-white">
                                                    <SelectValue placeholder="Pilih role" />
                                                </SelectTrigger>
                                                <SelectContent>
                                                    {roles.map((r) => (
                                                        <SelectItem
                                                            key={r.id}
                                                            value={String(r.id)}
                                                        >
                                                            {r.name}
                                                        </SelectItem>
                                                    ))}
                                                </SelectContent>
                                            </Select>
                                            <InputError
                                                message={
                                                    userForm.errors.role_id
                                                }
                                            />
                                        </div>
                                    </div>

                                    <div className="flex justify-end">
                                        <Button
                                            type="submit"
                                            size="sm"
                                            disabled={userForm.processing}
                                            className="gap-1.5"
                                        >
                                            <UserPlus className="size-3.5" />
                                            Buat Akun Pengguna
                                        </Button>
                                    </div>
                                </form>
                            )}

                            {/* Users Table */}
                            <div className="overflow-x-auto rounded-2xl border border-slate-200 dark:border-border">
                                <table className="w-full min-w-[680px] border-collapse text-left text-xs">
                                    <thead>
                                        <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-bold tracking-wider text-slate-500 uppercase">
                                            <th className="px-4 py-3">
                                                Pengguna
                                            </th>
                                            <th className="px-3 py-3">
                                                Terdaftar
                                            </th>
                                            <th className="px-4 py-3 text-right">
                                                Role Hak Akses
                                            </th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-200">
                                        {users.map((u) => (
                                            <tr
                                                key={u.id}
                                                className="hover:bg-slate-50/70"
                                            >
                                                <td className="px-4 py-3">
                                                    <div className="flex items-center gap-3">
                                                        <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-[#EAF4FF] text-xs font-bold text-primary">
                                                            {u.name
                                                                .slice(0, 1)
                                                                .toUpperCase()}
                                                        </span>
                                                        <div>
                                                            <p className="font-bold text-[#0F172A] dark:text-foreground">
                                                                {u.name}
                                                                {auth.user
                                                                    ?.id ===
                                                                    u.id && (
                                                                    <Badge
                                                                        variant="default"
                                                                        className="ml-2 text-[9px]"
                                                                    >
                                                                        Anda
                                                                    </Badge>
                                                                )}
                                                            </p>
                                                            <p className="font-mono text-[11px] text-slate-500">
                                                                {u.email}
                                                            </p>
                                                        </div>
                                                    </div>
                                                </td>
                                                <td className="px-3 py-3 font-mono text-slate-500">
                                                    {u.created_at}
                                                </td>
                                                <td className="px-4 py-3 text-right">
                                                    <div className="inline-flex justify-end">
                                                        <Select
                                                            value={
                                                                u.role_id
                                                                    ? String(
                                                                          u.role_id,
                                                                      )
                                                                    : ''
                                                            }
                                                            disabled={
                                                                !canManageMatrix
                                                            }
                                                            onValueChange={(
                                                                val,
                                                            ) =>
                                                                handleAssignUserRole(
                                                                    u.id,
                                                                    val,
                                                                )
                                                            }
                                                        >
                                                            <SelectTrigger className="h-9 w-[210px] rounded-xl border-slate-200 bg-white text-xs">
                                                                <SelectValue placeholder="Pilih role" />
                                                            </SelectTrigger>
                                                            <SelectContent>
                                                                {roles.map(
                                                                    (r) => (
                                                                        <SelectItem
                                                                            key={
                                                                                r.id
                                                                            }
                                                                            value={String(
                                                                                r.id,
                                                                            )}
                                                                        >
                                                                            {
                                                                                r.name
                                                                            }
                                                                        </SelectItem>
                                                                    ),
                                                                )}
                                                            </SelectContent>
                                                        </Select>
                                                    </div>
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        </div>
                    )}
                </section>
            </div>

            {/* Edit Role Modal */}
            <Dialog
                open={Boolean(editingRole)}
                onOpenChange={(open) => !open && setEditingRole(null)}
            >
                <DialogContent className="max-w-md rounded-2xl">
                    <DialogHeader>
                        <DialogTitle className="text-base font-bold text-[#0F172A] dark:text-foreground">
                            Edit Nama &amp; Deskripsi Role
                        </DialogTitle>
                        <DialogDescription className="text-xs">
                            Perbarui label tampilan role. Slug sistem tetap
                            terjaga agar aturan hak akses tidak berubah.
                        </DialogDescription>
                    </DialogHeader>

                    <form onSubmit={handleUpdateRole} className="space-y-4">
                        <div className="grid gap-1.5">
                            <Label htmlFor="edit-role-name" className="text-xs">
                                Nama Role
                            </Label>
                            <Input
                                id="edit-role-name"
                                value={editRoleForm.data.name}
                                onChange={(e) =>
                                    editRoleForm.setData('name', e.target.value)
                                }
                                placeholder="Nama role"
                                required
                            />
                            <InputError message={editRoleForm.errors.name} />
                        </div>

                        <div className="grid gap-1.5">
                            <Label
                                htmlFor="edit-role-description"
                                className="text-xs"
                            >
                                Deskripsi Role
                            </Label>
                            <Input
                                id="edit-role-description"
                                value={editRoleForm.data.description}
                                onChange={(e) =>
                                    editRoleForm.setData(
                                        'description',
                                        e.target.value,
                                    )
                                }
                                placeholder="Deskripsi singkat peran"
                            />
                            <InputError
                                message={editRoleForm.errors.description}
                            />
                        </div>

                        <DialogFooter className="gap-2 pt-2">
                            <Button
                                type="button"
                                variant="outline"
                                onClick={() => setEditingRole(null)}
                            >
                                Batal
                            </Button>
                            <Button
                                type="submit"
                                disabled={editRoleForm.processing}
                                className="gap-1.5"
                            >
                                {editRoleForm.processing ? (
                                    <Spinner className="size-3.5" />
                                ) : (
                                    <Save className="size-3.5" />
                                )}
                                Simpan Perubahan
                            </Button>
                        </DialogFooter>
                    </form>
                </DialogContent>
            </Dialog>
        </>
    );
}

AccessMatrixIndex.layout = {
    breadcrumbs: [
        {
            title: 'Matriks Hak Akses',
            href: '/admin/hak-akses',
        },
    ],
};
