import { Link, usePage } from '@inertiajs/react';
import AppLogoIcon from '@/components/app-logo-icon';
import { Badge } from '@/components/ui/badge';
import { home } from '@/routes';
import type { AuthLayoutProps } from '@/types';

export default function AuthSimpleLayout({
    children,
    title,
    description,
}: AuthLayoutProps) {
    const { name } = usePage().props;

    return (
        <div className="relative flex min-h-[100dvh] flex-col items-center justify-center overflow-hidden bg-secondary/60 p-6 md:p-10">
            {/* Subtle Material AI ambient background glow */}
            <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 overflow-hidden"
            >
                <div className="absolute -top-32 -left-32 h-96 w-96 rounded-full bg-primary/8 blur-3xl" />
                <div className="absolute -right-32 -bottom-32 h-96 w-96 rounded-full bg-info/8 blur-3xl" />
            </div>

            <div className="animate-material-in relative z-10 w-full max-w-md">
                <div className="shadow-material overflow-hidden rounded-[8px] border border-border bg-card">
                    {/* Material AI 4-color signature bar */}
                    <div className="grid h-1.5 w-full grid-cols-4">
                        <div className="bg-primary" />
                        <div className="bg-destructive" />
                        <div className="bg-warning" />
                        <div className="bg-success" />
                    </div>

                    <div className="flex flex-col gap-7 p-8 sm:p-10">
                        <div className="flex flex-col items-center gap-4">
                            <Link
                                href={home()}
                                className="group flex flex-col items-center gap-2.5 font-medium focus-visible:rounded-[8px] focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
                            >
                                <div className="flex size-11 items-center justify-center rounded-[8px] bg-primary text-primary-foreground shadow-[0_4px_12px_rgba(66,133,244,0.28)] transition-transform duration-200 ease-out group-hover:-translate-y-0.5">
                                    <AppLogoIcon className="size-6 fill-current text-white" />
                                </div>
                                <div className="flex items-center gap-2">
                                    <span className="text-sm font-bold tracking-tight text-foreground">
                                        {name}
                                    </span>
                                    <Badge
                                        variant="default"
                                        className="font-mono text-[10px] uppercase"
                                    >
                                        Material AI
                                    </Badge>
                                </div>
                            </Link>

                            <div className="space-y-1.5 text-center">
                                <h1 className="text-2xl font-bold tracking-tight text-foreground">
                                    {title}
                                </h1>
                                {description && (
                                    <p className="text-center text-sm leading-relaxed text-muted-foreground">
                                        {description}
                                    </p>
                                )}
                            </div>
                        </div>

                        {children}
                    </div>
                </div>
            </div>
        </div>
    );
}
