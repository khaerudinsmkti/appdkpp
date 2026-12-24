<?php

namespace Database\Seeders;

use App\Models\Permission;
use App\Models\Role;
use App\Models\User;
use Illuminate\Database\Seeder;

class AccessMatrixSeeder extends Seeder
{
    public function run(): void
    {
        $permissions = [
            // Dashboard
            [
                'slug' => 'dashboard.view',
                'name' => 'Lihat Dashboard Analisis',
                'module' => 'Dashboard',
                'description' => 'Mengakses halaman ringkasan dashboard analisis utama.',
            ],

            // Peta LP2B & LSD
            [
                'slug' => 'spatial_maps.view',
                'name' => 'Lihat Daftar Peta LP2B & LSD',
                'module' => 'Peta LP2B & LSD',
                'description' => 'Melihat daftar file peta spasial LP2B dan LSD per kecamatan.',
            ],
            [
                'slug' => 'spatial_maps.manage',
                'name' => 'Kelola & Unggah Peta LP2B & LSD',
                'module' => 'Peta LP2B & LSD',
                'description' => 'Mengunggah, mengaktifkan/nonaktifkan, dan menghapus file KMZ/GeoJSON.',
            ],

            // Peta Tanam, Kekeringan & Puso
            [
                'slug' => 'crop_monitoring.view',
                'name' => 'Lihat Data Tanam, Kekeringan & Puso',
                'module' => 'Sebaran Tanam & Panen',
                'description' => 'Melihat laporan luas tanam, perkiraan panen, kekeringan, dan puso level desa.',
            ],
            [
                'slug' => 'crop_monitoring.manage',
                'name' => 'Kelola Data Tanam, Kekeringan & Puso',
                'module' => 'Sebaran Tanam & Panen',
                'description' => 'Menambah, mengubah, menghapus, dan impor CSV laporan tanam & puso per desa.',
            ],

            // Kesehatan Hewan (Keswan)
            [
                'slug' => 'keswan.view',
                'name' => 'Lihat Basis Pengetahuan Keswan',
                'module' => 'Kesehatan Hewan',
                'description' => 'Melihat data penyakit, obat, gejala, dan artikel edukasi Keswan.',
            ],
            [
                'slug' => 'keswan.manage',
                'name' => 'Kelola Data Penyakit, Obat & Artikel',
                'module' => 'Kesehatan Hewan',
                'description' => 'Menambah dan menghapus data penyakit, master obat, serta artikel edukasi.',
            ],
            [
                'slug' => 'keswan_consultation.view',
                'name' => 'Lihat Konsultasi Dokter Hewan',
                'module' => 'Kesehatan Hewan',
                'description' => 'Melihat antrean pertanyaan konsultasi masyarakat & foto hewan.',
            ],
            [
                'slug' => 'keswan_consultation.reply',
                'name' => 'Jawab & Kelola Konsultasi Dokter Hewan',
                'module' => 'Kesehatan Hewan',
                'description' => 'Membalas pertanyaan konsultasi, mengubah status, dan menghapus konsultasi.',
            ],

            // Matriks Hak Akses & Pengguna
            [
                'slug' => 'access_matrix.view',
                'name' => 'Lihat Matriks Hak Akses',
                'module' => 'Hak Akses & Pengguna',
                'description' => 'Melihat daftar role, matriks izin modul, dan penetapan role pengguna.',
            ],
            [
                'slug' => 'access_matrix.manage',
                'name' => 'Kelola Role & Matriks Hak Akses',
                'module' => 'Hak Akses & Pengguna',
                'description' => 'Mengubah centang matriks hak akses, membuat role baru, dan mengatur role pengguna.',
            ],
            [
                'slug' => 'users.manage',
                'name' => 'Tambah Akun Operator / Admin',
                'module' => 'Hak Akses & Pengguna',
                'description' => 'Membuat akun admin/operator internal baru karena registrasi publik dinonaktifkan.',
            ],

            // Pengaturan Sistem
            [
                'slug' => 'branding.manage',
                'name' => 'Kelola Logo & Favicon Aplikasi',
                'module' => 'Pengaturan Sistem',
                'description' => 'Mengubah logo aplikasi, favicon browser, nama, dan subjudul aplikasi.',
            ],
            [
                'slug' => 'llm_api.manage',
                'name' => 'Kelola API LLM (Vision AI Keswan)',
                'module' => 'Pengaturan Sistem',
                'description' => 'Mengatur provider, model, dan kode API LLM terenkripsi untuk analisis foto kotoran hewan.',
            ],
        ];

        $permissionMap = [];
        foreach ($permissions as $data) {
            $perm = Permission::updateOrCreate(
                ['slug' => $data['slug']],
                $data,
            );
            $permissionMap[$data['slug']] = $perm->id;
        }

        $roles = [
            'super_admin' => [
                'name' => 'Super Admin',
                'description' => 'Akses penuh ke seluruh modul, pengaturan, dan matriks hak akses.',
                'is_system' => true,
                'permissions' => array_keys($permissionMap),
            ],
            'admin_peta' => [
                'name' => 'Admin Peta LP2B & LSD',
                'description' => 'Mengelola peta spasial LP2B, LSD, dan sebaran tanam/panen Kabupaten Indramayu.',
                'is_system' => true,
                'permissions' => [
                    'dashboard.view',
                    'spatial_maps.view',
                    'spatial_maps.manage',
                    'crop_monitoring.view',
                    'crop_monitoring.manage',
                ],
            ],
            'admin_keswan' => [
                'name' => 'Admin Keswan',
                'description' => 'Mengelola data penyakit hewan, master obat, artikel edukasi, konsultasi, dan API LLM Keswan.',
                'is_system' => true,
                'permissions' => [
                    'dashboard.view',
                    'keswan.view',
                    'keswan.manage',
                    'keswan_consultation.view',
                    'keswan_consultation.reply',
                    'llm_api.manage',
                ],
            ],
            'dokter_hewan' => [
                'name' => 'Dokter Hewan',
                'description' => 'Meninjau dan menjawab pertanyaan konsultasi kesehatan hewan dari masyarakat.',
                'is_system' => true,
                'permissions' => [
                    'dashboard.view',
                    'keswan_consultation.view',
                    'keswan_consultation.reply',
                ],
            ],
            'operator' => [
                'name' => 'Operator / Verifikator',
                'description' => 'Akses baca untuk memantau dashboard, data peta, tanam/panen, dan data Keswan.',
                'is_system' => false,
                'permissions' => ['dashboard.view', 'spatial_maps.view', 'crop_monitoring.view', 'keswan.view'],
            ],
        ];

        $roleModels = [];
        foreach ($roles as $slug => $cfg) {
            $role = Role::updateOrCreate(
                ['slug' => $slug],
                [
                    'name' => $cfg['name'],
                    'description' => $cfg['description'],
                    'is_system' => $cfg['is_system'],
                ],
            );

            $permIds = collect($cfg['permissions'])
                ->map(fn (string $p) => $permissionMap[$p] ?? null)
                ->filter()
                ->values()
                ->all();

            $role->permissions()->sync($permIds);
            $roleModels[$slug] = $role;
        }

        // Assign existing users without a role to super_admin so current admins are never locked out
        if (isset($roleModels['super_admin'])) {
            User::query()
                ->whereNull('role_id')
                ->update(['role_id' => $roleModels['super_admin']->id]);
        }
    }
}
