import { Head, router, useForm, usePage } from '@inertiajs/react';
import {
    CheckCircle2,
    Globe,
    ImageIcon,
    RotateCcw,
    Save,
    Upload,
} from 'lucide-react';
import { type ChangeEvent, type FormEvent, useEffect, useState } from 'react';
import Heading from '@/components/heading';
import InputError from '@/components/input-error';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

interface BrandingData {
    site_name: string;
    site_tagline: string;
    logo_url: string;
    favicon_url: string;
    has_custom_logo: boolean;
    has_custom_favicon: boolean;
}

export default function BrandingSettings({
    branding,
}: {
    branding: BrandingData;
}) {
    const flash = (usePage().props as { flash?: { status?: string } }).flash;

    const form = useForm<{
        site_name: string;
        site_tagline: string;
        logo: File | null;
        favicon: File | null;
    }>({
        site_name: branding.site_name,
        site_tagline: branding.site_tagline,
        logo: null,
        favicon: null,
    });

    const [logoPreview, setLogoPreview] = useState<string>(branding.logo_url);
    const [faviconPreview, setFaviconPreview] = useState<string>(
        branding.favicon_url,
    );

    useEffect(() => {
        setLogoPreview(branding.logo_url);
        setFaviconPreview(branding.favicon_url);
        form.setData({
            site_name: branding.site_name,
            site_tagline: branding.site_tagline,
            logo: null,
            favicon: null,
        });
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [branding.logo_url, branding.favicon_url, branding.site_name, branding.site_tagline]);

    const handleLogoChange = (e: ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0] ?? null;
        form.setData('logo', file);
        if (file) {
            setLogoPreview(URL.createObjectURL(file));
        }
    };

    const handleFaviconChange = (e: ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0] ?? null;
        form.setData('favicon', file);
        if (file) {
            setFaviconPreview(URL.createObjectURL(file));
        }
    };

    const handleSubmit = (e: FormEvent) => {
        e.preventDefault();
        form.post('/settings/branding', {
            forceFormData: true,
            preserveScroll: true,
            onSuccess: () => {
                // Immediately update browser favicon link in <head>
                const iconLink = document.querySelector(
                    'link[rel="icon"][type="image/png"], link[rel="icon"]',
                ) as HTMLLinkElement | null;
                if (iconLink) {
                    iconLink.href = `${faviconPreview}${faviconPreview.includes('?') ? '&' : '?'}t=${Date.now()}`;
                }
            },
        });
    };

    const handleReset = (target: 'logo' | 'favicon' | 'all') => {
        const label =
            target === 'logo'
                ? 'logo aplikasi'
                : target === 'favicon'
                  ? 'favicon browser'
                  : 'seluruh logo, favicon, dan nama aplikasi';
        if (!window.confirm(`Kembalikan ${label} ke tampilan bawaan?`)) {
            return;
        }
        router.post(
            '/settings/branding/reset',
            { target },
            { preserveScroll: true },
        );
    };

    return (
        <div className="space-y-6">
            <Head title="Kelola Logo & Favicon — Pengaturan" />

            <Heading
                variant="small"
                title="Logo & Favicon Aplikasi"
                description="Kelola logo utama (header publik, sidebar admin, login, cetak PDF), favicon tab browser, serta nama dan subjudul aplikasi."
            />

            {flash?.status && (
                <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-semibold text-emerald-800">
                    <CheckCircle2 className="size-4 shrink-0 text-emerald-600" />
                    <span>{flash.status}</span>
                </div>
            )}

            {/* Live Header & Browser Tab Preview */}
            <div className="space-y-3 rounded-2xl border border-slate-200 bg-slate-50/70 p-4 dark:border-border dark:bg-secondary/30">
                <p className="text-[11px] font-bold tracking-wider text-slate-500 uppercase">
                    Pratinjau Langsung
                </p>

                {/* Simulated Browser Tab */}
                <div className="inline-flex max-w-full items-center gap-2 rounded-t-xl border border-b-0 border-slate-200 bg-white px-3.5 py-2 text-xs shadow-2xs dark:border-border dark:bg-card">
                    <img
                        src={faviconPreview}
                        alt="Preview Favicon"
                        className="size-4 rounded-xs object-cover"
                    />
                    <span className="truncate font-semibold text-slate-700 dark:text-slate-200">
                        {form.data.site_name || 'SI Ketan AYU'} — Portal Layanan
                    </span>
                </div>

                {/* Simulated GovTech Navy Header */}
                <div className="flex items-center justify-between rounded-xl bg-shell px-4 py-3 text-white shadow-sm">
                    <div className="flex min-w-0 items-center gap-3">
                        <div className="flex size-10 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-[#1E3EAD] shadow-sm ring-1 ring-white/25">
                            <img
                                src={logoPreview}
                                alt="Preview Logo"
                                className="size-full object-cover"
                            />
                        </div>
                        <div className="min-w-0">
                            <p className="truncate text-sm font-bold tracking-tight text-white">
                                {form.data.site_name || 'SI Ketan AYU'}
                            </p>
                            <p className="truncate text-[11px] text-blue-100/80">
                                {form.data.site_tagline ||
                                    'Sistem Informasi Ketahanan Pangan Indramayu'}
                            </p>
                        </div>
                    </div>
                    <Badge className="hidden bg-[#F59E0B] text-[10px] font-bold text-slate-900 sm:inline-flex">
                        HEADER &amp; SIDEBAR
                    </Badge>
                </div>
            </div>

            <form onSubmit={handleSubmit} className="space-y-5">
                {/* Identity Fields */}
                <div className="grid grid-cols-1 gap-4 rounded-2xl border border-slate-200 bg-white p-4 sm:grid-cols-2 dark:border-border dark:bg-card">
                    <div className="space-y-1.5">
                        <Label
                            htmlFor="site_name"
                            className="text-xs font-semibold"
                        >
                            Nama Aplikasi
                        </Label>
                        <Input
                            id="site_name"
                            value={form.data.site_name}
                            onChange={(e) =>
                                form.setData('site_name', e.target.value)
                            }
                            placeholder="SI Ketan AYU"
                            className="h-10 rounded-xl text-xs"
                            required
                        />
                        <InputError message={form.errors.site_name} />
                    </div>

                    <div className="space-y-1.5">
                        <Label
                            htmlFor="site_tagline"
                            className="text-xs font-semibold"
                        >
                            Subjudul / Tagline
                        </Label>
                        <Input
                            id="site_tagline"
                            value={form.data.site_tagline}
                            onChange={(e) =>
                                form.setData('site_tagline', e.target.value)
                            }
                            placeholder="Sistem Informasi Ketahanan Pangan Indramayu"
                            className="h-10 rounded-xl text-xs"
                            required
                        />
                        <InputError message={form.errors.site_tagline} />
                    </div>
                </div>

                {/* Upload Cards: Logo & Favicon */}
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    {/* Logo Upload */}
                    <div className="flex flex-col justify-between space-y-3 rounded-2xl border border-slate-200 bg-white p-4 dark:border-border dark:bg-card">
                        <div className="space-y-2">
                            <div className="flex items-center justify-between gap-2">
                                <div className="flex items-center gap-2">
                                    <span className="flex size-7 items-center justify-center rounded-lg bg-[#EAF4FF] text-primary">
                                        <ImageIcon className="size-4" />
                                    </span>
                                    <span className="text-xs font-bold text-[#0F172A] dark:text-white">
                                        Logo Aplikasi
                                    </span>
                                </div>
                                {branding.has_custom_logo && (
                                    <button
                                        type="button"
                                        onClick={() => handleReset('logo')}
                                        className="cursor-pointer text-[11px] font-semibold text-rose-600 hover:underline"
                                    >
                                        Reset Logo
                                    </button>
                                )}
                            </div>
                            <p className="text-[11px] text-slate-500">
                                Rasio 1:1 (persegi) disarankan 256×256 px.
                                Format PNG, JPG, WEBP, atau SVG (maks. 2 MB).
                            </p>
                        </div>

                        <div className="flex items-center gap-3">
                            <div className="flex size-16 shrink-0 items-center justify-center overflow-hidden rounded-2xl border border-slate-200 bg-[#1E3EAD] shadow-xs">
                                <img
                                    src={logoPreview}
                                    alt="Logo saat ini"
                                    className="size-full object-cover"
                                />
                            </div>
                            <label className="flex flex-1 cursor-pointer flex-col items-center justify-center gap-1 rounded-xl border border-dashed border-slate-300 bg-slate-50 px-3 py-3 text-center text-xs transition hover:border-primary hover:bg-[#EAF4FF]/40 dark:border-border dark:bg-secondary/40">
                                <Upload className="size-4 text-primary" />
                                <span className="font-semibold text-slate-700 dark:text-slate-200">
                                    {form.data.logo
                                        ? form.data.logo.name
                                        : 'Pilih File Logo'}
                                </span>
                                <input
                                    type="file"
                                    accept=".png,.jpg,.jpeg,.webp,.svg"
                                    onChange={handleLogoChange}
                                    className="hidden"
                                />
                            </label>
                        </div>
                        <InputError message={form.errors.logo} />
                    </div>

                    {/* Favicon Upload */}
                    <div className="flex flex-col justify-between space-y-3 rounded-2xl border border-slate-200 bg-white p-4 dark:border-border dark:bg-card">
                        <div className="space-y-2">
                            <div className="flex items-center justify-between gap-2">
                                <div className="flex items-center gap-2">
                                    <span className="flex size-7 items-center justify-center rounded-lg bg-amber-50 text-[#A16207]">
                                        <Globe className="size-4" />
                                    </span>
                                    <span className="text-xs font-bold text-[#0F172A] dark:text-white">
                                        Favicon Browser
                                    </span>
                                </div>
                                {branding.has_custom_favicon && (
                                    <button
                                        type="button"
                                        onClick={() => handleReset('favicon')}
                                        className="cursor-pointer text-[11px] font-semibold text-rose-600 hover:underline"
                                    >
                                        Reset Favicon
                                    </button>
                                )}
                            </div>
                            <p className="text-[11px] text-slate-500">
                                Ikon kecil pada tab browser (64×64 atau 128×128
                                px). Format PNG, ICO, SVG, atau WEBP (maks. 1
                                MB).
                            </p>
                        </div>

                        <div className="flex items-center gap-3">
                            <div className="flex size-16 shrink-0 items-center justify-center overflow-hidden rounded-2xl border border-slate-200 bg-slate-100 p-2.5 shadow-xs dark:border-border dark:bg-secondary">
                                <img
                                    src={faviconPreview}
                                    alt="Favicon saat ini"
                                    className="size-10 rounded-lg object-cover"
                                />
                            </div>
                            <label className="flex flex-1 cursor-pointer flex-col items-center justify-center gap-1 rounded-xl border border-dashed border-slate-300 bg-slate-50 px-3 py-3 text-center text-xs transition hover:border-primary hover:bg-[#EAF4FF]/40 dark:border-border dark:bg-secondary/40">
                                <Upload className="size-4 text-primary" />
                                <span className="font-semibold text-slate-700 dark:text-slate-200">
                                    {form.data.favicon
                                        ? form.data.favicon.name
                                        : 'Pilih File Favicon'}
                                </span>
                                <input
                                    type="file"
                                    accept=".png,.ico,.svg,.jpg,.jpeg,.webp"
                                    onChange={handleFaviconChange}
                                    className="hidden"
                                />
                            </label>
                        </div>
                        <InputError message={form.errors.favicon} />
                    </div>
                </div>

                {/* Action Footer */}
                <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 pt-4 dark:border-border">
                    <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        className="h-9 gap-1.5 rounded-xl text-xs"
                        onClick={() => handleReset('all')}
                    >
                        <RotateCcw className="size-3.5" />
                        Reset Semua ke Bawaan
                    </Button>

                    <Button
                        type="submit"
                        size="sm"
                        disabled={form.processing}
                        className="h-9 gap-1.5 rounded-xl px-5 text-xs font-semibold"
                    >
                        <Save className="size-3.5" />
                        {form.processing
                            ? 'Menyimpan...'
                            : 'Simpan Logo & Favicon'}
                    </Button>
                </div>
            </form>
        </div>
    );
}
