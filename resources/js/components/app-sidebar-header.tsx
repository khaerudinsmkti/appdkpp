import { Link, usePage } from '@inertiajs/react';
import { Bell, ChevronDown, Home, Menu } from 'lucide-react';
import { Fragment, useEffect, useState } from 'react';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { useSidebar } from '@/components/ui/sidebar';
import { UserMenuContent } from '@/components/user-menu-content';
import { useInitials } from '@/hooks/use-initials';
import { dashboard } from '@/routes';
import type { BreadcrumbItem as BreadcrumbItemType } from '@/types';

function useWibClock() {
    const [now, setNow] = useState(() => new Date());

    useEffect(() => {
        const timer = window.setInterval(() => setNow(new Date()), 30000);
        return () => window.clearInterval(timer);
    }, []);

    const dateLabel = new Intl.DateTimeFormat('id-ID', {
        weekday: 'short',
        day: 'numeric',
        month: 'short',
        timeZone: 'Asia/Jakarta',
    }).format(now);

    const timeLabel = new Intl.DateTimeFormat('id-ID', {
        hour: '2-digit',
        minute: '2-digit',
        hour12: false,
        timeZone: 'Asia/Jakarta',
    })
        .format(now)
        .replace(':', '.');

    return { dateLabel, timeLabel, year: now.getFullYear() };
}

export function AppSidebarHeader({
    breadcrumbs = [],
}: {
    breadcrumbs?: BreadcrumbItemType[];
}) {
    const { auth } = usePage().props;
    const { toggleSidebar, isMobile } = useSidebar();
    const getInitials = useInitials();
    const { dateLabel, timeLabel, year } = useWibClock();

    const userName = auth.user?.name ?? 'Pengguna';
    const userInitial = getInitials(userName).slice(0, 1) || 'U';

    return (
        <header className="sticky top-0 z-[200] flex h-16 shrink-0 items-center justify-between gap-4 border-b border-slate-200 bg-white px-5 lg:px-7 dark:border-border dark:bg-background">
            {/* Left: Mobile Trigger + Breadcrumb */}
            <div className="flex min-w-0 items-center gap-2 text-sm">
                {isMobile && (
                    <button
                        type="button"
                        onClick={toggleSidebar}
                        className="mr-1 flex size-8 shrink-0 cursor-pointer items-center justify-center rounded-lg border border-slate-200 text-slate-600 transition hover:bg-slate-50 dark:border-border dark:text-muted-foreground"
                        aria-label="Buka menu navigasi"
                    >
                        <Menu className="size-4" strokeWidth={1.75} />
                    </button>
                )}

                <Link
                    href={dashboard()}
                    className="shrink-0 text-slate-500 transition hover:text-primary dark:text-muted-foreground"
                    title="Dashboard"
                >
                    <Home className="size-4" strokeWidth={1.75} />
                </Link>

                {breadcrumbs.length > 0 ? (
                    breadcrumbs.map((item, index) => {
                        const isLast = index === breadcrumbs.length - 1;
                        return (
                            <Fragment key={`${item.title}-${index}`}>
                                <span className="text-slate-300 dark:text-slate-600">
                                    /
                                </span>
                                {isLast ? (
                                    <span className="truncate font-bold text-[#1E293B] dark:text-foreground">
                                        {item.title}
                                    </span>
                                ) : (
                                    <Link
                                        href={item.href}
                                        className="truncate text-slate-500 transition hover:text-primary dark:text-muted-foreground"
                                    >
                                        {item.title}
                                    </Link>
                                )}
                            </Fragment>
                        );
                    })
                ) : (
                    <>
                        <span className="text-slate-300 dark:text-slate-600">/</span>
                        <span className="truncate font-bold text-[#1E293B] dark:text-foreground">
                            Dashboard Analisis
                        </span>
                    </>
                )}
            </div>

            {/* Right Controls */}
            <div className="flex shrink-0 items-center gap-2.5">
                {/* Tanggal & Jam WIB */}
                <div className="hidden items-center gap-2 rounded-lg border border-slate-200/80 bg-slate-50 px-3 py-1.5 text-xs xl:flex dark:border-border dark:bg-secondary">
                    <span className="text-slate-500 dark:text-muted-foreground">
                        {dateLabel}
                    </span>
                    <span className="text-slate-300 dark:text-slate-600">|</span>
                    <span className="font-bold text-[#1E293B] dark:text-foreground">
                        {timeLabel}
                    </span>
                    <span className="text-slate-500 dark:text-muted-foreground">
                        WIB
                    </span>
                </div>

                {/* Lambang Daerah */}
                <div
                    className="flex size-8 items-center justify-center rounded-full border border-emerald-200 bg-emerald-100 text-[10px] font-bold text-emerald-700 dark:border-emerald-500/30 dark:bg-emerald-500/15 dark:text-emerald-300"
                    title="Kab. Indramayu"
                >
                    IMY
                </div>

                {/* Split SKPD + Tahun */}
                <div className="hidden items-center divide-x divide-slate-200 overflow-hidden rounded-xl border border-slate-200 bg-white sm:flex dark:divide-border dark:border-border dark:bg-card">
                    <div className="flex items-center gap-2.5 px-3 py-1.5 text-left">
                        <div className="max-w-[165px]">
                            <p className="text-xs leading-tight font-bold text-[#1E293B] dark:text-foreground">
                                {auth.role?.name ?? 'Admin SKPD'}
                            </p>
                            <p className="truncate text-[10px] font-medium text-slate-500 uppercase dark:text-muted-foreground">
                                DINAS KETAHANAN PANGAN...
                            </p>
                        </div>
                        <ChevronDown
                            className="size-3.5 shrink-0 text-slate-400"
                            strokeWidth={1.75}
                        />
                    </div>
                    <div className="flex items-center gap-2 bg-[#EAF4FF]/60 px-3 py-1.5 text-left dark:bg-primary/15">
                        <div>
                            <p className="text-[10px] leading-tight font-semibold text-primary uppercase">
                                TAHUN
                            </p>
                            <p className="text-xs leading-tight font-bold text-primary">
                                {year}
                            </p>
                        </div>
                        <ChevronDown
                            className="size-3.5 shrink-0 text-primary/70"
                            strokeWidth={1.75}
                        />
                    </div>
                </div>

                {/* Notification Bell */}
                <button
                    type="button"
                    className="flex size-9 cursor-pointer items-center justify-center rounded-full border border-slate-200 text-slate-600 transition hover:bg-slate-50 dark:border-border dark:text-muted-foreground dark:hover:bg-secondary"
                    title="Notifikasi"
                >
                    <Bell className="size-4" strokeWidth={1.75} />
                </button>

                {/* User Pill Dropdown */}
                {auth.user && (
                    <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                            <button
                                type="button"
                                className="flex cursor-pointer items-center gap-2 rounded-full border border-slate-200 py-1 pr-3 pl-1 transition hover:bg-slate-50 dark:border-border dark:hover:bg-secondary"
                                data-test="sidebar-menu-button"
                            >
                                <span className="flex size-7 items-center justify-center rounded-full bg-[#EAF4FF] text-xs font-bold text-primary dark:bg-primary/20">
                                    {userInitial}
                                </span>
                                <span className="hidden max-w-[160px] truncate text-xs font-bold tracking-tight text-[#1E293B] uppercase md:inline dark:text-foreground">
                                    {userName}
                                </span>
                            </button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent className="w-56 rounded-xl" align="end">
                            <UserMenuContent user={auth.user} />
                        </DropdownMenuContent>
                    </DropdownMenu>
                )}
            </div>
        </header>
    );
}
