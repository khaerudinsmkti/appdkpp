import { Link, usePage } from '@inertiajs/react';
import AppLogoIcon from '@/components/app-logo-icon';
import { home } from '@/routes';
import type { AuthLayoutProps } from '@/types';

export default function AuthSplitLayout({
    children,
    title,
    description,
}: AuthLayoutProps) {
    const { name } = usePage().props;

    return (
        <div className="relative grid min-h-[100dvh] flex-col items-center justify-center px-6 sm:px-0 lg:max-w-none lg:grid-cols-2 lg:px-0">
            <div className="relative hidden h-full flex-col bg-[#202124] p-10 text-white lg:flex dark:border-r dark:border-border">
                <div className="absolute inset-0 bg-gradient-to-br from-[#202124] via-[#282A2D] to-[#3C4043]" />
                <Link
                    href={home()}
                    className="relative z-20 flex items-center gap-2.5 text-lg font-bold tracking-tight"
                >
                    <div className="flex size-9 items-center justify-center rounded-[8px] bg-primary text-primary-foreground">
                        <AppLogoIcon className="size-5 fill-current text-white" />
                    </div>
                    {name}
                </Link>
            </div>
            <div className="w-full lg:p-8">
                <div className="animate-material-in mx-auto flex w-full flex-col justify-center space-y-6 sm:w-[380px]">
                    <Link
                        href={home()}
                        className="relative z-20 flex items-center justify-center lg:hidden"
                    >
                        <div className="flex size-10 items-center justify-center rounded-[8px] bg-primary text-primary-foreground">
                            <AppLogoIcon className="size-6 fill-current text-white" />
                        </div>
                    </Link>
                    <div className="flex flex-col items-start gap-2 text-left sm:items-center sm:text-center">
                        <h1 className="text-2xl font-bold tracking-tight text-foreground">
                            {title}
                        </h1>
                        <p className="text-sm text-balance text-muted-foreground">
                            {description}
                        </p>
                    </div>
                    {children}
                </div>
            </div>
        </div>
    );
}
