export default function AppLogo({
    inverted = false,
}: {
    inverted?: boolean;
}) {
    return (
        <div className="flex min-w-0 items-center gap-3">
            <div className="flex size-9 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-[#1E3EAD] shadow-sm ring-1 ring-white/20">
                <img
                    src="/images/logo-emblem.png?v=2"
                    alt="Logo SI Ketan AYU"
                    className="size-full object-cover"
                />
            </div>
            <div className="min-w-0">
                <span
                    className={
                        inverted
                            ? 'block truncate text-[15px] leading-tight font-bold tracking-tight text-white'
                            : 'block truncate text-[15px] leading-tight font-bold tracking-tight text-[#1E293B] dark:text-foreground'
                    }
                >
                    SI Ketan AYU
                </span>
                <span
                    className={
                        inverted
                            ? 'block truncate text-[10px] leading-tight text-blue-100/80'
                            : 'block truncate text-[10px] leading-tight text-slate-500 dark:text-muted-foreground'
                    }
                >
                    Sistem Informasi Ketahanan Pangan Indramayu
                </span>
            </div>
        </div>
    );
}
