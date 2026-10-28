import { Sparkles } from 'lucide-react';
import { Breadcrumbs } from '@/components/breadcrumbs';
import { Badge } from '@/components/ui/badge';
import { SidebarTrigger } from '@/components/ui/sidebar';
import type { BreadcrumbItem as BreadcrumbItemType } from '@/types';

export function AppSidebarHeader({
    breadcrumbs = [],
}: {
    breadcrumbs?: BreadcrumbItemType[];
}) {
    return (
        <header className="z-sticky sticky top-0 z-[200] flex h-16 shrink-0 items-center justify-between gap-2 rounded-t-[8px] border-b border-border bg-card px-6 shadow-2xs transition-[width,height] duration-200 ease-out group-has-data-[collapsible=icon]/sidebar-wrapper:h-12 md:px-6">
            <div className="flex items-center gap-3">
                <SidebarTrigger className="-ml-1 text-muted-foreground hover:text-primary" />
                <Breadcrumbs breadcrumbs={breadcrumbs} />
            </div>

            <div className="hidden items-center gap-2 sm:flex">
                <Badge variant="default" className="font-mono text-[11px]">
                    <span className="size-1.5 rounded-full bg-success" />
                    <Sparkles className="size-3 text-primary" />
                    <span>AI Engine Ready</span>
                </Badge>
            </div>
        </header>
    );
}
