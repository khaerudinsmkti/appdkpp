import {
    AlertTriangle,
    Camera,
    CheckCircle2,
    ChevronUp,
    Clock,
    Copy,
    ImagePlus,
    MessageSquareHeart,
    MessageSquarePlus,
    RotateCcw,
    Search,
    Send,
    ShieldCheck,
    Sparkles,
    Stethoscope,
    X,
} from 'lucide-react';
import { type ChangeEvent, type FormEvent, useEffect, useMemo, useState } from 'react';
import { toast } from 'sonner';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
    Dialog,
    DialogContent,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Spinner } from '@/components/ui/spinner';

interface AnimalOption {
    id: number;
    name: string;
}

interface TrackedConsultation {
    id: number;
    ticket_code: string;
    reporter_name: string;
    kecamatan: string;
    desa: string;
    animal_name: string;
    urgency: 'normal' | 'darurat';
    question: string;
    photo_urls: string[];
    status: 'pending' | 'answered' | 'closed';
    answer: string | null;
    vet_name: string | null;
    created_at: string;
    answered_at: string | null;
}

export interface ConsultationPrefill {
    animalTypeId?: number | null;
    question?: string;
}

interface KeswanConsultationSectionProps {
    animalTypes: AnimalOption[];
    kecamatanList: string[];
    villagesByKecamatan: Record<string, Array<{ desa: string; luas_ha: number }>>;
    initialCaptchaQuestion: string;
    prefill?: ConsultationPrefill | null;
    onPrefillConsumed?: () => void;
}

export function KeswanConsultationSection({
    animalTypes,
    kecamatanList,
    villagesByKecamatan,
    initialCaptchaQuestion,
    prefill,
    onPrefillConsumed,
}: KeswanConsultationSectionProps) {
    const [activeTab, setActiveTab] = useState<'create' | 'track'>('create');
    const [formExpanded, setFormExpanded] = useState(false);

    // Create form states
    const defaultKec = kecamatanList[0] ?? '';
    const defaultDesa = villagesByKecamatan[defaultKec]?.[0]?.desa ?? '';

    const [reporterName, setReporterName] = useState('');
    const [whatsappNumber, setWhatsappNumber] = useState('');
    const [kecamatan, setKecamatan] = useState(defaultKec);
    const [desa, setDesa] = useState(defaultDesa);
    const [address, setAddress] = useState('');
    const [animalTypeId, setAnimalTypeId] = useState<string>(
        animalTypes[0] ? String(animalTypes[0].id) : '',
    );
    const [urgency, setUrgency] = useState<'normal' | 'darurat'>('normal');
    const [question, setQuestion] = useState('');
    const [photoFiles, setPhotoFiles] = useState<File[]>([]);
    const [photoPreviews, setPhotoPreviews] = useState<string[]>([]);
    const [captchaQuestion, setCaptchaQuestion] = useState(
        initialCaptchaQuestion,
    );
    const [captchaAnswer, setCaptchaAnswer] = useState('');
    const [captchaRefreshing, setCaptchaRefreshing] = useState(false);
    const [honeypot, setHoneypot] = useState('');
    const [submitting, setSubmitting] = useState(false);
    const [formError, setFormError] = useState<string | null>(null);
    const [createdTicket, setCreatedTicket] = useState<{
        ticket_code: string;
        whatsapp_number: string;
    } | null>(null);

    // Track states
    const [trackWa, setTrackWa] = useState('');
    const [tracking, setTracking] = useState(false);
    const [trackError, setTrackError] = useState<string | null>(null);
    const [trackedItems, setTrackedItems] = useState<
        TrackedConsultation[] | null
    >(null);
    const [lightboxUrl, setLightboxUrl] = useState<string | null>(null);

    const availableDesa = useMemo(
        () => villagesByKecamatan[kecamatan] ?? [],
        [villagesByKecamatan, kecamatan],
    );

    useEffect(() => {
        if (!prefill) return;
        setActiveTab('create');
        setFormExpanded(true);
        if (prefill.animalTypeId) {
            setAnimalTypeId(String(prefill.animalTypeId));
        }
        if (prefill.question) {
            setQuestion(prefill.question);
        }
        onPrefillConsumed?.();
    }, [prefill, onPrefillConsumed]);

    const getCsrfToken = () =>
        document
            .querySelector('meta[name="csrf-token"]')
            ?.getAttribute('content') ?? '';

    const handlePhotosSelected = (e: ChangeEvent<HTMLInputElement>) => {
        const files = Array.from(e.target.files ?? []);
        if (files.length === 0) return;

        const combined = [...photoFiles, ...files].slice(0, 4);
        setPhotoFiles(combined);
        setPhotoPreviews(combined.map((f) => URL.createObjectURL(f)));
        e.target.value = '';
    };

    const removePhotoAt = (idx: number) => {
        const nextFiles = photoFiles.filter((_, i) => i !== idx);
        setPhotoFiles(nextFiles);
        setPhotoPreviews(nextFiles.map((f) => URL.createObjectURL(f)));
    };

    const handleRefreshCaptcha = async () => {
        setCaptchaRefreshing(true);
        try {
            const res = await fetch('/cek-keswan/konsultasi/captcha', {
                headers: { Accept: 'application/json' },
            });
            if (res.ok) {
                const data = await res.json();
                if (data.question) {
                    setCaptchaQuestion(data.question);
                    setCaptchaAnswer('');
                }
            }
        } finally {
            setCaptchaRefreshing(false);
        }
    };

    const handleSubmitConsultation = async (e: FormEvent) => {
        e.preventDefault();
        setSubmitting(true);
        setFormError(null);

        try {
            const fd = new FormData();
            fd.append('reporter_name', reporterName.trim());
            fd.append('whatsapp_number', whatsappNumber.trim());
            fd.append('kecamatan', kecamatan);
            fd.append('desa', desa);
            fd.append('address', address.trim());
            if (animalTypeId) fd.append('animal_type_id', animalTypeId);
            fd.append('urgency', urgency);
            fd.append('question', question.trim());
            fd.append('captcha_answer', captchaAnswer.trim());
            fd.append('website_hp', honeypot);
            for (const file of photoFiles) {
                fd.append('photos[]', file);
            }

            const res = await fetch('/cek-keswan/konsultasi', {
                method: 'POST',
                headers: {
                    'X-CSRF-TOKEN': getCsrfToken(),
                    Accept: 'application/json',
                },
                body: fd,
            });

            const data = await res.json();
            if (data.next_captcha_question) {
                setCaptchaQuestion(data.next_captcha_question);
                setCaptchaAnswer('');
            }
            if (!res.ok) {
                const firstErr =
                    data.errors && typeof data.errors === 'object'
                        ? (Object.values(data.errors).flat()[0] as string)
                        : data.message;
                setFormError(firstErr || 'Gagal mengirim pertanyaan.');
                return;
            }

            setCreatedTicket({
                ticket_code: data.consultation.ticket_code,
                whatsapp_number: data.consultation.whatsapp_number,
            });
            setFormExpanded(false);
            setTrackWa(whatsappNumber.trim());
            setQuestion('');
            setPhotoFiles([]);
            setPhotoPreviews([]);
            toast.success('Pertanyaan konsultasi berhasil dikirim!');
        } catch {
            setFormError(
                'Gagal menghubungi server. Periksa koneksi internet Anda.',
            );
        } finally {
            setSubmitting(false);
        }
    };

    const runTrack = async (waInput: string) => {
        if (!waInput.trim()) return;
        setTracking(true);
        setTrackError(null);

        try {
            const res = await fetch('/cek-keswan/konsultasi/lacak', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'X-CSRF-TOKEN': getCsrfToken(),
                    Accept: 'application/json',
                },
                body: JSON.stringify({ whatsapp_number: waInput.trim() }),
            });

            const data = await res.json();
            if (!res.ok) {
                setTrackError(
                    data.message || 'Gagal melacak riwayat konsultasi.',
                );
                setTrackedItems(null);
                return;
            }

            setTrackedItems(data.items ?? []);
        } catch {
            setTrackError('Terjadi kesalahan jaringan saat melacak data.');
        } finally {
            setTracking(false);
        }
    };

    const handleTrackSubmit = (e: FormEvent) => {
        e.preventDefault();
        void runTrack(trackWa);
    };

    return (
        <section
            id="konsultasi-dokter"
            className="scroll-mt-20 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-border dark:bg-card"
        >
            {/* Header Strip */}
            <div className="flex flex-col justify-between gap-4 border-b border-slate-200 bg-gradient-to-r from-[#0A4785] via-[#1360B0] to-[#2574C7] px-5 py-4 text-white sm:flex-row sm:items-center dark:border-border">
                <div className="flex items-center gap-3">
                    <span className="flex size-10 shrink-0 items-center justify-center rounded-xl border border-white/25 bg-white/15">
                        <MessageSquareHeart className="size-5 text-amber-300" />
                    </span>
                    <div>
                        <h2 className="text-base font-bold tracking-tight sm:text-lg">
                            Konsultasi Langsung ke Dokter Hewan DKPP
                        </h2>
                        <p className="text-xs text-blue-100/90">
                            Kirim keluhan &amp; foto hewan Anda, lalu pantau
                            jawaban dokter hewan cukup dengan nomor WhatsApp.
                        </p>
                    </div>
                </div>

                {/* 2-Tab Switcher */}
                <div className="inline-flex shrink-0 rounded-xl border border-white/20 bg-white/10 p-1">
                    <button
                        type="button"
                        onClick={() => setActiveTab('create')}
                        className={`cursor-pointer rounded-lg px-3.5 py-1.5 text-xs font-bold transition ${
                            activeTab === 'create'
                                ? 'bg-[#F59E0B] text-slate-900 shadow-xs'
                                : 'text-blue-50 hover:bg-white/10'
                        }`}
                    >
                        Buat Pertanyaan
                    </button>
                    <button
                        type="button"
                        onClick={() => setActiveTab('track')}
                        className={`cursor-pointer rounded-lg px-3.5 py-1.5 text-xs font-bold transition ${
                            activeTab === 'track'
                                ? 'bg-[#F59E0B] text-slate-900 shadow-xs'
                                : 'text-blue-50 hover:bg-white/10'
                        }`}
                    >
                        Lacak &amp; Riwayat (WA)
                    </button>
                </div>
            </div>

            <div className="p-5 sm:p-6">
                {/* ==================== TAB 1: BUAT PERTANYAAN ==================== */}
                {activeTab === 'create' && !formExpanded && (
                    <div className="space-y-5">
                        {createdTicket && (
                            <div className="flex flex-col justify-between gap-3 rounded-2xl border border-emerald-200 bg-emerald-50 p-4 sm:flex-row sm:items-center">
                                <div className="flex items-start gap-3">
                                    <CheckCircle2 className="mt-0.5 size-5 shrink-0 text-emerald-600" />
                                    <div className="space-y-0.5 text-xs text-emerald-900">
                                        <p className="font-bold">
                                            Pertanyaan Konsultasi Berhasil
                                            Dikirim!
                                        </p>
                                        <p>
                                            Kode Tiket:{' '}
                                            <code className="rounded bg-white px-2 py-0.5 font-mono font-bold text-emerald-800">
                                                {createdTicket.ticket_code}
                                            </code>{' '}
                                            — Simpan nomor WhatsApp Anda untuk
                                            mengecek jawaban dokter hewan.
                                        </p>
                                    </div>
                                </div>
                                <div className="flex shrink-0 items-center gap-2">
                                    <Button
                                        type="button"
                                        size="sm"
                                        variant="outline"
                                        className="h-8 gap-1.5 rounded-lg bg-white text-xs"
                                        onClick={() => {
                                            void navigator.clipboard.writeText(
                                                createdTicket.ticket_code,
                                            );
                                            toast.success(
                                                'Kode tiket disalin.',
                                            );
                                        }}
                                    >
                                        <Copy className="size-3.5" />
                                        Salin Tiket
                                    </Button>
                                    <Button
                                        type="button"
                                        size="sm"
                                        className="h-8 gap-1.5 rounded-lg text-xs"
                                        onClick={() => {
                                            setActiveTab('track');
                                            void runTrack(
                                                createdTicket.whatsapp_number,
                                            );
                                        }}
                                    >
                                        <Search className="size-3.5" />
                                        Lihat Riwayat Saya
                                    </Button>
                                </div>
                            </div>
                        )}

                        <div className="relative overflow-hidden rounded-2xl border border-blue-200/80 bg-gradient-to-br from-[#EAF4FF]/80 via-white to-amber-50/70 p-5 sm:p-7 dark:border-primary/30 dark:from-primary/15 dark:via-card dark:to-amber-950/20">
                            <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-center">
                                <div className="max-w-xl space-y-3">
                                    <span className="inline-flex items-center gap-1.5 rounded-full border border-blue-200 bg-white px-3 py-1 text-[11px] font-bold text-[#0A4785] shadow-2xs dark:border-primary/30 dark:bg-secondary dark:text-sky-300">
                                        <Sparkles className="size-3.5 text-amber-500" />
                                        Layanan Konsultasi Gratis • DKPP
                                        Indramayu
                                    </span>
                                    <h3 className="text-lg font-extrabold tracking-tight text-[#0F172A] sm:text-xl dark:text-white">
                                        Butuh Saran Langsung dari Dokter Hewan?
                                    </h3>
                                    <p className="text-xs leading-relaxed text-slate-600 sm:text-sm dark:text-slate-300">
                                        Sampaikan keluhan, gejala fisik, atau
                                        unggah foto kondisi hewan peliharaan
                                        maupun ternak Anda. Tim Dokter Hewan
                                        DKPP siap meninjau dan memberikan arahan
                                        penanganan.
                                    </p>

                                    <div className="grid grid-cols-1 gap-2.5 pt-1 sm:grid-cols-3">
                                        <div className="flex items-center gap-2 rounded-xl border border-slate-200/80 bg-white/90 px-3 py-2 text-[11px] font-semibold text-slate-700 dark:border-border dark:bg-secondary/60 dark:text-slate-200">
                                            <Stethoscope className="size-4 shrink-0 text-[#0A4785] dark:text-sky-400" />
                                            <span>Ditinjau Dokter Hewan</span>
                                        </div>
                                        <div className="flex items-center gap-2 rounded-xl border border-slate-200/80 bg-white/90 px-3 py-2 text-[11px] font-semibold text-slate-700 dark:border-border dark:bg-secondary/60 dark:text-slate-200">
                                            <Camera className="size-4 shrink-0 text-amber-600 dark:text-amber-400" />
                                            <span>Lampirkan s/d 4 Foto</span>
                                        </div>
                                        <div className="flex items-center gap-2 rounded-xl border border-slate-200/80 bg-white/90 px-3 py-2 text-[11px] font-semibold text-slate-700 dark:border-border dark:bg-secondary/60 dark:text-slate-200">
                                            <Search className="size-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
                                            <span>Pantau via WhatsApp</span>
                                        </div>
                                    </div>
                                </div>

                                <div className="flex shrink-0 flex-col gap-2.5 sm:flex-row lg:flex-col">
                                    <Button
                                        type="button"
                                        onClick={() => setFormExpanded(true)}
                                        className="h-11 gap-2 rounded-xl bg-[#F59E0B] px-5 text-xs font-extrabold text-slate-900 shadow-sm transition hover:bg-amber-400"
                                    >
                                        <MessageSquarePlus className="size-4" />
                                        Buat Pertanyaan Sekarang
                                    </Button>
                                    <Button
                                        type="button"
                                        variant="outline"
                                        onClick={() => setActiveTab('track')}
                                        className="h-10 gap-2 rounded-xl bg-white/90 px-4 text-xs font-semibold dark:bg-secondary"
                                    >
                                        <Search className="size-3.5" />
                                        Lacak Jawaban (WA)
                                    </Button>
                                </div>
                            </div>
                        </div>
                    </div>
                )}

                {activeTab === 'create' && formExpanded && (
                    <div className="animate-in fade-in slide-in-from-top-2 space-y-5 duration-200">
                        <div className="flex items-center justify-between gap-2 rounded-xl border border-slate-200/80 bg-slate-50/80 px-4 py-2.5 dark:border-border dark:bg-secondary/40">
                            <span className="inline-flex items-center gap-2 text-xs font-bold text-[#0B3B68] dark:text-sky-300">
                                <MessageSquarePlus className="size-4" />
                                Formulir Pertanyaan Konsultasi Dokter Hewan
                            </span>
                            <button
                                type="button"
                                onClick={() => setFormExpanded(false)}
                                className="inline-flex cursor-pointer items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-semibold text-slate-500 transition hover:bg-slate-200/70 hover:text-slate-800 dark:text-slate-300 dark:hover:bg-secondary"
                            >
                                <ChevronUp className="size-3.5" />
                                Sembunyikan Form
                            </button>
                        </div>
                        {createdTicket && (
                            <div className="flex flex-col justify-between gap-3 rounded-2xl border border-emerald-200 bg-emerald-50 p-4 sm:flex-row sm:items-center">
                                <div className="flex items-start gap-3">
                                    <CheckCircle2 className="mt-0.5 size-5 shrink-0 text-emerald-600" />
                                    <div className="space-y-0.5 text-xs text-emerald-900">
                                        <p className="font-bold">
                                            Pertanyaan Konsultasi Berhasil
                                            Dikirim!
                                        </p>
                                        <p>
                                            Kode Tiket:{' '}
                                            <code className="rounded bg-white px-2 py-0.5 font-mono font-bold text-emerald-800">
                                                {createdTicket.ticket_code}
                                            </code>{' '}
                                            — Simpan nomor WhatsApp Anda untuk
                                            mengecek jawaban dokter hewan.
                                        </p>
                                    </div>
                                </div>
                                <div className="flex shrink-0 items-center gap-2">
                                    <Button
                                        type="button"
                                        size="sm"
                                        variant="outline"
                                        className="h-8 gap-1.5 rounded-lg bg-white text-xs"
                                        onClick={() => {
                                            void navigator.clipboard.writeText(
                                                createdTicket.ticket_code,
                                            );
                                            toast.success(
                                                'Kode tiket disalin.',
                                            );
                                        }}
                                    >
                                        <Copy className="size-3.5" />
                                        Salin Tiket
                                    </Button>
                                    <Button
                                        type="button"
                                        size="sm"
                                        className="h-8 gap-1.5 rounded-lg text-xs"
                                        onClick={() => {
                                            setActiveTab('track');
                                            void runTrack(
                                                createdTicket.whatsapp_number,
                                            );
                                        }}
                                    >
                                        <Search className="size-3.5" />
                                        Lihat Riwayat Saya
                                    </Button>
                                </div>
                            </div>
                        )}

                        {formError && (
                            <div className="flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-semibold text-rose-700">
                                <AlertTriangle className="size-4 shrink-0" />
                                <span>{formError}</span>
                            </div>
                        )}

                        <form
                            onSubmit={handleSubmitConsultation}
                            className="space-y-4"
                        >
                            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                                <div className="space-y-1.5">
                                    <Label className="text-xs font-semibold">
                                        Nama Lengkap{' '}
                                        <span className="text-rose-500">*</span>
                                    </Label>
                                    <Input
                                        value={reporterName}
                                        onChange={(e) =>
                                            setReporterName(e.target.value)
                                        }
                                        placeholder="Contoh: Ahmad Suryadi"
                                        className="h-10 rounded-xl text-xs"
                                        required
                                    />
                                </div>

                                <div className="space-y-1.5">
                                    <Label className="text-xs font-semibold">
                                        Nomor WhatsApp Aktif{' '}
                                        <span className="text-rose-500">*</span>
                                    </Label>
                                    <Input
                                        type="tel"
                                        value={whatsappNumber}
                                        onChange={(e) =>
                                            setWhatsappNumber(e.target.value)
                                        }
                                        placeholder="081234567890"
                                        className="h-10 rounded-xl font-mono text-xs"
                                        required
                                    />
                                    <p className="text-[11px] text-slate-500">
                                        Digunakan untuk melacak jawaban &amp;
                                        riwayat pertanyaan Anda.
                                    </p>
                                </div>
                            </div>

                            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                                <div className="space-y-1.5">
                                    <Label className="text-xs font-semibold">
                                        Kecamatan{' '}
                                        <span className="text-rose-500">*</span>
                                    </Label>
                                    <select
                                        value={kecamatan}
                                        onChange={(e) => {
                                            const next = e.target.value;
                                            setKecamatan(next);
                                            setDesa(
                                                villagesByKecamatan[next]?.[0]
                                                    ?.desa ?? '',
                                            );
                                        }}
                                        className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3 text-xs font-medium text-slate-800 focus:border-primary focus:bg-white focus:outline-none dark:border-border dark:bg-secondary dark:text-foreground"
                                        required
                                    >
                                        {kecamatanList.map((k) => (
                                            <option key={k} value={k}>
                                                Kec. {k}
                                            </option>
                                        ))}
                                    </select>
                                </div>

                                <div className="space-y-1.5">
                                    <Label className="text-xs font-semibold">
                                        Desa / Kelurahan{' '}
                                        <span className="text-rose-500">*</span>
                                    </Label>
                                    <select
                                        value={desa}
                                        onChange={(e) =>
                                            setDesa(e.target.value)
                                        }
                                        className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3 text-xs font-medium text-slate-800 focus:border-primary focus:bg-white focus:outline-none dark:border-border dark:bg-secondary dark:text-foreground"
                                        required
                                    >
                                        {availableDesa.map((v) => (
                                            <option key={v.desa} value={v.desa}>
                                                {v.desa}
                                            </option>
                                        ))}
                                    </select>
                                </div>
                            </div>

                            <div className="grid grid-cols-1 gap-4 sm:grid-cols-12">
                                <div className="space-y-1.5 sm:col-span-6">
                                    <Label className="text-xs font-semibold">
                                        Alamat Lengkap (Blok / RT / RW){' '}
                                        <span className="text-rose-500">*</span>
                                    </Label>
                                    <Input
                                        value={address}
                                        onChange={(e) =>
                                            setAddress(e.target.value)
                                        }
                                        placeholder="Contoh: Blok Tengah RT 02/RW 04"
                                        className="h-10 rounded-xl text-xs"
                                        required
                                    />
                                </div>

                                <div className="space-y-1.5 sm:col-span-3">
                                    <Label className="text-xs font-semibold">
                                        Jenis Hewan
                                    </Label>
                                    <select
                                        value={animalTypeId}
                                        onChange={(e) =>
                                            setAnimalTypeId(e.target.value)
                                        }
                                        className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3 text-xs font-medium text-slate-800 focus:border-primary focus:bg-white focus:outline-none dark:border-border dark:bg-secondary dark:text-foreground"
                                    >
                                        <option value="">Umum / Lainnya</option>
                                        {animalTypes.map((a) => (
                                            <option key={a.id} value={a.id}>
                                                {a.name}
                                            </option>
                                        ))}
                                    </select>
                                </div>

                                <div className="space-y-1.5 sm:col-span-3">
                                    <Label className="text-xs font-semibold">
                                        Tingkat Kondisi
                                    </Label>
                                    <select
                                        value={urgency}
                                        onChange={(e) =>
                                            setUrgency(
                                                e.target.value as
                                                    | 'normal'
                                                    | 'darurat',
                                            )
                                        }
                                        className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3 text-xs font-medium text-slate-800 focus:border-primary focus:bg-white focus:outline-none dark:border-border dark:bg-secondary dark:text-foreground"
                                    >
                                        <option value="normal">
                                            Konsultasi Biasa
                                        </option>
                                        <option value="darurat">
                                            Darurat / Mendesak
                                        </option>
                                    </select>
                                </div>
                            </div>

                            <div className="space-y-1.5">
                                <Label className="text-xs font-semibold">
                                    Detail Pertanyaan / Keluhan Hewan{' '}
                                    <span className="text-rose-500">*</span>
                                </Label>
                                <textarea
                                    rows={4}
                                    value={question}
                                    onChange={(e) =>
                                        setQuestion(e.target.value)
                                    }
                                    placeholder="Jelaskan gejala yang terlihat, sudah berapa hari sakit, nafsu makan, kondisi kotoran, atau obat yang sudah pernah diberikan..."
                                    className="w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 text-xs leading-relaxed text-slate-800 focus:border-primary focus:bg-white focus:outline-none dark:border-border dark:bg-secondary dark:text-foreground"
                                    required
                                    minLength={10}
                                />
                            </div>

                            {/* Multi-Image Upload */}
                            <div className="space-y-2">
                                <Label className="text-xs font-semibold">
                                    Upload Foto Hewan / Gejala (Opsional, maks.
                                    4 gambar)
                                </Label>
                                <div className="flex flex-wrap items-center gap-3">
                                    {photoPreviews.map((url, idx) => (
                                        <div
                                            key={`${url}-${idx}`}
                                            className="relative size-20 overflow-hidden rounded-xl border border-slate-200"
                                        >
                                            <img
                                                src={url}
                                                alt={`Foto ${idx + 1}`}
                                                className="size-full object-cover"
                                            />
                                            <button
                                                type="button"
                                                onClick={() =>
                                                    removePhotoAt(idx)
                                                }
                                                className="absolute top-1 right-1 flex size-5 cursor-pointer items-center justify-center rounded-full bg-rose-600 text-white shadow-xs"
                                                aria-label="Hapus foto"
                                            >
                                                <X className="size-3" />
                                            </button>
                                        </div>
                                    ))}

                                    {photoFiles.length < 4 && (
                                        <label className="flex h-20 w-36 cursor-pointer flex-col items-center justify-center gap-1 rounded-xl border border-dashed border-slate-300 bg-slate-50 px-3 text-center text-[11px] font-semibold text-slate-600 transition hover:border-primary hover:bg-[#EAF4FF]/40 dark:border-border dark:bg-secondary/40 dark:text-slate-300">
                                            <ImagePlus className="size-5 text-primary" />
                                            <span>Tambah Foto</span>
                                            <input
                                                type="file"
                                                accept=".jpg,.jpeg,.png,.webp"
                                                multiple
                                                onChange={handlePhotosSelected}
                                                className="hidden"
                                            />
                                        </label>
                                    )}
                                </div>
                            </div>

                            {/* Hidden Honeypot Anti-Bot Field */}
                            <div
                                className="pointer-events-none absolute -left-[9999px] h-0 w-0 overflow-hidden opacity-0"
                                aria-hidden="true"
                            >
                                <input
                                    type="text"
                                    name="website_hp"
                                    tabIndex={-1}
                                    autoComplete="off"
                                    value={honeypot}
                                    onChange={(e) =>
                                        setHoneypot(e.target.value)
                                    }
                                />
                            </div>

                            {/* Server-Side Math Captcha Verification Box */}
                            <div className="flex flex-col justify-between gap-3 rounded-2xl border border-blue-200/80 bg-[#EAF4FF]/55 p-4 sm:flex-row sm:items-center dark:border-primary/30 dark:bg-primary/15">
                                <div className="flex items-center gap-3">
                                    <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-primary text-white shadow-xs">
                                        <ShieldCheck className="size-4.5" />
                                    </span>
                                    <div>
                                        <p className="text-xs font-bold text-[#0F172A] dark:text-white">
                                            Verifikasi Keamanan (Anti-Spam)
                                        </p>
                                        <p className="text-[11px] text-slate-600 dark:text-slate-300">
                                            Jawab hitungan singkat berikut untuk
                                            mengirim pertanyaan:
                                        </p>
                                    </div>
                                </div>

                                <div className="flex flex-wrap items-center gap-2">
                                    <div className="inline-flex h-10 items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 font-mono text-sm font-extrabold tracking-wide text-[#0B3B68] select-none dark:border-border dark:bg-card dark:text-sky-300">
                                        <span>{captchaQuestion}</span>
                                        <button
                                            type="button"
                                            onClick={handleRefreshCaptcha}
                                            disabled={captchaRefreshing}
                                            title="Ganti soal keamanan"
                                            className="cursor-pointer rounded-md p-1 text-slate-400 transition hover:bg-slate-100 hover:text-primary"
                                        >
                                            <RotateCcw
                                                className={`size-3.5 ${captchaRefreshing ? 'animate-spin' : ''}`}
                                            />
                                        </button>
                                    </div>
                                    <Input
                                        type="number"
                                        inputMode="numeric"
                                        value={captchaAnswer}
                                        onChange={(e) =>
                                            setCaptchaAnswer(e.target.value)
                                        }
                                        placeholder="Jawaban"
                                        className="h-10 w-28 rounded-xl bg-white text-center font-mono text-sm font-bold"
                                        required
                                    />
                                </div>
                            </div>

                            <div className="flex justify-end border-t border-slate-100 pt-4 dark:border-border">
                                <Button
                                    type="submit"
                                    disabled={submitting}
                                    className="h-10 gap-2 rounded-xl px-6 text-xs font-bold"
                                >
                                    {submitting ? (
                                        <Spinner className="size-4" />
                                    ) : (
                                        <Send className="size-4" />
                                    )}
                                    {submitting
                                        ? 'Mengirim Pertanyaan...'
                                        : 'Kirim ke Dokter Hewan'}
                                </Button>
                            </div>
                        </form>
                    </div>
                )}

                {/* ==================== TAB 2: LACAK & RIWAYAT VIA WA ==================== */}
                {activeTab === 'track' && (
                    <div className="space-y-5">
                        <form
                            onSubmit={handleTrackSubmit}
                            className="flex flex-col gap-3 rounded-2xl border border-blue-200/70 bg-[#EAF4FF]/50 p-4 sm:flex-row sm:items-end dark:border-primary/30 dark:bg-primary/15"
                        >
                            <div className="flex-1 space-y-1.5">
                                <Label className="text-xs font-bold text-[#0F172A] dark:text-white">
                                    Masukkan Nomor WhatsApp Anda
                                </Label>
                                <Input
                                    type="tel"
                                    value={trackWa}
                                    onChange={(e) => setTrackWa(e.target.value)}
                                    placeholder="Contoh: 081234567890"
                                    className="h-10 rounded-xl bg-white font-mono text-xs"
                                    required
                                />
                            </div>
                            <Button
                                type="submit"
                                disabled={tracking}
                                className="h-10 gap-2 rounded-xl px-5 text-xs font-bold"
                            >
                                {tracking ? (
                                    <Spinner className="size-4" />
                                ) : (
                                    <Search className="size-4" />
                                )}
                                Lacak Riwayat Pertanyaan
                            </Button>
                        </form>

                        {trackError && (
                            <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-semibold text-rose-700">
                                {trackError}
                            </div>
                        )}

                        {trackedItems !== null && trackedItems.length === 0 && (
                            <div className="rounded-2xl border border-slate-200 bg-slate-50 px-5 py-8 text-center text-xs text-slate-500">
                                Belum ditemukan riwayat konsultasi untuk nomor
                                WhatsApp tersebut. Pastikan nomor yang
                                dimasukkan sama dengan saat mengirim pertanyaan.
                            </div>
                        )}

                        {trackedItems !== null && trackedItems.length > 0 && (
                            <div className="space-y-4">
                                <div className="flex items-center justify-between">
                                    <p className="text-xs font-bold text-slate-700 dark:text-slate-200">
                                        Ditemukan {trackedItems.length} riwayat
                                        konsultasi
                                    </p>
                                </div>

                                {trackedItems.map((item) => (
                                    <div
                                        key={item.id}
                                        className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs dark:border-border dark:bg-card"
                                    >
                                        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-2.5 dark:border-border">
                                            <div className="flex flex-wrap items-center gap-2">
                                                <code className="rounded-md bg-slate-100 px-2 py-0.5 font-mono text-[11px] font-bold text-[#0B3B68] dark:bg-secondary dark:text-sky-300">
                                                    {item.ticket_code}
                                                </code>
                                                <Badge
                                                    variant={
                                                        item.status ===
                                                        'pending'
                                                            ? 'warning'
                                                            : 'success'
                                                    }
                                                    className="gap-1 text-[10px]"
                                                >
                                                    {item.status ===
                                                    'pending' ? (
                                                        <>
                                                            <Clock className="size-3" />
                                                            Menunggu Jawaban
                                                            Dokter
                                                        </>
                                                    ) : (
                                                        <>
                                                            <CheckCircle2 className="size-3" />
                                                            Sudah Dijawab Dokter
                                                        </>
                                                    )}
                                                </Badge>
                                                {item.urgency === 'darurat' && (
                                                    <Badge
                                                        variant="destructive"
                                                        className="text-[10px]"
                                                    >
                                                        Darurat
                                                    </Badge>
                                                )}
                                            </div>
                                            <span className="text-[11px] text-slate-500">
                                                {item.created_at}
                                            </span>
                                        </div>

                                        <div className="text-xs text-slate-600 dark:text-slate-300">
                                            <p className="mb-1 text-[11px] font-semibold text-slate-500">
                                                {item.reporter_name} • Desa{' '}
                                                {item.desa}, Kec.{' '}
                                                {item.kecamatan} • Hewan:{' '}
                                                <strong className="text-slate-700 dark:text-slate-200">
                                                    {item.animal_name}
                                                </strong>
                                            </p>
                                            <p className="whitespace-pre-line leading-relaxed text-[#0F172A] dark:text-foreground">
                                                {item.question}
                                            </p>
                                        </div>

                                        {item.photo_urls.length > 0 && (
                                            <div className="flex flex-wrap gap-2">
                                                {item.photo_urls.map(
                                                    (url, i) => (
                                                        <button
                                                            key={`${url}-${i}`}
                                                            type="button"
                                                            onClick={() =>
                                                                setLightboxUrl(
                                                                    url,
                                                                )
                                                            }
                                                            className="size-16 cursor-pointer overflow-hidden rounded-xl border border-slate-200 transition hover:opacity-85"
                                                        >
                                                            <img
                                                                src={url}
                                                                alt={`Lampiran ${i + 1}`}
                                                                className="size-full object-cover"
                                                            />
                                                        </button>
                                                    ),
                                                )}
                                            </div>
                                        )}

                                        {item.answer ? (
                                            <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-3.5 dark:border-emerald-500/30 dark:bg-emerald-950/30">
                                                <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2">
                                                    <span className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-800 dark:text-emerald-300">
                                                        <Stethoscope className="size-3.5" />
                                                        Jawaban{' '}
                                                        {item.vet_name ||
                                                            'Dokter Hewan DKPP Indramayu'}
                                                    </span>
                                                    {item.answered_at && (
                                                        <span className="text-[10px] text-emerald-700/80 dark:text-emerald-300/80">
                                                            {item.answered_at}
                                                        </span>
                                                    )}
                                                </div>
                                                <p className="whitespace-pre-line text-xs leading-relaxed text-emerald-950 dark:text-emerald-100">
                                                    {item.answer}
                                                </p>
                                            </div>
                                        ) : (
                                            <div className="rounded-xl border border-amber-200/80 bg-amber-50/60 px-3.5 py-2.5 text-[11px] text-amber-800">
                                                Pertanyaan Anda sedang dalam
                                                antrean untuk ditinjau oleh
                                                Dokter Hewan DKPP Kab.
                                                Indramayu.
                                            </div>
                                        )}
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>
                )}
            </div>

            {/* Lightbox Preview */}
            <Dialog
                open={Boolean(lightboxUrl)}
                onOpenChange={(open) => !open && setLightboxUrl(null)}
            >
                <DialogContent className="max-w-2xl rounded-2xl p-3">
                    <DialogHeader className="sr-only">
                        <DialogTitle>Pratinjau Foto</DialogTitle>
                    </DialogHeader>
                    {lightboxUrl && (
                        <img
                            src={lightboxUrl}
                            alt="Pratinjau foto lampiran"
                            className="max-h-[78vh] w-full rounded-xl object-contain"
                        />
                    )}
                </DialogContent>
            </Dialog>
        </section>
    );
}
