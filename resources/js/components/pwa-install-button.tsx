import { Download } from 'lucide-react';
import { useEffect, useState } from 'react';

interface BeforeInstallPromptEvent extends Event {
    readonly platforms: string[];
    readonly userChoice: Promise<{
        outcome: 'accepted' | 'dismissed';
        platform: string;
    }>;
    prompt(): Promise<void>;
}

export function PwaInstallButton({ className }: { className?: string }) {
    const [deferredPrompt, setDeferredPrompt] =
        useState<BeforeInstallPromptEvent | null>(null);
    const [installed, setInstalled] = useState(false);

    useEffect(() => {
        const handleBeforeInstall = (event: Event) => {
            event.preventDefault();
            setDeferredPrompt(event as BeforeInstallPromptEvent);
        };

        const handleAppInstalled = () => {
            setInstalled(true);
            setDeferredPrompt(null);
        };

        window.addEventListener('beforeinstallprompt', handleBeforeInstall);
        window.addEventListener('appinstalled', handleAppInstalled);

        return () => {
            window.removeEventListener(
                'beforeinstallprompt',
                handleBeforeInstall,
            );
            window.removeEventListener('appinstalled', handleAppInstalled);
        };
    }, []);

    const handleInstall = async () => {
        if (!deferredPrompt) return;
        await deferredPrompt.prompt();
        const choice = await deferredPrompt.userChoice;
        if (choice.outcome === 'accepted') {
            setInstalled(true);
        }
        setDeferredPrompt(null);
    };

    if (installed || !deferredPrompt) {
        return null;
    }

    return (
        <button
            type="button"
            onClick={handleInstall}
            className={
                className ??
                'inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-xl bg-[#F59E0B] px-3 text-xs font-bold text-slate-900 shadow-xs transition hover:bg-amber-400'
            }
            title="Install Aplikasi SI KETAN AYU ke perangkat Anda"
        >
            <Download className="size-3.5" strokeWidth={2} />
            <span>Install App</span>
        </button>
    );
}
