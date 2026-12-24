import { usePage } from '@inertiajs/react';
import { useRef } from 'react';
import { AppContent } from '@/components/app-content';
import { AppShell } from '@/components/app-shell';
import { AppSidebar } from '@/components/app-sidebar';
import { AppSidebarHeader } from '@/components/app-sidebar-header';
import { BackToTop } from '@/components/back-to-top';
import {
    PageTransitionShimmer,
    usePageTransitionLoading,
} from '@/components/page-transition-shimmer';
import type { AppLayoutProps } from '@/types';

export default function AppSidebarLayout({
    children,
    breadcrumbs = [],
}: AppLayoutProps) {
    const { url } = usePage();
    const contentRef = useRef<HTMLDivElement>(null);
    const isTransitioning = usePageTransitionLoading(140);

    return (
        <AppShell variant="sidebar">
            <AppSidebar />
            <AppContent variant="sidebar" className="min-w-0">
                <AppSidebarHeader breadcrumbs={breadcrumbs} />
                <div
                    ref={contentRef}
                    className="flex-1 space-y-5 overflow-y-auto bg-canvas p-5 lg:p-6"
                >
                    {isTransitioning ? (
                        <PageTransitionShimmer variant="admin" />
                    ) : (
                        <div
                            key={url.split('?')[0]}
                            className="animate-page-enter space-y-5"
                        >
                            {children}
                        </div>
                    )}
                </div>
                <BackToTop
                    scrollContainerRef={contentRef}
                    className="right-7 bottom-7"
                />
            </AppContent>
        </AppShell>
    );
}
