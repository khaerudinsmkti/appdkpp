import { Link } from '@inertiajs/react';
import { Home } from 'lucide-react';
import { Fragment } from 'react';
import { dashboard } from '@/routes';
import type { BreadcrumbItem as BreadcrumbItemType } from '@/types';

export function Breadcrumbs({
    breadcrumbs,
}: {
    breadcrumbs: BreadcrumbItemType[];
}) {
    if (breadcrumbs.length === 0) {
        return null;
    }

    return (
        <nav
            aria-label="Breadcrumb"
            className="flex min-w-0 items-center gap-2 text-sm"
        >
            <Link
                href={dashboard()}
                className="shrink-0 text-slate-500 transition hover:text-primary"
            >
                <Home className="size-4" strokeWidth={1.75} />
            </Link>
            {breadcrumbs.map((item, index) => {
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
            })}
        </nav>
    );
}
