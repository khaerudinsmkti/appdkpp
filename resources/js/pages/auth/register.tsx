import { Head } from '@inertiajs/react';
import TextLink from '@/components/text-link';
import { login } from '@/routes';

export default function Register() {
    return (
        <>
            <Head title="Pendaftaran Dinonaktifkan" />

            <div className="space-y-4 text-center">
                <p className="text-sm leading-relaxed text-slate-600 dark:text-muted-foreground">
                    Pendaftaran akun baru saat ini dinonaktifkan. Silakan
                    hubungi administrator DKPP Kabupaten Indramayu untuk akses
                    akun.
                </p>
                <div className="text-sm">
                    <TextLink href={login()}>Kembali ke halaman masuk</TextLink>
                </div>
            </div>
        </>
    );
}

Register.layout = {
    title: 'Pendaftaran Dinonaktifkan',
    description: 'Akses pendaftaran publik tidak tersedia',
};
