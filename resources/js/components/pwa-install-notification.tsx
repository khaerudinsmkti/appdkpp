import { usePage } from '@inertiajs/react';
import { Download, Smartphone, X } from 'lucide-react';
import { useEffect, useState } from 'react';

interface BeforeInstallPromptEvent extends Event {
    readonly platforms: string[];
    readonly userChoice: Promise<{
        outcome: 'accepted' | 'dismissed';
        platform: string;
    }>;
    prompt(): Promise<void>;
}

const DISMISS_SESSION_KEY = 'dkpp_pwa_install_dismissed';

function isStandaloneMode(): boolean {
    if (typeof window === 'undefined') {
        return false;
    }

    const nav = window.navigator as Navigator & { standalone?: boolean };

    return (
        window.matchMedia('(display-mode: standalone)').matches ||
        nav.standalone === true
    );
}

export function PwaInstallNotification() {
    const { branding } = usePage().props;
    const siteName = branding?.site_name || 'SI Ketan AYU';
    const logoUrl = branding?.logo_url || '/images/logo-emblem.png?v=2';

    const [deferredPrompt, setDeferredPrompt] =
        useState<BeforeInstallPromptEvent | null>(null);
    const [installed, setInstalled] = useState<boolean>(() => isStandaloneMode());
    const [dismissed, setDismissed] = useState<boolean>(() => {
        if (typeof window === 'undefined') {
            return false;
        }
        return window.sessionStorage.getItem(DISMISS_SESSION_KEY) === '1';
    });

    useEffect(() => {
        if (installed) {
            return;
        }

        const displayModeMedia = window.matchMedia('(display-mode: standalone)');

        const handleDisplayModeChange = (event: MediaQueryListEvent) => {
            if (event.matches) {
                setInstalled(true);
                setDeferredPrompt(null);
            }
        };

        const handleBeforeInstall = (event: Event) => {
            if (isStandaloneMode()) {
                setInstalled(true);
                return;
            }
            event.preventDefault();
            setDeferredPrompt(event as BeforeInstallPromptEvent);
        };

        const handleAppInstalled = () => {
            setInstalled(true);
            setDeferredPrompt(null);
        };

        displayModeMedia.addEventListener('change', handleDisplayModeChange);
        window.addEventListener('beforeinstallprompt', handleBeforeInstall);
        window.addEventListener('appinstalled', handleAppInstalled);

        return () => {
            displayModeMedia.removeEventListener(
                'change',
                handleDisplayModeChange,
            );
            window.removeEventListener(
                'beforeinstallprompt',
                handleBeforeInstall,
            );
            window.removeEventListener('appinstalled', handleAppInstalled);
        };
    }, [installed]);

    const handleInstall = async () => {
        if (!deferredPrompt) return;

        await deferredPrompt.prompt();
        const choice = await deferredPrompt.userChoice;
        if (choice.outcome === 'accepted') {
            setInstalled(true);
        }
        setDeferredPrompt(null);
    };

    const handleDismiss = () => {
        setDismissed(true);
        window.sessionStorage.setItem(DISMISS_SESSION_KEY, '1');
    };

    if (installed || dismissed || !deferredPrompt) {
        return null;
    }

    return (
        <aside
            role="dialog"
            aria-label={`Notifikasi install aplikasi ${siteName}`}
            className="fixed right-4 bottom-4 z-[450] w-[calc(100vw-2rem)] max-w-sm rounded-2xl border border-slate-200/90 bg-white/95 p-4 text-slate-900 shadow-2xl backdrop-blur-md transition-all duration-200 sm:right-6 sm:bottom-6 dark:border-slate-700/80 dark:bg-slate-900/95 dark:text-slate-100"
        >
            <div className="flex items-start gap-3">
                <div className="flex size-10 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-[#0A4785] shadow-xs ring-1 ring-slate-900/10">
                    <img
                        src={logoUrl}
                        alt={`Logo ${siteName}`}
                        className="size-full object-cover"
                    />
                </div>

                <div className="min-w-0 flex-1">
                    <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-1.5">
                            <Smartphone className="size-3.5 shrink-0 text-[#0A4785] dark:text-sky-400" />
                            <h3 className="truncate text-xs font-bold tracking-tight text-slate-900 dark:text-white">
                                Install {siteName}
                            </h3>
                        </div>
                        <button
                            type="button"
                            onClick={handleDismiss}
                            aria-label="Tutup notifikasi install"
                            className="-mt-1 -mr-1 flex size-6 shrink-0 cursor-pointer items-center justify-center rounded-lg text-slate-400 transition hover:bg-slate-100 hover:text-slate-600 dark:hover:bg-slate-800 dark:hover:text-slate-200"
                        >
                            <X className="size-3.5" />
                        </button>
                    </div>

                    <p className="mt-1 text-[11px] leading-relaxed text-slate-600 dark:text-slate-300">
                        Pasang aplikasi di perangkat Anda untuk akses lebih
                        cepat dan pengalaman layaknya aplikasi native.
                    </p>

                    <div className="mt-3 flex items-center gap-2">
                        <button
                            type="button"
                            onClick={handleInstall}
                            className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-xl bg-[#F59E0B] px-3 text-xs font-bold text-slate-900 shadow-xs transition hover:bg-amber-400"
                        >
                            <Download className="size-3.5" strokeWidth={2} />
                            <span>Install App</span>
                        </button>
                        <button
                            type="button"
                            onClick={handleDismiss}
                            className="inline-flex h-8 cursor-pointer items-center rounded-xl px-2.5 text-xs font-medium text-slate-500 transition hover:bg-slate-100 hover:text-slate-700 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-200"
                        >
                            Nanti
                        </button>
                    </div>
                </div>
            </div>
        </aside>
    );
}
