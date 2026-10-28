import { Link } from '@inertiajs/react';
import { Palette, ShieldCheck, UserCog } from 'lucide-react';
import type { PropsWithChildren } from 'react';
import Heading from '@/components/heading';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { useCurrentUrl } from '@/hooks/use-current-url';
import { cn, toUrl } from '@/lib/utils';
import { edit as editAppearance } from '@/routes/appearance';
import { edit } from '@/routes/profile';
import { edit as editSecurity } from '@/routes/security';
import type { NavItem } from '@/types';

const settingsNavItems: NavItem[] = [
    {
        title: 'Profile',
        href: edit(),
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

export default function SettingsLayout({ children }: PropsWithChildren) {
    const { isCurrentOrParentUrl } = useCurrentUrl();

    return (
        <div className="animate-material-in mx-auto w-full max-w-[1280px] space-y-6 px-6 py-8">
            <Heading
                title="Settings"
                description="Manage your account profile, authentication security, and Material AI theme preferences."
            />

            <nav
                className="inline-flex flex-wrap items-center gap-1.5 rounded-[8px] border border-border bg-secondary p-1.5"
                aria-label="Settings"
            >
                {settingsNavItems.map((item, index) => {
                    const active = isCurrentOrParentUrl(item.href);

                    return (
                        <Button
                            key={`${toUrl(item.href)}-${index}`}
                            size="sm"
                            variant="ghost"
                            asChild
                            className={cn(
                                'h-9 gap-2 rounded-[6px] px-3.5 text-xs font-medium text-muted-foreground hover:bg-card hover:text-foreground',
                                active &&
                                    'bg-card text-primary shadow-xs hover:bg-card hover:text-primary',
                            )}
                        >
                            <Link href={item.href}>
                                {item.icon && <item.icon className="size-4" />}
                                {item.title}
                            </Link>
                        </Button>
                    );
                })}
            </nav>

            <div className="max-w-2xl">
                <Card className="p-0">
                    <CardContent className="space-y-10 p-6 sm:p-8">
                        {children}
                    </CardContent>
                </Card>
            </div>
        </div>
    );
}
