import * as React from 'react';
import { SidebarInset } from '@/components/ui/sidebar';
import { cn } from '@/lib/utils';
import type { AppVariant } from '@/types';

type Props = React.ComponentProps<'main'> & {
    variant?: AppVariant;
};

export function AppContent({
    variant = 'sidebar',
    children,
    className,
    ...props
}: Props) {
    if (variant === 'sidebar') {
        return (
            <SidebarInset
                className={cn(
                    'animate-page-fade flex min-w-0 flex-1 flex-col overflow-hidden rounded-2xl bg-white shadow-2xl sm:rounded-3xl dark:bg-background',
                    className,
                )}
                {...props}
            >
                {children}
            </SidebarInset>
        );
    }

    return (
        <main
            className={cn(
                'animate-page-fade mx-auto flex h-full w-full max-w-[1280px] flex-1 flex-col gap-5 px-5 py-6 lg:px-6',
                className,
            )}
            {...props}
        >
            {children}
        </main>
    );
}
