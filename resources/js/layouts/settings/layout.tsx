import { Link } from '@inertiajs/react';
import { Palette, ShieldCheck, UserCog } from 'lucide-react';
import type { PropsWithChildren } from 'react';
import { PageBanner } from '@/components/page-banner';
import { useCurrentUrl } from '@/hooks/use-current-url';
import { cn, toUrl } from '@/lib/utils';
import { edit as editAppearance } from '@/routes/appearance';
import { edit } from '@/routes/profile';
import { edit as editSecurity } from '@/routes/security';
import type { NavItem } from '@/types';

const settingsNavItems: NavItem[] = [
    {
        title: 'Profil Akun',
        href: edit(),
        icon: UserCog,
    },
    {
        title: 'Keamanan & 2FA',
        href: editSecurity(),
        icon: ShieldCheck,
    },
    {
        title: 'Tampilan Tema',
        href: editAppearance(),
        icon: Palette,
    },
];

export default function SettingsLayout({ children }: PropsWithChildren) {
    const { isCurrentOrParentUrl } = useCurrentUrl();

    return (
        <div className="space-y-5">
            <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-border dark:bg-card">
                <PageBanner
                    title="Pengaturan Akun"
                    badge="Profil, Keamanan & Tampilan"
                />

                <div className="border-b border-slate-200 bg-slate-50/70 px-5 py-3 dark:border-border dark:bg-secondary/40">
                    <nav
                        className="flex flex-wrap items-center gap-2"
                        aria-label="Pengaturan"
                    >
                        {settingsNavItems.map((item, index) => {
                            const active = isCurrentOrParentUrl(item.href);

                            return (
                                <Link
                                    key={`${toUrl(item.href)}-${index}`}
                                    href={item.href}
                                    className={cn(
                                        'inline-flex items-center gap-2 rounded-full border px-4 py-1.5 text-xs font-semibold transition',
                                        active
                                            ? 'border-blue-200 bg-[#EAF4FF] text-primary shadow-xs dark:border-primary/40 dark:bg-primary/20'
                                            : 'border-transparent bg-transparent text-slate-600 hover:bg-white hover:text-[#1E293B] dark:text-muted-foreground dark:hover:bg-card',
                                    )}
                                >
                                    {item.icon && (
                                        <item.icon
                                            className="size-3.5"
                                            strokeWidth={1.75}
                                        />
                                    )}
                                    {item.title}
                                </Link>
                            );
                        })}
                    </nav>
                </div>

                <div className="max-w-2xl space-y-10 p-6 sm:p-7">{children}</div>
            </section>
        </div>
    );
}
