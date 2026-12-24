import { usePage } from '@inertiajs/react';
import {
    Briefcase,
    Building2,
    GraduationCap,
    type LucideIcon,
    MoreHorizontal,
    Send,
    ShieldCheck,
    Sprout,
    Users,
} from 'lucide-react';
import { type FormEvent, useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Spinner } from '@/components/ui/spinner';

const STORAGE_KEY = 'dkpp_visitor_survey_until';
const VALIDITY_24_HOURS_MS = 24 * 60 * 60 * 1000;

type VisitorOption = {
    key: string;
    label: string;
    subtitle: string;
    icon: LucideIcon;
    chipClass: string;
};

const VISITOR_OPTIONS: VisitorOption[] = [
    {
        key: 'masyarakat_umum',
        label: 'Masyarakat Umum',
        subtitle: 'Warga / pengguna umum',
        icon: Users,
        chipClass: 'bg-[#EAF4FF] text-primary',
    },
    {
        key: 'petani_peternak',
        label: 'Petani / Peternak',
        subtitle: 'Kelompok tani & pemilik ternak',
        icon: Sprout,
        chipClass: 'bg-emerald-50 text-emerald-700',
    },
    {
        key: 'mahasiswa',
        label: 'Mahasiswa / Peneliti',
        subtitle: 'Pelajar, mahasiswa & akademisi',
        icon: GraduationCap,
        chipClass: 'bg-cyan-50 text-[#0E8A9E]',
    },
    {
        key: 'asn_tni_polri',
        label: 'Pegawai ASN / TNI / POLRI',
        subtitle: 'Aparatur pemerintah & aparat',
        icon: ShieldCheck,
        chipClass: 'bg-indigo-50 text-indigo-700',
    },
    {
        key: 'bumn_bumd',
        label: 'Pegawai BUMN / BUMD',
        subtitle: 'Badan usaha milik negara/daerah',
        icon: Building2,
        chipClass: 'bg-amber-50 text-[#A16207]',
    },
    {
        key: 'swasta_usaha',
        label: 'Swasta / Pelaku Usaha',
        subtitle: 'Konsultan, notaris & swasta',
        icon: Briefcase,
        chipClass: 'bg-slate-100 text-slate-700',
    },
    {
        key: 'lainnya',
        label: 'Lainnya',
        subtitle: 'Profesi atau instansi lain',
        icon: MoreHorizontal,
        chipClass: 'bg-rose-50 text-rose-600',
    },
];

export function VisitorSurveyPopup() {
    const { branding } = usePage().props;
    const siteName = branding?.site_name || 'SI Ketan AYU';
    const siteTagline =
        branding?.site_tagline || 'Sistem Informasi Ketahanan Pangan Indramayu';
    const logoUrl = branding?.logo_url || '/images/logo-emblem.png?v=2';

    const [open, setOpen] = useState(false);
    const [selectedKey, setSelectedKey] = useState<string | null>(null);
    const [customText, setCustomText] = useState('');
    const [submitting, setSubmitting] = useState(false);

    useEffect(() => {
        try {
            const storedUntil = window.localStorage.getItem(STORAGE_KEY);
            if (!storedUntil || Date.now() > Number(storedUntil)) {
                setOpen(true);
            }
        } catch {
            setOpen(true);
        }
    }, []);

    const getCsrfToken = () =>
        document
            .querySelector('meta[name="csrf-token"]')
            ?.getAttribute('content') ?? '';

    const markDismissed = (durationMs: number) => {
        try {
            window.localStorage.setItem(
                STORAGE_KEY,
                String(Date.now() + durationMs),
            );
        } catch {
            // Ignore storage errors
        }
    };

    const submitCategory = async (categoryKey: string, customValue?: string) => {
        setSubmitting(true);
        try {
            await fetch('/visitor-survey', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'X-CSRF-TOKEN': getCsrfToken(),
                    Accept: 'application/json',
                },
                body: JSON.stringify({
                    visitor_category: categoryKey,
                    custom_category: customValue ?? null,
                    entry_page: window.location.pathname || '/',
                }),
            });
        } catch {
            // Never block user from using the portal if logging fails
        } finally {
            markDismissed(VALIDITY_24_HOURS_MS);
            setSubmitting(false);
            setOpen(false);
        }
    };

    const handleCardClick = (key: string) => {
        if (submitting) return;
        if (key === 'lainnya') {
            setSelectedKey('lainnya');
            return;
        }
        setSelectedKey(key);
        void submitCategory(key);
    };

    const handleCustomSubmit = (e: FormEvent) => {
        e.preventDefault();
        if (submitting) return;
        void submitCategory('lainnya', customText);
    };

    return (
        <Dialog open={open}>
            <DialogContent
                onEscapeKeyDown={(e) => e.preventDefault()}
                onPointerDownOutside={(e) => e.preventDefault()}
                onInteractOutside={(e) => e.preventDefault()}
                className="max-w-lg overflow-hidden rounded-2xl p-0 [&>button]:hidden"
            >
                {/* Blue Gradient Banner */}
                <div className="bg-gradient-to-r from-[#0A4785] via-[#1360B0] to-[#4A9BE8] px-6 py-4 text-white">
                    <div className="flex items-center gap-3">
                        <div className="flex size-10 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-[#1E3EAD] shadow-sm ring-1 ring-white/25">
                            <img
                                src={logoUrl}
                                alt={`Logo ${siteName}`}
                                className="size-full object-cover"
                            />
                        </div>
                        <DialogHeader className="text-left">
                            <DialogTitle className="text-base font-bold text-white">
                                {siteName}
                            </DialogTitle>
                            <DialogDescription className="text-xs text-blue-100">
                                {siteTagline} — pilih asal/profesi Anda untuk
                                melanjutkan (1 klik, tanpa data pribadi).
                            </DialogDescription>
                        </DialogHeader>
                    </div>
                </div>

                <div className="space-y-4 p-5">
                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                        {VISITOR_OPTIONS.map((opt) => {
                            const Icon = opt.icon;
                            const isSelected = selectedKey === opt.key;

                            return (
                                <button
                                    key={opt.key}
                                    type="button"
                                    disabled={submitting}
                                    onClick={() => handleCardClick(opt.key)}
                                    className={`flex cursor-pointer items-center gap-3 rounded-xl border p-3 text-left transition ${
                                        isSelected
                                            ? 'border-primary bg-[#EAF4FF]/70 ring-2 ring-primary/20 dark:bg-primary/15'
                                            : 'border-slate-200 bg-white hover:border-blue-200 hover:bg-slate-50 dark:border-border dark:bg-card'
                                    } ${opt.key === 'lainnya' ? 'sm:col-span-2' : ''}`}
                                >
                                    <span
                                        className={`flex size-9 shrink-0 items-center justify-center rounded-lg ${opt.chipClass}`}
                                    >
                                        {submitting && isSelected ? (
                                            <Spinner className="size-4" />
                                        ) : (
                                            <Icon
                                                className="size-4.5"
                                                strokeWidth={1.75}
                                            />
                                        )}
                                    </span>
                                    <div className="min-w-0">
                                        <p className="truncate text-xs font-bold text-[#0F172A] dark:text-foreground">
                                            {opt.label}
                                        </p>
                                        <p className="truncate text-[11px] text-slate-500">
                                            {opt.subtitle}
                                        </p>
                                    </div>
                                </button>
                            );
                        })}
                    </div>

                    {selectedKey === 'lainnya' && (
                        <form
                            onSubmit={handleCustomSubmit}
                            className="flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 p-3 dark:border-border dark:bg-secondary/40"
                        >
                            <Input
                                value={customText}
                                onChange={(e) => setCustomText(e.target.value)}
                                placeholder="Tuliskan profesi / instansi Anda (opsional)"
                                className="h-9 bg-white text-xs"
                                autoFocus
                            />
                            <Button
                                type="submit"
                                size="sm"
                                disabled={submitting}
                                className="shrink-0 gap-1.5"
                            >
                                {submitting ? (
                                    <Spinner className="size-3.5" />
                                ) : (
                                    <Send className="size-3.5" />
                                )}
                                Kirim
                            </Button>
                        </form>
                    )}

                    <div className="flex items-center justify-between border-t border-slate-200/80 pt-3 text-[11px] text-slate-500 dark:border-border">
                        <span>
                            Wajib pilih salah satu untuk melanjutkan akses
                            layanan
                        </span>
                        <span className="font-mono text-[10px] text-slate-400">
                            Berlaku 24 jam
                        </span>
                    </div>
                </div>
            </DialogContent>
        </Dialog>
    );
}
