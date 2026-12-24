import { Head, useForm, usePage } from '@inertiajs/react';
import {
    AlertTriangle,
    CheckCircle2,
    Eye,
    EyeOff,
    KeyRound,
    PlugZap,
    Save,
    Sparkles,
    Trash2,
} from 'lucide-react';
import { type FormEvent, useState } from 'react';
import Heading from '@/components/heading';
import InputError from '@/components/input-error';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Spinner } from '@/components/ui/spinner';

interface LlmConfigData {
    enabled: boolean;
    provider: 'gemini' | 'openai' | 'openrouter' | 'custom';
    model: string;
    base_url: string;
    has_api_key: boolean;
    masked_api_key: string;
    source: 'database' | 'env' | 'none';
}

const PROVIDER_PRESETS: Record<
    LlmConfigData['provider'],
    {
        label: string;
        defaultModel: string;
        modelHint: string;
        keyPlaceholder: string;
    }
> = {
    gemini: {
        label: 'Google Gemini (Direkomendasikan)',
        defaultModel: 'gemini-2.0-flash',
        modelHint: 'Contoh: gemini-2.0-flash, gemini-2.5-flash',
        keyPlaceholder: 'AIzaSy...',
    },
    openai: {
        label: 'OpenAI (ChatGPT Vision)',
        defaultModel: 'gpt-4o-mini',
        modelHint: 'Contoh: gpt-4o-mini, gpt-4o',
        keyPlaceholder: 'sk-proj-...',
    },
    openrouter: {
        label: 'OpenRouter (Multi-Model)',
        defaultModel: 'google/gemini-2.0-flash-001',
        modelHint: 'Contoh: google/gemini-2.0-flash-001, openai/gpt-4o-mini',
        keyPlaceholder: 'sk-or-v1-...',
    },
    custom: {
        label: 'Custom (OpenAI-Compatible Endpoint)',
        defaultModel: 'gpt-4o-mini',
        modelHint: 'Masukkan nama model vision yang didukung server Anda',
        keyPlaceholder: 'Masukkan API Key...',
    },
};

export default function LlmApiSettings({
    llmConfig,
}: {
    llmConfig: LlmConfigData;
}) {
    const flash = (usePage().props as { flash?: { status?: string } }).flash;
    const [showKey, setShowKey] = useState(false);
    const [testing, setTesting] = useState(false);
    const [testResult, setTestResult] = useState<{
        ok: boolean;
        message: string;
    } | null>(null);

    const form = useForm({
        enabled: llmConfig.enabled,
        provider: llmConfig.provider,
        model: llmConfig.model,
        base_url: llmConfig.base_url,
        api_key: '',
        clear_api_key: false,
    });

    const preset = PROVIDER_PRESETS[form.data.provider];

    const handleProviderChange = (next: LlmConfigData['provider']) => {
        setTestResult(null);
        form.setData({
            ...form.data,
            provider: next,
            model: PROVIDER_PRESETS[next].defaultModel,
        });
    };

    const handleSubmit = (e: FormEvent) => {
        e.preventDefault();
        setTestResult(null);
        form.post('/settings/llm-api', {
            preserveScroll: true,
            onSuccess: () => {
                form.setData('api_key', '');
                form.setData('clear_api_key', false);
            },
        });
    };

    const handleClearKey = () => {
        if (
            !window.confirm(
                'Hapus kode API LLM yang tersimpan di database? Fitur foto kotoran akan kembali ke Visual Picker manual (atau fallback .env).',
            )
        ) {
            return;
        }
        form.transform((data) => ({
            ...data,
            api_key: '',
            clear_api_key: true,
        }));
        form.post('/settings/llm-api', {
            preserveScroll: true,
            onFinish: () => {
                form.transform((data) => data);
            },
        });
    };

    const handleTestConnection = async () => {
        setTesting(true);
        setTestResult(null);
        try {
            const csrfToken =
                document
                    .querySelector('meta[name="csrf-token"]')
                    ?.getAttribute('content') ?? '';
            const res = await fetch('/settings/llm-api/test', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'X-CSRF-TOKEN': csrfToken,
                    Accept: 'application/json',
                },
                body: JSON.stringify({
                    provider: form.data.provider,
                    model: form.data.model,
                    base_url: form.data.base_url || null,
                    api_key: form.data.api_key || null,
                }),
            });
            const data = await res.json();
            setTestResult({
                ok: Boolean(data.ok),
                message:
                    data.message ||
                    (res.ok ? 'Koneksi berhasil.' : 'Gagal menguji koneksi.'),
            });
        } catch {
            setTestResult({
                ok: false,
                message: 'Terjadi kesalahan jaringan saat menguji koneksi API.',
            });
        } finally {
            setTesting(false);
        }
    };

    return (
        <div className="space-y-6">
            <Head title="Kelola API LLM (Vision AI) — Pengaturan" />

            <Heading
                variant="small"
                title="API LLM (Vision AI Upload Kotoran Hewan)"
                description="Atur provider, model vision, dan kode API LLM terenkripsi untuk analisis otomatis foto kotoran hewan pada layanan Cek Keswan."
            />

            {flash?.status && (
                <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-semibold text-emerald-800">
                    <CheckCircle2 className="size-4 shrink-0 text-emerald-600" />
                    <span>{flash.status}</span>
                </div>
            )}

            {/* Status Summary Strip */}
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-slate-50/70 p-4 dark:border-border dark:bg-secondary/30">
                <div className="flex items-center gap-3">
                    <span className="flex size-10 items-center justify-center rounded-xl bg-[#EAF4FF] text-primary">
                        <Sparkles className="size-5" />
                    </span>
                    <div>
                        <p className="text-xs font-bold text-[#0F172A] dark:text-white">
                            Status Hybrid Vision AI Keswan
                        </p>
                        <p className="text-[11px] text-slate-500">
                            {llmConfig.has_api_key
                                ? `Kunci tersimpan (${llmConfig.source === 'database' ? 'Database Terenkripsi' : 'File .env'}): ${llmConfig.masked_api_key}`
                                : 'Belum ada API Key — sistem menggunakan Visual Picker manual.'}
                        </p>
                    </div>
                </div>
                <Badge
                    variant={
                        llmConfig.enabled && llmConfig.has_api_key
                            ? 'success'
                            : 'secondary'
                    }
                    className="text-[11px]"
                >
                    {llmConfig.enabled && llmConfig.has_api_key
                        ? 'AI Aktif'
                        : 'Mode Manual / Nonaktif'}
                </Badge>
            </div>

            <form onSubmit={handleSubmit} className="space-y-5">
                {/* Enable Toggle */}
                <label className="flex cursor-pointer items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-4 transition hover:border-blue-200 dark:border-border dark:bg-card">
                    <div>
                        <p className="text-xs font-bold text-[#0F172A] dark:text-white">
                            Aktifkan Analisis Foto Kotoran Berbasis Vision AI
                        </p>
                        <p className="mt-0.5 text-[11px] text-slate-500">
                            Jika dinonaktifkan, masyarakat tetap bisa mengunggah
                            foto dan memilih ciri kotoran lewat Visual Picker.
                        </p>
                    </div>
                    <input
                        type="checkbox"
                        checked={form.data.enabled}
                        onChange={(e) =>
                            form.setData('enabled', e.target.checked)
                        }
                        className="size-4.5 rounded border-slate-300 accent-primary"
                    />
                </label>

                {/* Provider & Model */}
                <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-4 dark:border-border dark:bg-card">
                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                        <div className="space-y-1.5">
                            <Label
                                htmlFor="llm_provider"
                                className="text-xs font-semibold"
                            >
                                Provider LLM Vision
                            </Label>
                            <select
                                id="llm_provider"
                                value={form.data.provider}
                                onChange={(e) =>
                                    handleProviderChange(
                                        e.target
                                            .value as LlmConfigData['provider'],
                                    )
                                }
                                className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3 text-xs font-medium text-slate-800 focus:border-primary focus:bg-white focus:outline-none dark:border-border dark:bg-secondary dark:text-foreground"
                            >
                                {Object.entries(PROVIDER_PRESETS).map(
                                    ([key, cfg]) => (
                                        <option key={key} value={key}>
                                            {cfg.label}
                                        </option>
                                    ),
                                )}
                            </select>
                            <InputError message={form.errors.provider} />
                        </div>

                        <div className="space-y-1.5">
                            <Label
                                htmlFor="llm_model"
                                className="text-xs font-semibold"
                            >
                                Nama Model Vision
                            </Label>
                            <Input
                                id="llm_model"
                                value={form.data.model}
                                onChange={(e) =>
                                    form.setData('model', e.target.value)
                                }
                                placeholder={preset.defaultModel}
                                className="h-10 rounded-xl font-mono text-xs"
                                required
                            />
                            <p className="text-[11px] text-slate-500">
                                {preset.modelHint}
                            </p>
                            <InputError message={form.errors.model} />
                        </div>
                    </div>

                    {form.data.provider === 'custom' && (
                        <div className="space-y-1.5">
                            <Label
                                htmlFor="llm_base_url"
                                className="text-xs font-semibold"
                            >
                                Base URL Endpoint (OpenAI-Compatible)
                            </Label>
                            <Input
                                id="llm_base_url"
                                type="url"
                                value={form.data.base_url}
                                onChange={(e) =>
                                    form.setData('base_url', e.target.value)
                                }
                                placeholder="https://api.example.com/v1"
                                className="h-10 rounded-xl font-mono text-xs"
                                required
                            />
                            <InputError message={form.errors.base_url} />
                        </div>
                    )}

                    {/* API Key Input */}
                    <div className="space-y-1.5 border-t border-slate-100 pt-3 dark:border-border">
                        <div className="flex items-center justify-between gap-2">
                            <Label
                                htmlFor="llm_api_key"
                                className="flex items-center gap-1.5 text-xs font-semibold"
                            >
                                <KeyRound className="size-3.5 text-primary" />
                                Kode API Key (Disimpan Terenkripsi)
                            </Label>
                            {llmConfig.source === 'database' && (
                                <button
                                    type="button"
                                    onClick={handleClearKey}
                                    className="inline-flex cursor-pointer items-center gap-1 text-[11px] font-semibold text-rose-600 hover:underline"
                                >
                                    <Trash2 className="size-3" />
                                    Hapus API Key
                                </button>
                            )}
                        </div>
                        <div className="relative">
                            <Input
                                id="llm_api_key"
                                type={showKey ? 'text' : 'password'}
                                value={form.data.api_key}
                                onChange={(e) =>
                                    form.setData('api_key', e.target.value)
                                }
                                placeholder={
                                    llmConfig.has_api_key
                                        ? 'Kosongkan jika tidak ingin mengganti API Key yang tersimpan'
                                        : preset.keyPlaceholder
                                }
                                autoComplete="off"
                                className="h-10 rounded-xl pr-10 font-mono text-xs"
                            />
                            <button
                                type="button"
                                onClick={() => setShowKey((prev) => !prev)}
                                className="absolute top-1/2 right-3 -translate-y-1/2 cursor-pointer text-slate-400 hover:text-slate-700"
                                aria-label="Tampilkan atau sembunyikan API key"
                            >
                                {showKey ? (
                                    <EyeOff className="size-4" />
                                ) : (
                                    <Eye className="size-4" />
                                )}
                            </button>
                        </div>
                        <p className="text-[11px] text-slate-500">
                            API Key dienkripsi dengan AES-256 (Laravel Crypt) di
                            database dan tidak pernah dikirim ke browser publik.
                        </p>
                        <InputError message={form.errors.api_key} />
                    </div>
                </div>

                {/* Test Connection Result Banner */}
                {testResult && (
                    <div
                        className={`flex items-start gap-2.5 rounded-xl border px-4 py-3 text-xs font-semibold ${
                            testResult.ok
                                ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                                : 'border-rose-200 bg-rose-50 text-rose-800'
                        }`}
                    >
                        {testResult.ok ? (
                            <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-emerald-600" />
                        ) : (
                            <AlertTriangle className="mt-0.5 size-4 shrink-0 text-rose-600" />
                        )}
                        <span>{testResult.message}</span>
                    </div>
                )}

                {/* Action Footer */}
                <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 pt-4 dark:border-border">
                    <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        disabled={testing}
                        onClick={handleTestConnection}
                        className="h-9 gap-1.5 rounded-xl text-xs"
                    >
                        {testing ? (
                            <Spinner className="size-3.5" />
                        ) : (
                            <PlugZap className="size-3.5 text-primary" />
                        )}
                        {testing ? 'Menguji Koneksi...' : 'Tes Koneksi API'}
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
                            : 'Simpan Pengaturan API'}
                    </Button>
                </div>
            </form>
        </div>
    );
}
