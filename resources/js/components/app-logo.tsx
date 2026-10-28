import { usePage } from '@inertiajs/react';

import AppLogoIcon from '@/components/app-logo-icon';

export default function AppLogo() {
    const { name } = usePage().props;

    return (
        <>
            <div className="flex aspect-square size-8.5 items-center justify-center rounded-[8px] bg-primary text-primary-foreground shadow-[0_2px_8px_rgba(66,133,244,0.28)]">
                <AppLogoIcon className="size-5 fill-current text-white" />
            </div>
            <div className="ml-1.5 grid flex-1 text-left text-sm">
                <span className="truncate leading-tight font-bold tracking-tight text-foreground">
                    {name}
                </span>
                <span className="truncate font-mono text-[10px] font-medium tracking-wider text-primary uppercase">
                    Material AI
                </span>
            </div>
        </>
    );
}
