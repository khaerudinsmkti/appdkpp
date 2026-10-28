import { Link } from '@inertiajs/react';
import {
    Globe,
    Layers,
    LayoutGrid,
    Map,
    MapPinned,
    Palette,
    ShieldCheck,
    Sprout,
    UserCog,
} from 'lucide-react';
import AppLogo from '@/components/app-logo';
import { NavFooter } from '@/components/nav-footer';
import { NavMain } from '@/components/nav-main';
import { NavUser } from '@/components/nav-user';
import {
    Sidebar,
    SidebarContent,
    SidebarFooter,
    SidebarHeader,
    SidebarMenu,
    SidebarMenuButton,
    SidebarMenuItem,
} from '@/components/ui/sidebar';
import { dashboard, home } from '@/routes';
import { edit as editAppearance } from '@/routes/appearance';
import { edit as editProfile } from '@/routes/profile';
import { edit as editSecurity } from '@/routes/security';
import { index as spatialMapsIndex } from '@/routes/spatial-maps';
import type { NavItem } from '@/types';

const mainNavItems: NavItem[] = [
    {
        title: 'Dashboard',
        href: dashboard(),
        icon: LayoutGrid,
    },
    {
        title: 'Kelola LP2B & LSD',
        href: spatialMapsIndex(),
        icon: Layers,
    },
    {
        title: 'Peta Kawasan LP2B',
        href: spatialMapsIndex({ query: { type: 'LP2B' } }),
        icon: Sprout,
    },
    {
        title: 'Peta Kawasan LSD',
        href: spatialMapsIndex({ query: { type: 'LSD' } }),
        icon: MapPinned,
    },
    {
        title: 'Profile',
        href: editProfile(),
        icon: UserCog,
    },
    {
        title: 'Security',
        href: editSecurity(),
        icon: ShieldCheck,
    },
    {
        title: 'Appearance',
        href: editAppearance(),
        icon: Palette,
    },
];

const footerNavItems: NavItem[] = [
    {
        title: 'Dashboard Peta Publik',
        href: home().url,
        icon: Globe,
    },
    {
        title: 'GeoJSON Kecamatan',
        href: '/peta/indramayu_kecamatan.json',
        icon: Map,
    },
];

export function AppSidebar() {
    return (
        <Sidebar collapsible="icon" variant="inset">
            <SidebarHeader className="border-b border-sidebar-border/60 pb-3">
                <SidebarMenu>
                    <SidebarMenuItem>
                        <SidebarMenuButton size="lg" asChild>
                            <Link href={dashboard()} prefetch>
                                <AppLogo />
                            </Link>
                        </SidebarMenuButton>
                    </SidebarMenuItem>
                </SidebarMenu>
            </SidebarHeader>

            <SidebarContent className="pt-2">
                <NavMain items={mainNavItems} />
            </SidebarContent>

            <SidebarFooter className="border-t border-sidebar-border/60 pt-2">
                <NavFooter items={footerNavItems} className="mt-auto" />
                <NavUser />
            </SidebarFooter>
        </Sidebar>
    );
}
