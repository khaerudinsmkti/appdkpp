import { usePage } from '@inertiajs/react';
import { Layers } from 'lucide-react';

export default function AppLogo({
    inverted = false,
}: {
    inverted?: boolean;
}) {
    const { name } = usePage().props;

    return (
        <div className="flex items-center gap-3">
            <div className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br from-sky-400 to-blue-600 text-white shadow-sm">
                <Layers className="size-4" strokeWidth={1.75} />
            </div>
            <span
                className={
                    inverted
                        ? 'truncate text-[15px] leading-tight font-bold tracking-tight text-white'
                        : 'truncate text-[15px] leading-tight font-bold tracking-tight text-[#1E293B] dark:text-foreground'
                }
            >
                {name || 'DKPP Indramayu'}
            </span>
        </div>
    );
}
