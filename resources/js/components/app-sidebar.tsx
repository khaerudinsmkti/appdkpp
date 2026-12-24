import { type InertiaLinkProps, Link, usePage } from '@inertiajs/react';
import {
    Activity,
    BookOpen,
    ChevronDown,
    ChevronRight,
    ClipboardList,
    Cpu,
    ImageIcon,
    KeyRound,
    Layers,
    type LucideIcon,
    MessageSquareHeart,
    Palette,
    PanelLeftClose,
    PanelLeftOpen,
    PawPrint,
    PieChart,
    Pill,
    Search,
    Settings,
    ShieldCheck,
    Stethoscope,
    UserCog,
    Wheat,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Sidebar, useSidebar } from '@/components/ui/sidebar';
import {
    Tooltip,
    TooltipContent,
    TooltipTrigger,
} from '@/components/ui/tooltip';
import { useCurrentUrl } from '@/hooks/use-current-url';
import { cn } from '@/lib/utils';
import { dashboard } from '@/routes';
import { edit as editAppearance } from '@/routes/appearance';
import { edit as editProfile } from '@/routes/profile';
import { edit as editSecurity } from '@/routes/security';
import { index as spatialMapsIndex } from '@/routes/spatial-maps';

type SidebarSubItem = {
    title: string;
    href: NonNullable<InertiaLinkProps['href']>;
    icon: LucideIcon;
    permission?: string;
};

type SidebarMenuLink = {
    title: string;
    href?: NonNullable<InertiaLinkProps['href']>;
    icon: LucideIcon;
    chipClass: string;
    permission?: string;
    children?: SidebarSubItem[];
};

const navigationItems: SidebarMenuLink[] = [
    {
        title: 'Dashboard Analisis',
        href: dashboard(),
        icon: PieChart,
        chipClass: 'bg-sky-400/20 text-sky-300',
    },
    {
        title: 'Kelola LP2B & LSD',
        href: spatialMapsIndex(),
        icon: Layers,
        chipClass: 'bg-emerald-400/20 text-emerald-300',
        permission: 'spatial_maps.view',
    },
    {
        title: 'Sebaran Tanam & Puso',
        href: '/admin/tanam',
        icon: Wheat,
        chipClass: 'bg-lime-400/20 text-lime-300',
        permission: 'crop_monitoring.view',
    },
    {
        title: 'Kelola Keswan',
        icon: Stethoscope,
        chipClass: 'bg-amber-400/20 text-amber-300',
        children: [
            {
                title: 'Jenis Hewan',
                href: '/admin/keswan/jenis-hewan',
                icon: PawPrint,
                permission: 'keswan.view',
            },
            {
                title: 'Gejala & Ciri Kotoran',
                href: '/admin/keswan/gejala',
                icon: ClipboardList,
                permission: 'keswan.view',
            },
            {
                title: 'Data Penyakit',
                href: '/admin/keswan/penyakit',
                icon: Activity,
                permission: 'keswan.view',
            },
            {
                title: 'Master Obat',
                href: '/admin/keswan/obat',
                icon: Pill,
                permission: 'keswan.view',
            },
            {
                title: 'Artikel Edukasi',
                href: '/admin/keswan/artikel',
                icon: BookOpen,
                permission: 'keswan.view',
            },
            {
                title: 'Konsultasi Dokter',
                href: '/admin/keswan/konsultasi',
                icon: MessageSquareHeart,
                permission: 'keswan_consultation.view',
            },
        ],
    },
    {
        title: 'Matriks Hak Akses',
        href: '/admin/hak-akses',
        icon: KeyRound,
        chipClass: 'bg-rose-400/20 text-rose-300',
        permission: 'access_matrix.view',
    },
    {
        title: 'Pengaturan',
        icon: Settings,
        chipClass: 'bg-indigo-400/20 text-indigo-300',
        children: [
            {
                title: 'Profil Akun',
                href: editProfile(),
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
            {
                title: 'Logo & Favicon',
                href: '/settings/branding',
                icon: ImageIcon,
                permission: 'branding.manage',
            },
            {
                title: 'API LLM (Vision AI)',
                href: '/settings/llm-api',
                icon: Cpu,
                permission: 'llm_api.manage',
            },
        ],
    },
];

export function AppSidebar() {
    const { auth, branding } = usePage().props;
    const siteName = branding?.site_name || 'SI Ketan AYU';
    const siteTagline =
        branding?.site_tagline || 'Sistem Informasi Ketahanan Pangan Indramayu';
    const logoUrl = branding?.logo_url || '/images/logo-emblem.png?v=2';
    const { state, isMobile, toggleSidebar, setOpenMobile } = useSidebar();
    const { isCurrentOrParentUrl } = useCurrentUrl();
    const [searchQuery, setSearchQuery] = useState('');
    const searchInputRef = useRef<HTMLInputElement>(null);

    const permissions = auth?.permissions ?? [];
    const hasPermission = (perm?: string) =>
        !perm || permissions.includes(perm);

    const isCollapsed = !isMobile && state === 'collapsed';

    const hasActiveKeswan =
        isCurrentOrParentUrl('/admin/keswan/jenis-hewan') ||
        isCurrentOrParentUrl('/admin/keswan/gejala') ||
        isCurrentOrParentUrl('/admin/keswan/penyakit') ||
        isCurrentOrParentUrl('/admin/keswan/obat') ||
        isCurrentOrParentUrl('/admin/keswan/artikel') ||
        isCurrentOrParentUrl('/admin/keswan/konsultasi');

    const hasActiveSettings =
        isCurrentOrParentUrl(editProfile()) ||
        isCurrentOrParentUrl(editSecurity()) ||
        isCurrentOrParentUrl(editAppearance()) ||
        isCurrentOrParentUrl('/settings/branding') ||
        isCurrentOrParentUrl('/settings/llm-api');

    const [openGroups, setOpenGroups] = useState<Record<string, boolean>>({
        'Kelola Keswan': hasActiveKeswan,
        Pengaturan: hasActiveSettings,
    });

    useEffect(() => {
        if (hasActiveKeswan) {
            setOpenGroups((prev) => ({ ...prev, 'Kelola Keswan': true }));
        }
    }, [hasActiveKeswan]);

    useEffect(() => {
        if (hasActiveSettings) {
            setOpenGroups((prev) => ({ ...prev, Pengaturan: true }));
        }
    }, [hasActiveSettings]);

    useEffect(() => {
        const onKeyDown = (event: KeyboardEvent) => {
            if (
                (event.metaKey || event.ctrlKey) &&
                event.key.toLowerCase() === 'k'
            ) {
                event.preventDefault();
                if (isCollapsed) {
                    toggleSidebar();
                }
                setTimeout(() => {
                    searchInputRef.current?.focus();
                }, 60);
            }
        };

        window.addEventListener('keydown', onKeyDown);
        return () => window.removeEventListener('keydown', onKeyDown);
    }, [isCollapsed, toggleSidebar]);

    const filteredItems = useMemo(() => {
        const permittedItems = navigationItems
            .filter((item) => hasPermission(item.permission))
            .map((item) =>
                item.children
                    ? {
                          ...item,
                          children: item.children.filter((child) =>
                              hasPermission(child.permission),
                          ),
                      }
                    : item,
            )
            .filter((item) => !item.children || item.children.length > 0);
        const q = searchQuery.trim().toLowerCase();
        if (!q) return permittedItems;

        return permittedItems
            .map((item) => {
                if (item.children) {
                    const parentMatches = item.title.toLowerCase().includes(q);
                    const matchingChildren = item.children.filter((child) =>
                        child.title.toLowerCase().includes(q),
                    );
                    if (parentMatches) return item;
                    if (matchingChildren.length > 0) {
                        return { ...item, children: matchingChildren };
                    }
                    return null;
                }

                return item.title.toLowerCase().includes(q) ? item : null;
            })
            .filter((item): item is SidebarMenuLink => item !== null);
    }, [searchQuery, permissions]);

    const toggleGroup = (title: string) => {
        if (isCollapsed) {
            toggleSidebar();
            setOpenGroups((prev) => ({ ...prev, [title]: true }));
            return;
        }
        setOpenGroups((prev) => ({ ...prev, [title]: !prev[title] }));
    };

    return (
        <Sidebar collapsible="icon" variant="inset">
            <aside className="flex h-full flex-col text-white select-none">
                {/* Brand Header */}
                <div
                    className={cn(
                        'flex items-center border-b border-white/10 pt-2 pb-4',
                        isCollapsed ? 'justify-center px-1' : 'gap-3 px-2',
                    )}
                >
                    <Link
                        href={dashboard()}
                        prefetch
                        className="flex min-w-0 items-center gap-3"
                    >
                        <div className="flex size-9 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-[#1E3EAD] shadow-sm ring-1 ring-white/25">
                            <img
                                src={logoUrl}
                                alt={`Logo ${siteName}`}
                                className="size-full object-cover"
                            />
                        </div>
                        {!isCollapsed && (
                            <div className="min-w-0">
                                <span className="block truncate text-[15px] leading-tight font-bold tracking-tight text-white">
                                    {siteName}
                                </span>
                                <span className="mt-0.5 block truncate text-[10px] leading-tight text-blue-100/75">
                                    {siteTagline}
                                </span>
                            </div>
                        )}
                    </Link>
                </div>

                {/* Search + Collapse Button */}
                <div
                    className={cn(
                        'flex items-center py-4',
                        isCollapsed ? 'justify-center' : 'gap-2',
                    )}
                >
                    {!isCollapsed && (
                        <label className="flex flex-1 cursor-text items-center justify-between rounded-xl border border-white/15 bg-white/10 px-3 py-2 text-sm text-blue-100/80 transition focus-within:border-sky-300/60 focus-within:bg-white/15 hover:bg-white/15">
                            <div className="flex min-w-0 flex-1 items-center gap-2">
                                <Search
                                    className="size-4 shrink-0 text-blue-200/80"
                                    strokeWidth={1.75}
                                />
                                <input
                                    ref={searchInputRef}
                                    type="text"
                                    value={searchQuery}
                                    onChange={(e) =>
                                        setSearchQuery(e.target.value)
                                    }
                                    placeholder="Cari menu"
                                    className="w-full min-w-0 bg-transparent text-[13px] text-white placeholder:text-blue-100/75 focus:outline-none"
                                />
                            </div>
                            <kbd className="ml-1 shrink-0 text-[11px] font-semibold text-blue-100/80">
                                ⌘K
                            </kbd>
                        </label>
                    )}

                    <button
                        type="button"
                        onClick={toggleSidebar}
                        className="flex size-9 shrink-0 cursor-pointer items-center justify-center rounded-xl border border-white/15 bg-white/10 text-blue-100 transition hover:bg-white/15"
                        title={isCollapsed ? 'Buka Sidebar' : 'Tutup Sidebar'}
                    >
                        {isCollapsed ? (
                            <PanelLeftOpen
                                className="size-4"
                                strokeWidth={1.75}
                            />
                        ) : (
                            <PanelLeftClose
                                className="size-4"
                                strokeWidth={1.75}
                            />
                        )}
                    </button>
                </div>

                {/* Glass Menu Container */}
                <nav
                    aria-label="Navigasi Utama"
                    className={cn(
                        'flex-1 space-y-1.5 overflow-y-auto rounded-2xl border border-white/10 bg-white/[0.06]',
                        isCollapsed ? 'p-1.5' : 'p-2.5',
                    )}
                >
                    {filteredItems.map((item) => {
                        const Icon = item.icon;

                        // Collapsible Parent Menu with Submenus
                        if (item.children && item.children.length > 0) {
                            const hasActiveChild = item.children.some((child) =>
                                isCurrentOrParentUrl(child.href),
                            );
                            const isOpen =
                                Boolean(searchQuery.trim()) ||
                                Boolean(openGroups[item.title]);

                            const triggerButton = (
                                <button
                                    type="button"
                                    onClick={() => toggleGroup(item.title)}
                                    aria-expanded={isOpen}
                                    className={cn(
                                        'relative flex w-full cursor-pointer items-center rounded-xl text-sm transition',
                                        isCollapsed
                                            ? 'justify-center p-1.5'
                                            : 'justify-between px-2.5 py-2',
                                        hasActiveChild
                                            ? 'bg-white/12 text-white'
                                            : 'text-blue-50 hover:bg-white/10',
                                    )}
                                >
                                    <div
                                        className={cn(
                                            'flex min-w-0 items-center',
                                            isCollapsed
                                                ? 'justify-center'
                                                : 'gap-3',
                                        )}
                                    >
                                        <span
                                            className={cn(
                                                'flex size-8 shrink-0 items-center justify-center rounded-lg transition-colors',
                                                hasActiveChild
                                                    ? 'bg-white/15 text-sky-200'
                                                    : item.chipClass,
                                            )}
                                        >
                                            <Icon
                                                className="size-4"
                                                strokeWidth={1.75}
                                            />
                                        </span>
                                        {!isCollapsed && (
                                            <span
                                                className={cn(
                                                    'truncate leading-snug',
                                                    hasActiveChild
                                                        ? 'font-semibold'
                                                        : 'font-medium',
                                                )}
                                            >
                                                {item.title}
                                            </span>
                                        )}
                                    </div>

                                    {!isCollapsed &&
                                        (isOpen ? (
                                            <ChevronDown
                                                className="size-4 shrink-0 text-blue-200/75 transition-transform"
                                                strokeWidth={1.75}
                                            />
                                        ) : (
                                            <ChevronRight
                                                className="size-4 shrink-0 text-blue-200/60 transition-transform"
                                                strokeWidth={1.75}
                                            />
                                        ))}
                                </button>
                            );

                            return (
                                <div key={item.title} className="space-y-1">
                                    {isCollapsed ? (
                                        <Tooltip>
                                            <TooltipTrigger asChild>
                                                {triggerButton}
                                            </TooltipTrigger>
                                            <TooltipContent side="right">
                                                {item.title}
                                            </TooltipContent>
                                        </Tooltip>
                                    ) : (
                                        triggerButton
                                    )}

                                    {!isCollapsed && isOpen && (
                                        <div className="ml-4 space-y-1 border-l border-white/15 pl-3">
                                            {item.children.map((child) => {
                                                const childActive =
                                                    isCurrentOrParentUrl(
                                                        child.href,
                                                    );
                                                const ChildIcon = child.icon;

                                                return (
                                                    <Link
                                                        key={child.title}
                                                        href={child.href}
                                                        prefetch
                                                        onClick={() =>
                                                            isMobile &&
                                                            setOpenMobile(false)
                                                        }
                                                        className={cn(
                                                            'relative flex items-center gap-2.5 rounded-xl px-2.5 py-2 text-[13px] transition',
                                                            childActive
                                                                ? 'bg-[#2574C7] font-semibold text-white shadow-sm'
                                                                : 'font-medium text-blue-100/85 hover:bg-white/10 hover:text-white',
                                                        )}
                                                    >
                                                        {childActive && (
                                                            <span className="absolute top-1/2 -left-3 h-5 w-1 -translate-y-1/2 rounded-r-full bg-[#F59E0B]" />
                                                        )}
                                                        <ChildIcon
                                                            className={cn(
                                                                'size-3.5 shrink-0',
                                                                childActive
                                                                    ? 'text-sky-200'
                                                                    : 'text-blue-200/75',
                                                            )}
                                                            strokeWidth={1.75}
                                                        />
                                                        <span className="truncate">
                                                            {child.title}
                                                        </span>
                                                    </Link>
                                                );
                                            })}
                                        </div>
                                    )}
                                </div>
                            );
                        }

                        // Standard Single Menu Item
                        const active = item.href
                            ? isCurrentOrParentUrl(item.href)
                            : false;

                        const linkElement = (
                            <Link
                                key={item.title}
                                href={item.href ?? dashboard()}
                                prefetch
                                className={cn(
                                    'relative flex items-center rounded-xl text-sm transition',
                                    isCollapsed
                                        ? 'justify-center p-1.5'
                                        : 'justify-between px-2.5 py-2',
                                    active
                                        ? 'bg-[#2574C7] text-white shadow-sm'
                                        : 'text-blue-50 hover:bg-white/10',
                                )}
                                onClick={() =>
                                    isMobile && setOpenMobile(false)
                                }
                            >
                                {active && !isCollapsed && (
                                    <span className="absolute top-1/2 -left-2.5 h-6 w-1 -translate-y-1/2 rounded-r-full bg-[#F59E0B]" />
                                )}
                                <div
                                    className={cn(
                                        'flex min-w-0 items-center',
                                        isCollapsed
                                            ? 'justify-center'
                                            : 'gap-3',
                                    )}
                                >
                                    <span
                                        className={cn(
                                            'flex size-8 shrink-0 items-center justify-center rounded-lg transition-colors',
                                            active
                                                ? 'bg-white/15 text-sky-200'
                                                : item.chipClass,
                                        )}
                                    >
                                        <Icon
                                            className="size-4"
                                            strokeWidth={1.75}
                                        />
                                    </span>
                                    {!isCollapsed && (
                                        <span
                                            className={cn(
                                                'truncate leading-snug',
                                                active
                                                    ? 'font-semibold'
                                                    : 'font-medium',
                                            )}
                                        >
                                            {item.title}
                                        </span>
                                    )}
                                </div>
                            </Link>
                        );

                        if (isCollapsed) {
                            return (
                                <Tooltip key={item.title}>
                                    <TooltipTrigger asChild>
                                        {linkElement}
                                    </TooltipTrigger>
                                    <TooltipContent side="right">
                                        {item.title}
                                    </TooltipContent>
                                </Tooltip>
                            );
                        }

                        return linkElement;
                    })}

                    {filteredItems.length === 0 && !isCollapsed && (
                        <div className="px-3 py-6 text-center text-xs text-blue-200/70">
                            Menu tidak ditemukan
                        </div>
                    )}
                </nav>
            </aside>
        </Sidebar>
    );
}
