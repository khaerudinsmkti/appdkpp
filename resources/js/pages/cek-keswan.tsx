import { Head } from '@inertiajs/react';
import {
    Activity,
    AlertTriangle,
    ArrowRight,
    BookOpen,
    Camera,
    CheckCircle2,
    ChevronLeft,
    ChevronRight,
    HeartPulse,
    MessageSquareHeart,
    Pill,
    RotateCcw,
    ShieldAlert,
    ShieldCheck,
    Sparkles,
    Stethoscope,
    Upload,
    X,
} from 'lucide-react';
import { type ChangeEvent, useMemo, useRef, useState } from 'react';
import {
    type ConsultationPrefill,
    KeswanConsultationSection,
} from '@/components/keswan-consultation-section';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import { Spinner } from '@/components/ui/spinner';
import PublicLayout from '@/layouts/public-layout';

interface AnimalTypeItem {
    id: number;
    slug: string;
    name: string;
    category: string;
    description: string | null;
    icon: string;
    image_url?: string | null;
}

interface SymptomItem {
    id: number;
    code: string;
    name: string;
    category: 'fisik' | 'kotoran' | 'perilaku' | 'nafsu_makan' | string;
    description: string | null;
    visual_color: string | null;
    visual_hint: string | null;
}

interface ArticleItem {
    id: number;
    slug: string;
    title: string;
    category: string;
    excerpt: string;
    image_url?: string | null;
    content: string;
    author_name: string;
    published_at: string;
}

interface MedicineResult {
    id: number;
    name: string;
    active_ingredient: string | null;
    category: string;
    dosage_note: string;
    requires_vet_prescription: boolean;
    note: string | null;
    priority: number;
}

interface DiseaseMatchResult {
    id: number;
    name: string;
    severity: 'ringan' | 'sedang' | 'darurat' | string;
    is_contagious: boolean;
    confidence: number;
    description: string;
    first_aid: string;
    prevention: string | null;
    matched_symptoms: Array<{
        id: number;
        name: string;
        category: string;
        is_primary: boolean;
    }>;
    matched_count: number;
    total_disease_symptoms: number;
    medicines: MedicineResult[];
}

interface DiagnosisResponse {
    animal: {
        id: number;
        name: string;
        category: string;
    };
    selected_symptoms: Array<{
        id: number;
        code: string;
        name: string;
        category: string;
    }>;
    symptom_medicines?: Array<
        MedicineResult & { symptom_name?: string }
    >;
    results: DiseaseMatchResult[];
    checked_at: string;
}

interface PhotoAnalysisResponse {
    mode: 'hybrid_ai' | 'visual_picker_fallback' | string;
    ai_available: boolean;
    detected_symptom_ids: number[];
    detected_codes: string[];
    visual_summary: string;
    message: string;
}

interface CekKeswanProps {
    animalTypes: AnimalTypeItem[];
    symptoms: SymptomItem[];
    articles: ArticleItem[];
    kecamatanList: string[];
    villagesByKecamatan: Record<string, Array<{ desa: string; luas_ha: number }>>;
    initialCaptchaQuestion: string;
    aiEnabled: boolean;
    stats: {
        totalAnimals: number;
        totalDiseases: number;
        totalMedicines: number;
        totalChecks: number;
        totalConsultations?: number;
    };
}

const ARTICLE_CATEGORY_LABELS: Record<string, string> = {
    ALL: 'Semua',
    edukasi: 'Edukasi',
    pencegahan: 'Pencegahan',
    wabah: 'Kewaspadaan Wabah',
    nutrisi: 'Obat & Nutrisi',
};

const SEVERITY_BADGE: Record<
    string,
    { label: string; variant: 'destructive' | 'warning' | 'success' }
> = {
    darurat: { label: 'Darurat / Segera Tangani', variant: 'destructive' },
    sedang: { label: 'Perlu Perhatian', variant: 'warning' },
    ringan: { label: 'Ringan', variant: 'success' },
};

export default function CekKeswan({
    animalTypes,
    symptoms,
    articles,
    kecamatanList,
    villagesByKecamatan,
    initialCaptchaQuestion,
    aiEnabled,
    stats,
}: CekKeswanProps) {
    const [consultationPrefill, setConsultationPrefill] =
        useState<ConsultationPrefill | null>(null);
    // Article filter & reader modal
    const [articleCategory, setArticleCategory] = useState<string>('ALL');
    const [activeArticle, setActiveArticle] = useState<ArticleItem | null>(
        null,
    );

    // Diagnosis Wizard Dialog state
    const [wizardOpen, setWizardOpen] = useState<boolean>(false);
    const [step, setStep] = useState<1 | 2 | 3 | 4>(1);
    const [selectedAnimalId, setSelectedAnimalId] = useState<number | null>(
        animalTypes[0]?.id ?? null,
    );
    const [selectedSymptomIds, setSelectedSymptomIds] = useState<number[]>([]);

    // Stool Photo Hybrid AI state
    const photoInputRef = useRef<HTMLInputElement | null>(null);
    const [photoPreviewUrl, setPhotoPreviewUrl] = useState<string | null>(null);
    const [photoAnalyzing, setPhotoAnalyzing] = useState<boolean>(false);
    const [photoAnalysis, setPhotoAnalysis] =
        useState<PhotoAnalysisResponse | null>(null);
    const [photoError, setPhotoError] = useState<string | null>(null);

    // Diagnosis execution state
    const [diagnosing, setDiagnosing] = useState<boolean>(false);
    const [diagnosisError, setDiagnosisError] = useState<string | null>(null);
    const [diagnosisResult, setDiagnosisResult] =
        useState<DiagnosisResponse | null>(null);

    const physicalSymptoms = useMemo(
        () => symptoms.filter((s) => s.category !== 'kotoran'),
        [symptoms],
    );

    const stoolSymptoms = useMemo(
        () => symptoms.filter((s) => s.category === 'kotoran'),
        [symptoms],
    );

    const filteredArticles = useMemo(() => {
        if (articleCategory === 'ALL') return articles;
        return articles.filter((a) => a.category === articleCategory);
    }, [articles, articleCategory]);

    const selectedAnimal = useMemo(
        () => animalTypes.find((a) => a.id === selectedAnimalId) ?? null,
        [animalTypes, selectedAnimalId],
    );

    const toggleSymptom = (id: number) => {
        setSelectedSymptomIds((prev) =>
            prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
        );
    };

    const resetWizard = (initialStep: 1 | 3 = 1) => {
        setStep(initialStep);
        setSelectedSymptomIds([]);
        setPhotoPreviewUrl(null);
        setPhotoAnalysis(null);
        setPhotoError(null);
        setDiagnosisError(null);
        setDiagnosisResult(null);
        if (photoInputRef.current) {
            photoInputRef.current.value = '';
        }
    };

    const openWizard = (focusStool = false) => {
        resetWizard(1);
        if (focusStool && selectedAnimalId) {
            setStep(3);
        }
        setWizardOpen(true);
    };

    const getCsrfToken = () =>
        document
            .querySelector('meta[name="csrf-token"]')
            ?.getAttribute('content') ?? '';

    const handlePhotoUpload = async (event: ChangeEvent<HTMLInputElement>) => {
        const file = event.target.files?.[0];
        if (!file) return;

        setPhotoError(null);
        setPhotoAnalysis(null);

        if (file.size > 4 * 1024 * 1024) {
            setPhotoError('Ukuran foto maksimal 4 MB.');
            return;
        }

        const previewUrl = URL.createObjectURL(file);
        setPhotoPreviewUrl(previewUrl);
        setPhotoAnalyzing(true);

        try {
            const formData = new FormData();
            formData.append('photo', file);
            if (selectedAnimalId) {
                formData.append('animal_type_id', String(selectedAnimalId));
            }

            const response = await fetch('/cek-keswan/analyze-photo', {
                method: 'POST',
                headers: {
                    'X-CSRF-TOKEN': getCsrfToken(),
                    Accept: 'application/json',
                },
                body: formData,
            });

            if (!response.ok) {
                throw new Error('Gagal mengunggah atau menganalisis foto.');
            }

            const data = (await response.json()) as PhotoAnalysisResponse;
            setPhotoAnalysis(data);

            if (data.detected_symptom_ids.length > 0) {
                setSelectedSymptomIds((prev) =>
                    Array.from(new Set([...prev, ...data.detected_symptom_ids])),
                );
            }
        } catch (err) {
            setPhotoError(
                err instanceof Error
                    ? err.message
                    : 'Terjadi kesalahan saat menganalisis foto.',
            );
        } finally {
            setPhotoAnalyzing(false);
        }
    };

    const clearPhoto = () => {
        setPhotoPreviewUrl(null);
        setPhotoAnalysis(null);
        setPhotoError(null);
        if (photoInputRef.current) {
            photoInputRef.current.value = '';
        }
    };

    const handleRunDiagnosis = async () => {
        if (!selectedAnimalId) {
            setDiagnosisError('Silakan pilih jenis hewan terlebih dahulu.');
            return;
        }
        if (selectedSymptomIds.length === 0) {
            setDiagnosisError(
                'Pilih minimal 1 gejala fisik atau ciri kotoran hewan untuk dianalisis.',
            );
            return;
        }

        setDiagnosisError(null);
        setDiagnosing(true);

        try {
            const mode =
                photoAnalysis?.mode === 'hybrid_ai'
                    ? 'hybrid_ai'
                    : photoPreviewUrl
                      ? 'visual_picker'
                      : 'manual';

            const response = await fetch('/cek-keswan/diagnose', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'X-CSRF-TOKEN': getCsrfToken(),
                    Accept: 'application/json',
                },
                body: JSON.stringify({
                    animal_type_id: selectedAnimalId,
                    symptom_ids: selectedSymptomIds,
                    analysis_mode: mode,
                    has_stool_photo: Boolean(photoPreviewUrl),
                    ai_detected_symptom_codes:
                        photoAnalysis?.detected_codes ?? [],
                    ai_summary: photoAnalysis?.visual_summary ?? null,
                }),
            });

            if (!response.ok) {
                throw new Error('Gagal memproses analisis kondisi hewan.');
            }

            const data = (await response.json()) as DiagnosisResponse;
            setDiagnosisResult(data);
            setStep(4);
        } catch (err) {
            setDiagnosisError(
                err instanceof Error
                    ? err.message
                    : 'Terjadi kesalahan saat memproses skrining.',
            );
        } finally {
            setDiagnosing(false);
        }
    };

    return (
        <>
            <Head title="Cek Keswan — Skrining Kesehatan Hewan DKPP Indramayu" />

            <PublicLayout activeNav="keswan">
                {/* ==================== HERO BANNER ==================== */}
                <section className="relative overflow-hidden border-b border-slate-200 bg-gradient-to-br from-[#0A4785] via-[#1360B0] to-[#2574C7] py-10 text-white sm:py-12 lg:py-14">
                    <div
                        className="pointer-events-none absolute inset-0 opacity-[0.08]"
                        style={{
                            backgroundImage:
                                'radial-gradient(white 1.2px, transparent 1.2px)',
                            backgroundSize: '24px 24px',
                        }}
                    />

                    <div className="relative mx-auto max-w-[1280px] px-4 sm:px-6">
                        <div className="grid grid-cols-1 items-center gap-8 lg:grid-cols-12 lg:gap-10">
                            {/* Left Hero Content */}
                            <div className="space-y-5 lg:col-span-7">
                                <div className="inline-flex flex-wrap items-center gap-2 rounded-full border border-white/25 bg-white/15 px-3.5 py-1 text-xs font-medium text-blue-50 backdrop-blur-sm">
                                    <span className="relative flex size-2">
                                        <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[#F59E0B] opacity-75" />
                                        <span className="relative inline-flex size-2 rounded-full bg-[#F59E0B]" />
                                    </span>
                                    <span className="font-bold tracking-wide text-white">
                                        DKPP KAB. INDRAMAYU
                                    </span>
                                    <span className="text-white/40">|</span>
                                    <span className="text-blue-100">
                                        Bidang Peternakan &amp; Kesehatan Hewan
                                    </span>
                                </div>

                                <div className="space-y-3">
                                    <h1 className="text-2xl font-extrabold tracking-tight text-white sm:text-3xl lg:text-4xl lg:leading-[1.18]">
                                        Layanan Cek Keswan &amp; Skrining
                                        Penyakit Hewan{' '}
                                        <span className="text-sky-200">
                                            Berbasis Database Veteriner
                                        </span>
                                    </h1>
                                    <p className="prose-measure text-sm leading-relaxed text-blue-100/90 sm:text-base">
                                        Periksa kondisi awal ternak dan hewan
                                        peliharaan Anda secara mandiri melalui
                                        pertanyaan gejala fisik,{' '}
                                        <strong className="text-white">
                                            Visual Picker kondisi kotoran
                                        </strong>
                                        , serta{' '}
                                        <strong className="text-white">
                                            upload foto kotoran (Hybrid AI)
                                        </strong>{' '}
                                        untuk mendapatkan perkiraan penyakit dan
                                        saran penanganan awal.
                                    </p>
                                </div>

                                <div className="flex flex-wrap items-center gap-3 pt-1">
                                    <Button
                                        type="button"
                                        size="lg"
                                        onClick={() => openWizard(false)}
                                        className="h-11 gap-2 rounded-xl bg-[#F59E0B] px-5 font-bold text-slate-900 shadow-md hover:bg-amber-400"
                                    >
                                        <Stethoscope className="size-4.5" />
                                        <span>Mulai Cek Kondisi Hewan</span>
                                    </Button>

                                    <Button
                                        type="button"
                                        variant="outline"
                                        size="lg"
                                        onClick={() => openWizard(true)}
                                        className="h-11 gap-2 rounded-xl border-white/25 bg-white/15 px-5 font-semibold text-white hover:border-white/40 hover:bg-white/25 hover:text-white"
                                    >
                                        <Camera className="size-4 text-sky-200" />
                                        <span>Upload Foto Kotoran</span>
                                    </Button>
                                </div>
                            </div>

                            {/* Right Hero Floating White Card */}
                            <div className="lg:col-span-5">
                                <div className="rounded-2xl border border-white/20 bg-white p-5 text-[#1E293B] shadow-2xl dark:border-border dark:bg-card dark:text-foreground">
                                    <div className="flex items-center justify-between border-b border-slate-200 pb-3.5 dark:border-border">
                                        <div className="flex items-center gap-2.5">
                                            <div className="flex size-9 items-center justify-center rounded-xl bg-[#EAF4FF] text-primary">
                                                <HeartPulse className="size-5" />
                                            </div>
                                            <div>
                                                <h3 className="text-sm font-bold text-[#0F172A] dark:text-foreground">
                                                    Basis Pengetahuan Keswan
                                                </h3>
                                                <p className="text-[11px] text-slate-500">
                                                    Hybrid AI + Visual Picker
                                                    Database
                                                </p>
                                            </div>
                                        </div>
                                        <Badge variant="success" className="text-[10px]">
                                            AKTIF
                                        </Badge>
                                    </div>

                                    <div className="mt-4 grid grid-cols-2 gap-3">
                                        <div className="rounded-xl border border-cyan-200/70 bg-[#E2F7FC]/60 p-3 dark:border-cyan-500/25 dark:bg-cyan-950/30">
                                            <p className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                                                Jenis Hewan
                                            </p>
                                            <p className="mt-1 text-xl font-extrabold text-[#0F172A] dark:text-white">
                                                {stats.totalAnimals}
                                            </p>
                                        </div>
                                        <div className="rounded-xl border border-blue-200/70 bg-[#EAF4FF]/70 p-3 dark:border-primary/25 dark:bg-primary/15">
                                            <p className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                                                Data Penyakit
                                            </p>
                                            <p className="mt-1 text-xl font-extrabold text-[#0F172A] dark:text-white">
                                                {stats.totalDiseases}
                                            </p>
                                        </div>
                                        <div className="rounded-xl border border-amber-200/80 bg-[#FEF6D8]/70 p-3 dark:border-amber-500/25 dark:bg-amber-950/30">
                                            <p className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                                                Referensi Obat
                                            </p>
                                            <p className="mt-1 text-xl font-extrabold text-[#0F172A] dark:text-white">
                                                {stats.totalMedicines}
                                            </p>
                                        </div>
                                        <div className="rounded-xl border border-emerald-200/70 bg-emerald-50/70 p-3 dark:border-emerald-500/25 dark:bg-emerald-950/30">
                                            <p className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                                                Total Skrining
                                            </p>
                                            <p className="mt-1 text-xl font-extrabold text-[#0F172A] dark:text-white">
                                                {stats.totalChecks}
                                            </p>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
                </section>

                {/* ==================== MAIN CONTENT ==================== */}
                <main className="mx-auto max-w-[1280px] space-y-6 px-4 py-6 sm:px-6 md:py-8">
                    {/* SECTION 1: INTERACTIVE CHECK CARDS (CYAN & AMBER) */}
                    <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-border dark:bg-card">
                        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-5 py-4 dark:border-border">
                            <div className="flex items-center gap-2.5">
                                <span className="size-2 rounded-full bg-primary" />
                                <h2 className="text-base font-bold text-[#1E293B] sm:text-lg dark:text-foreground">
                                    Cek Kondisi Hewan Peliharaan &amp; Ternak
                                </h2>
                            </div>
                            <Badge variant="default" className="gap-1.5">
                                <Sparkles className="size-3" />
                                {aiEnabled
                                    ? 'Hybrid Vision AI + Visual Picker Aktif'
                                    : 'Visual Picker + Upload Foto Aktif'}
                            </Badge>
                        </div>

                        <div className="grid grid-cols-1 gap-5 p-5 lg:grid-cols-2">
                            {/* Cyan Card: Skrining Gejala Lengkap */}
                            <div className="flex flex-col justify-between rounded-2xl border border-cyan-200/70 bg-gradient-to-br from-[#E2F7FC] via-[#EDF9FD] to-[#F7FCFE] p-5 dark:border-cyan-500/25 dark:from-cyan-950/45 dark:via-cyan-950/25 dark:to-slate-900/50">
                                <div>
                                    <div className="flex items-start justify-between gap-4">
                                        <div>
                                            <p className="text-xs font-bold tracking-wider text-[#0E8A9E] uppercase dark:text-cyan-300">
                                                Skrining Terpandu
                                            </p>
                                            <h3 className="mt-1.5 text-lg font-extrabold text-[#0F172A] dark:text-white">
                                                Cek Kondisi Fisik &amp; Gejala
                                                Hewan
                                            </h3>
                                        </div>
                                        <div className="flex size-12 shrink-0 items-center justify-center rounded-2xl border border-cyan-400/25 bg-cyan-500/15 text-[#0E8A9E] dark:text-cyan-300">
                                            <Stethoscope
                                                className="size-6"
                                                strokeWidth={1.75}
                                            />
                                        </div>
                                    </div>
                                    <p className="mt-3 text-xs leading-relaxed text-slate-600 sm:text-sm dark:text-slate-300">
                                        Pilih jenis hewan (Sapi, Kambing/Domba,
                                        Unggas, atau Kucing/Anjing), tandai
                                        gejala fisik, nafsu makan, perilaku,
                                        serta kondisi kotoran untuk mendapatkan
                                        perkiraan penyakit dan saran jenis obat
                                        dari database DKPP.
                                    </p>
                                </div>

                                <div className="mt-5 flex items-center justify-between border-t border-cyan-200/60 pt-4 dark:border-cyan-500/20">
                                    <Button
                                        type="button"
                                        onClick={() => openWizard(false)}
                                        className="gap-2 rounded-xl bg-[#0E8A9E] text-white hover:bg-[#0B7385]"
                                    >
                                        <span>Buka Form Cek Hewan</span>
                                        <ArrowRight className="size-4" />
                                    </Button>
                                    <span className="text-xs font-semibold text-[#0E8A9E] dark:text-cyan-300">
                                        4 Langkah Cepat
                                    </span>
                                </div>
                            </div>

                            {/* Amber Card: Upload Foto Kotoran (Hybrid AI + Visual Picker) */}
                            <div className="flex flex-col justify-between rounded-2xl border border-amber-200/80 bg-gradient-to-br from-[#FEF6D8] via-[#FEF9E7] to-[#FFFDF5] p-5 dark:border-amber-500/25 dark:from-amber-950/40 dark:via-amber-950/20 dark:to-slate-900/50">
                                <div>
                                    <div className="flex items-start justify-between gap-4">
                                        <div>
                                            <p className="text-xs font-bold tracking-wider text-[#A16207] uppercase dark:text-amber-300">
                                                Hybrid AI + Visual Picker
                                            </p>
                                            <h3 className="mt-1.5 text-lg font-extrabold text-[#0F172A] dark:text-white">
                                                Deteksi dari Foto &amp; Ciri
                                                Kotoran
                                            </h3>
                                        </div>
                                        <div className="flex size-12 shrink-0 items-center justify-center rounded-2xl border border-amber-400/30 bg-amber-500/15 text-[#A16207] dark:text-amber-300">
                                            <Camera
                                                className="size-6"
                                                strokeWidth={1.75}
                                            />
                                        </div>
                                    </div>
                                    <p className="mt-3 text-xs leading-relaxed text-slate-600 sm:text-sm dark:text-slate-300">
                                        Unggah foto kotoran hewan untuk
                                        pembacaan ciri visual secara otomatis
                                        (warna, lendir, darah, cacing, busa)
                                        yang langsung dicocokkan dengan Visual
                                        Picker &amp; database penyakit serta
                                        obat DKPP.
                                    </p>
                                </div>

                                <div className="mt-5 flex items-center justify-between border-t border-amber-200/60 pt-4 dark:border-amber-500/20">
                                    <Button
                                        type="button"
                                        onClick={() => openWizard(true)}
                                        className="gap-2 rounded-xl bg-[#A16207] text-white hover:bg-[#854D0E]"
                                    >
                                        <Upload className="size-4" />
                                        <span>Upload &amp; Cek Kotoran</span>
                                    </Button>
                                    <span className="text-xs font-semibold text-[#A16207] dark:text-amber-300">
                                        JPG / PNG / WEBP
                                    </span>
                                </div>
                            </div>
                        </div>
                    </section>

                    {/* SECTION 2: BERITA & EDUKASI KESEHATAN HEWAN */}
                    <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-border dark:bg-card">
                        <div className="flex flex-col justify-between gap-3 border-b border-slate-200 px-5 py-4 sm:flex-row sm:items-center dark:border-border">
                            <div className="flex items-center gap-2.5">
                                <span className="size-2 rounded-full bg-primary" />
                                <BookOpen className="size-4 text-primary" />
                                <h2 className="text-base font-bold text-[#1E293B] sm:text-lg dark:text-foreground">
                                    Berita &amp; Edukasi Kesehatan Hewan
                                </h2>
                            </div>

                            <div className="flex flex-wrap items-center gap-1.5">
                                {Object.entries(ARTICLE_CATEGORY_LABELS).map(
                                    ([key, label]) => (
                                        <button
                                            key={key}
                                            type="button"
                                            onClick={() =>
                                                setArticleCategory(key)
                                            }
                                            className={`cursor-pointer rounded-full border px-3 py-1 text-xs font-semibold transition ${
                                                articleCategory === key
                                                    ? 'border-blue-200 bg-[#EAF4FF] text-primary dark:border-primary/40 dark:bg-primary/20'
                                                    : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50 dark:border-border dark:bg-card dark:text-muted-foreground'
                                            }`}
                                        >
                                            {label}
                                        </button>
                                    ),
                                )}
                            </div>
                        </div>

                        <div className="grid grid-cols-1 gap-4 p-5 lg:grid-cols-2">
                            {filteredArticles.map((article) => (
                                <article
                                    key={article.id}
                                    className="flex flex-col overflow-hidden rounded-2xl border border-slate-200 bg-slate-50/50 transition hover:border-blue-200 hover:bg-[#EAF4FF]/30 sm:flex-row dark:border-border dark:bg-secondary/30"
                                >
                                    {article.image_url && (
                                        <div className="h-44 w-full shrink-0 overflow-hidden border-b border-slate-200/80 bg-slate-100 sm:h-auto sm:w-44 sm:border-r sm:border-b-0 md:w-48 dark:border-border">
                                            <img
                                                src={article.image_url}
                                                alt={article.title}
                                                className="h-full w-full object-cover"
                                            />
                                        </div>
                                    )}
                                    <div className="flex min-w-0 flex-1 flex-col justify-between p-4 sm:p-5">
                                        <div className="space-y-2.5">
                                            <div className="flex items-center justify-between gap-2">
                                                <Badge
                                                    variant={
                                                        article.category ===
                                                        'wabah'
                                                            ? 'destructive'
                                                            : article.category ===
                                                                'pencegahan'
                                                              ? 'success'
                                                              : 'default'
                                                    }
                                                    className="text-[10px] uppercase"
                                                >
                                                    {ARTICLE_CATEGORY_LABELS[
                                                        article.category
                                                    ] ?? article.category}
                                                </Badge>
                                                <span className="font-mono text-[11px] text-slate-500">
                                                    {article.published_at}
                                                </span>
                                            </div>

                                            <h3 className="text-base leading-snug font-bold text-[#0F172A] dark:text-foreground">
                                                {article.title}
                                            </h3>

                                            <p className="text-xs leading-relaxed text-slate-600 sm:text-sm dark:text-muted-foreground">
                                                {article.excerpt}
                                            </p>
                                        </div>

                                        <div className="mt-4 flex items-center justify-between border-t border-slate-200/80 pt-3 dark:border-border">
                                            <span className="text-[11px] font-medium text-slate-500">
                                                {article.author_name}
                                            </span>
                                            <button
                                                type="button"
                                                onClick={() =>
                                                    setActiveArticle(article)
                                                }
                                                className="inline-flex cursor-pointer items-center gap-1 text-xs font-bold text-primary hover:underline"
                                            >
                                                <span>Baca selengkapnya</span>
                                                <ChevronRight className="size-3.5" />
                                            </button>
                                        </div>
                                    </div>
                                </article>
                            ))}
                        </div>
                    </section>

                    {/* ==================== KONSULTASI DOKTER HEWAN & LACAK WA ==================== */}
                    <KeswanConsultationSection
                        animalTypes={animalTypes}
                        kecamatanList={kecamatanList}
                        villagesByKecamatan={villagesByKecamatan}
                        initialCaptchaQuestion={initialCaptchaQuestion}
                        prefill={consultationPrefill}
                        onPrefillConsumed={() => setConsultationPrefill(null)}
                    />
                </main>
            </PublicLayout>

            {/* ==================== DIALOG: ARTICLE READER ==================== */}
            <Dialog
                open={Boolean(activeArticle)}
                onOpenChange={(open) => !open && setActiveArticle(null)}
            >
                <DialogContent className="max-h-[85vh] max-w-2xl overflow-y-auto rounded-2xl">
                    {activeArticle && (
                        <>
                            <DialogHeader className="space-y-2 text-left">
                                <div className="flex items-center gap-2">
                                    <Badge variant="default" className="text-[10px] uppercase">
                                        {ARTICLE_CATEGORY_LABELS[
                                            activeArticle.category
                                        ] ?? activeArticle.category}
                                    </Badge>
                                    <span className="font-mono text-xs text-slate-500">
                                        {activeArticle.published_at}
                                    </span>
                                </div>
                                <DialogTitle className="text-lg leading-snug font-bold text-[#0F172A] dark:text-foreground">
                                    {activeArticle.title}
                                </DialogTitle>
                                <DialogDescription className="text-xs">
                                    Oleh: {activeArticle.author_name}
                                </DialogDescription>
                            </DialogHeader>
                            {activeArticle.image_url && (
                                <img
                                    src={activeArticle.image_url}
                                    alt={activeArticle.title}
                                    className="max-h-72 w-full rounded-xl border border-slate-200 object-cover"
                                />
                            )}
                            <div className="space-y-3 pt-2 text-sm leading-relaxed whitespace-pre-line text-slate-700 dark:text-slate-300">
                                {activeArticle.content}
                            </div>
                        </>
                    )}
                </DialogContent>
            </Dialog>

            {/* ==================== DIALOG: MULTI-STEP CEK KESWAN WIZARD ==================== */}
            <Dialog open={wizardOpen} onOpenChange={setWizardOpen}>
                <DialogContent className="max-h-[90vh] max-w-3xl overflow-y-auto rounded-2xl p-0">
                    {/* Blue Gradient Dialog Banner */}
                    <div className="bg-gradient-to-r from-[#0A4785] via-[#1360B0] to-[#4A9BE8] px-6 py-4 text-white">
                        <DialogHeader className="text-left">
                            <DialogTitle className="flex items-center gap-2 text-lg font-bold text-white">
                                <Stethoscope className="size-5" />
                                Skrining Kondisi Kesehatan Hewan
                            </DialogTitle>
                            <DialogDescription className="text-xs text-blue-100">
                                Lengkapi langkah berikut untuk mencocokkan
                                gejala fisik &amp; kotoran dengan database
                                penyakit dan saran obat DKPP.
                            </DialogDescription>
                        </DialogHeader>

                        {/* 4-Step Progress Bar */}
                        <div className="mt-4 grid grid-cols-4 gap-2">
                            {[
                                { num: 1, label: 'Jenis Hewan' },
                                { num: 2, label: 'Kondisi Fisik' },
                                { num: 3, label: 'Kotoran & Foto' },
                                { num: 4, label: 'Hasil & Obat' },
                            ].map((s) => (
                                <div
                                    key={s.num}
                                    className={`rounded-lg px-2.5 py-1.5 text-[11px] font-semibold transition ${
                                        step === s.num
                                            ? 'bg-white text-[#0B3B68] shadow-xs'
                                            : step > s.num
                                              ? 'bg-white/25 text-white'
                                              : 'bg-white/10 text-blue-100/70'
                                    }`}
                                >
                                    <span className="mr-1 font-mono">
                                        {s.num}.
                                    </span>
                                    <span className="hidden sm:inline">
                                        {s.label}
                                    </span>
                                </div>
                            ))}
                        </div>
                    </div>

                    <div className="space-y-5 p-6">
                        {/* STEP 1: JENIS HEWAN */}
                        {step === 1 && (
                            <div className="space-y-4">
                                <div>
                                    <h3 className="text-sm font-bold text-[#0F172A] dark:text-foreground">
                                        1. Pilih Jenis Hewan yang Dipelihara
                                    </h3>
                                    <p className="text-xs text-slate-500">
                                        Pilih kategori hewan agar sistem
                                        mencocokkan penyakit yang relevan.
                                    </p>
                                </div>

                                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                                    {animalTypes.map((animal) => {
                                        const active =
                                            selectedAnimalId === animal.id;
                                        return (
                                            <button
                                                key={animal.id}
                                                type="button"
                                                onClick={() =>
                                                    setSelectedAnimalId(
                                                        animal.id,
                                                    )
                                                }
                                                className={`flex cursor-pointer items-start gap-3 rounded-xl border p-4 text-left transition ${
                                                    active
                                                        ? 'border-primary bg-[#EAF4FF]/70 ring-2 ring-primary/20 dark:bg-primary/15'
                                                        : 'border-slate-200 bg-white hover:border-blue-200 hover:bg-slate-50 dark:border-border dark:bg-card'
                                                }`}
                                            >
                                                {animal.image_url ? (
                                                    <div
                                                        className={`size-14 shrink-0 overflow-hidden rounded-xl border shadow-2xs ${
                                                            active
                                                                ? 'border-primary ring-2 ring-primary/25'
                                                                : 'border-slate-200 dark:border-border'
                                                        }`}
                                                    >
                                                        <img
                                                            src={
                                                                animal.image_url
                                                            }
                                                            alt={animal.name}
                                                            className="size-full object-cover"
                                                        />
                                                    </div>
                                                ) : (
                                                    <span
                                                        className={`flex size-12 shrink-0 items-center justify-center rounded-xl ${
                                                            active
                                                                ? 'bg-primary text-white'
                                                                : 'bg-slate-100 text-slate-600 dark:bg-secondary'
                                                        }`}
                                                    >
                                                        <Activity className="size-5" />
                                                    </span>
                                                )}
                                                <div className="min-w-0">
                                                    <p className="text-sm font-bold text-[#0F172A] dark:text-foreground">
                                                        {animal.name}
                                                    </p>
                                                    <p className="mt-0.5 text-xs text-slate-500">
                                                        {animal.description}
                                                    </p>
                                                </div>
                                            </button>
                                        );
                                    })}
                                </div>
                            </div>
                        )}

                        {/* STEP 2: KONDISI FISIK & PERILAKU */}
                        {step === 2 && (
                            <div className="space-y-4">
                                <div className="flex items-center justify-between gap-2">
                                    <div>
                                        <h3 className="text-sm font-bold text-[#0F172A] dark:text-foreground">
                                            2. Tandai Gejala Fisik, Nafsu Makan
                                            &amp; Perilaku
                                        </h3>
                                        <p className="text-xs text-slate-500">
                                            Hewan dipilih:{' '}
                                            <strong>
                                                {selectedAnimal?.name}
                                            </strong>
                                            . Pilih semua kondisi yang sedang
                                            dialami hewan.
                                        </p>
                                    </div>
                                    <Badge variant="default">
                                        {selectedSymptomIds.length} Dipilih
                                    </Badge>
                                </div>

                                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                                    {physicalSymptoms.map((symptom) => {
                                        const checked =
                                            selectedSymptomIds.includes(
                                                symptom.id,
                                            );
                                        return (
                                            <button
                                                key={symptom.id}
                                                type="button"
                                                onClick={() =>
                                                    toggleSymptom(symptom.id)
                                                }
                                                className={`flex cursor-pointer items-start gap-3 rounded-xl border p-3 text-left transition ${
                                                    checked
                                                        ? 'border-primary bg-[#EAF4FF]/70 dark:bg-primary/15'
                                                        : 'border-slate-200 bg-white hover:bg-slate-50 dark:border-border dark:bg-card'
                                                }`}
                                            >
                                                <span
                                                    className={`mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-md border ${
                                                        checked
                                                            ? 'border-primary bg-primary text-white'
                                                            : 'border-slate-300 bg-white dark:border-slate-600 dark:bg-card'
                                                    }`}
                                                >
                                                    {checked && (
                                                        <CheckCircle2 className="size-3.5" />
                                                    )}
                                                </span>
                                                <div className="min-w-0">
                                                    <p className="text-xs font-bold text-[#0F172A] dark:text-foreground">
                                                        {symptom.name}
                                                    </p>
                                                    {symptom.description && (
                                                        <p className="mt-0.5 text-[11px] leading-snug text-slate-500">
                                                            {
                                                                symptom.description
                                                            }
                                                        </p>
                                                    )}
                                                </div>
                                            </button>
                                        );
                                    })}
                                </div>
                            </div>
                        )}

                        {/* STEP 3: HYBRID AI PHOTO UPLOAD + VISUAL STOOL PICKER */}
                        {step === 3 && (
                            <div className="space-y-5">
                                <div>
                                    <h3 className="text-sm font-bold text-[#0F172A] dark:text-foreground">
                                        3. Kondisi Kotoran Hewan (Upload Foto
                                        Hybrid AI + Visual Picker)
                                    </h3>
                                    <p className="text-xs text-slate-500">
                                        Anda dapat mengunggah foto kotoran untuk
                                        dianalisis otomatis, dan/atau memilih
                                        langsung ciri visual kotoran yang paling
                                        sesuai di bawah.
                                    </p>
                                </div>

                                {/* Hybrid AI Photo Upload Box */}
                                <div className="rounded-2xl border border-dashed border-blue-300 bg-[#EAF4FF]/45 p-4 dark:border-primary/40 dark:bg-primary/10">
                                    <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                                        <div className="flex items-start gap-3">
                                            <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-primary text-white">
                                                <Camera className="size-5" />
                                            </div>
                                            <div className="space-y-0.5">
                                                <p className="text-xs font-bold text-[#0F172A] dark:text-foreground">
                                                    Upload Foto Kotoran Hewan
                                                    (Opsional)
                                                </p>
                                                <p className="text-[11px] text-slate-600 dark:text-slate-300">
                                                    Format JPG, PNG, WEBP (maks.
                                                    4 MB). Sistem Hybrid AI akan
                                                    membaca ciri warna/tekstur
                                                    dan mencocokkannya ke
                                                    database.
                                                </p>
                                            </div>
                                        </div>

                                        <div className="flex shrink-0 items-center gap-2">
                                            <input
                                                ref={photoInputRef}
                                                type="file"
                                                accept="image/jpeg,image/png,image/webp"
                                                onChange={handlePhotoUpload}
                                                className="hidden"
                                            />
                                            <Button
                                                type="button"
                                                size="sm"
                                                onClick={() =>
                                                    photoInputRef.current?.click()
                                                }
                                                disabled={photoAnalyzing}
                                            >
                                                {photoAnalyzing ? (
                                                    <Spinner className="size-3.5" />
                                                ) : (
                                                    <Upload className="size-3.5" />
                                                )}
                                                {photoAnalyzing
                                                    ? 'Menganalisis...'
                                                    : photoPreviewUrl
                                                      ? 'Ganti Foto'
                                                      : 'Pilih Foto'}
                                            </Button>
                                            {photoPreviewUrl && (
                                                <Button
                                                    type="button"
                                                    size="icon"
                                                    variant="outline"
                                                    className="size-8"
                                                    onClick={clearPhoto}
                                                    title="Hapus foto"
                                                >
                                                    <X className="size-3.5" />
                                                </Button>
                                            )}
                                        </div>
                                    </div>

                                    {photoError && (
                                        <p className="mt-3 rounded-lg bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700">
                                            {photoError}
                                        </p>
                                    )}

                                    {photoPreviewUrl && (
                                        <div className="mt-4 flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-3 sm:flex-row sm:items-center dark:border-border dark:bg-card">
                                            <img
                                                src={photoPreviewUrl}
                                                alt="Pratinjau foto kotoran hewan"
                                                className="size-20 shrink-0 rounded-lg border border-slate-200 object-cover"
                                            />
                                            <div className="min-w-0 flex-1 space-y-1">
                                                {photoAnalyzing ? (
                                                    <div className="flex items-center gap-2 text-xs font-semibold text-primary">
                                                        <Spinner className="size-3.5" />
                                                        <span>
                                                            Membaca ciri visual
                                                            foto kotoran dengan
                                                            Hybrid AI...
                                                        </span>
                                                    </div>
                                                ) : photoAnalysis ? (
                                                    <>
                                                        <div className="flex flex-wrap items-center gap-1.5">
                                                            <Badge
                                                                variant={
                                                                    photoAnalysis.mode ===
                                                                    'hybrid_ai'
                                                                        ? 'success'
                                                                        : 'warning'
                                                                }
                                                                className="text-[10px]"
                                                            >
                                                                {photoAnalysis.mode ===
                                                                'hybrid_ai'
                                                                    ? 'Hybrid Vision AI'
                                                                    : 'Visual Picker Mode'}
                                                            </Badge>
                                                            <span className="text-xs font-bold text-[#0F172A] dark:text-foreground">
                                                                {
                                                                    photoAnalysis.message
                                                                }
                                                            </span>
                                                        </div>
                                                        <p className="text-xs leading-relaxed text-slate-600 dark:text-muted-foreground">
                                                            {
                                                                photoAnalysis.visual_summary
                                                            }
                                                        </p>
                                                    </>
                                                ) : null}
                                            </div>
                                        </div>
                                    )}
                                </div>

                                {/* Visual Stool Picker Grid */}
                                <div className="space-y-2.5">
                                    <div className="flex items-center justify-between">
                                        <span className="text-xs font-bold text-slate-700 dark:text-slate-300">
                                            Visual Picker — Pilih Ciri Kotoran
                                            yang Terlihat:
                                        </span>
                                        <span className="text-[11px] text-slate-500">
                                            Bisa pilih lebih dari satu
                                        </span>
                                    </div>

                                    <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                                        {stoolSymptoms.map((symptom) => {
                                            const checked =
                                                selectedSymptomIds.includes(
                                                    symptom.id,
                                                );
                                            const aiDetected =
                                                photoAnalysis?.detected_symptom_ids.includes(
                                                    symptom.id,
                                                );

                                            return (
                                                <button
                                                    key={symptom.id}
                                                    type="button"
                                                    onClick={() =>
                                                        toggleSymptom(
                                                            symptom.id,
                                                        )
                                                    }
                                                    className={`flex cursor-pointer items-start gap-3 rounded-xl border p-3 text-left transition ${
                                                        checked
                                                            ? 'border-primary bg-[#EAF4FF]/70 ring-1 ring-primary/30 dark:bg-primary/15'
                                                            : 'border-slate-200 bg-white hover:bg-slate-50 dark:border-border dark:bg-card'
                                                    }`}
                                                >
                                                    <span
                                                        className="mt-0.5 size-7 shrink-0 rounded-lg border border-black/10 shadow-2xs"
                                                        style={{
                                                            backgroundColor:
                                                                symptom.visual_color ||
                                                                '#94A3B8',
                                                        }}
                                                    />
                                                    <div className="min-w-0 flex-1">
                                                        <div className="flex flex-wrap items-center gap-1.5">
                                                            <p className="text-xs font-bold text-[#0F172A] dark:text-foreground">
                                                                {symptom.name}
                                                            </p>
                                                            {aiDetected && (
                                                                <Badge
                                                                    variant="info"
                                                                    className="px-1.5 py-0 text-[9px]"
                                                                >
                                                                    Terdeteksi
                                                                    AI
                                                                </Badge>
                                                            )}
                                                        </div>
                                                        <p className="mt-0.5 text-[11px] leading-snug text-slate-500">
                                                            {symptom.visual_hint ||
                                                                symptom.description}
                                                        </p>
                                                    </div>
                                                </button>
                                            );
                                        })}
                                    </div>
                                </div>

                                {diagnosisError && (
                                    <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-700">
                                        {diagnosisError}
                                    </div>
                                )}
                            </div>
                        )}

                        {/* STEP 4: HASIL PERKIRAAN PENYAKIT & SARAN OBAT */}
                        {step === 4 && diagnosisResult && (
                            <div className="space-y-4">
                                <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 dark:border-border dark:bg-secondary/40">
                                    <div className="text-xs">
                                        <span className="text-slate-500">
                                            Hewan:{' '}
                                        </span>
                                        <strong className="text-[#0F172A] dark:text-foreground">
                                            {diagnosisResult.animal.name}
                                        </strong>
                                        <span className="mx-2 text-slate-300">
                                            |
                                        </span>
                                        <span className="text-slate-500">
                                            Gejala dipilih:{' '}
                                        </span>
                                        <strong className="text-[#0F172A] dark:text-foreground">
                                            {
                                                diagnosisResult
                                                    .selected_symptoms.length
                                            }
                                        </strong>
                                    </div>
                                    <span className="font-mono text-[11px] text-slate-500">
                                        {diagnosisResult.checked_at}
                                    </span>
                                </div>

                                {diagnosisResult.results.length === 0 ? (
                                    <div className="rounded-2xl border border-dashed border-slate-200 bg-slate-50/70 p-6 text-center">
                                        <ShieldCheck className="mx-auto mb-2 size-8 text-primary" />
                                        <p className="text-sm font-bold text-[#0F172A]">
                                            Belum Ditemukan Kecocokan Spesifik
                                        </p>
                                        <p className="mt-1 text-xs text-slate-500">
                                            Kombinasi gejala yang dipilih belum
                                            cocok dengan pola penyakit pada
                                            database kami. Silakan konsultasikan
                                            langsung ke Puskeswan DKPP Kab.
                                            Indramayu.
                                        </p>
                                    </div>
                                ) : (
                                    <div className="space-y-4">
                                        {diagnosisResult.results.map(
                                            (item, idx) => {
                                                const sev = SEVERITY_BADGE[
                                                    item.severity
                                                ] ?? {
                                                    label: item.severity,
                                                    variant: 'warning' as const,
                                                };

                                                return (
                                                    <div
                                                        key={item.id}
                                                        className={`overflow-hidden rounded-2xl border ${
                                                            idx === 0
                                                                ? 'border-blue-300 bg-white shadow-sm dark:border-primary/40 dark:bg-card'
                                                                : 'border-slate-200 bg-slate-50/50 dark:border-border dark:bg-secondary/20'
                                                        }`}
                                                    >
                                                        <div className="border-b border-slate-200/80 px-4 py-3.5 dark:border-border">
                                                            <div className="flex flex-wrap items-start justify-between gap-2">
                                                                <div className="space-y-1">
                                                                    <div className="flex flex-wrap items-center gap-1.5">
                                                                        {idx ===
                                                                            0 && (
                                                                            <Badge
                                                                                variant="default"
                                                                                className="text-[10px]"
                                                                            >
                                                                                Kemungkinan
                                                                                Tertinggi
                                                                            </Badge>
                                                                        )}
                                                                        <Badge
                                                                            variant={
                                                                                sev.variant
                                                                            }
                                                                            className="text-[10px]"
                                                                        >
                                                                            {
                                                                                sev.label
                                                                            }
                                                                        </Badge>
                                                                        {item.is_contagious && (
                                                                            <Badge
                                                                                variant="destructive"
                                                                                className="gap-1 text-[10px]"
                                                                            >
                                                                                <ShieldAlert className="size-3" />
                                                                                Menular
                                                                            </Badge>
                                                                        )}
                                                                    </div>
                                                                    <h4 className="text-base font-extrabold text-[#0F172A] dark:text-foreground">
                                                                        {
                                                                            item.name
                                                                        }
                                                                    </h4>
                                                                </div>

                                                                <div className="text-right">
                                                                    <span className="text-lg font-extrabold text-primary">
                                                                        {
                                                                            item.confidence
                                                                        }
                                                                        %
                                                                    </span>
                                                                    <p className="text-[10px] text-slate-500">
                                                                        Kecocokan
                                                                    </p>
                                                                </div>
                                                            </div>

                                                            <div className="mt-2.5 h-2 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                                                                <div
                                                                    className="h-full rounded-full bg-[#1D85E5]"
                                                                    style={{
                                                                        width: `${item.confidence}%`,
                                                                    }}
                                                                />
                                                            </div>
                                                        </div>

                                                        <div className="space-y-3.5 p-4 text-xs">
                                                            <p className="leading-relaxed text-slate-600 dark:text-slate-300">
                                                                {
                                                                    item.description
                                                                }
                                                            </p>

                                                            {/* Penanganan Awal */}
                                                            <div className="rounded-xl border border-cyan-200/70 bg-[#E2F7FC]/55 p-3 dark:border-cyan-500/25 dark:bg-cyan-950/30">
                                                                <p className="font-bold text-[#0E8A9E] dark:text-cyan-300">
                                                                    Penanganan
                                                                    Awal yang
                                                                    Disarankan:
                                                                </p>
                                                                <p className="mt-1 leading-relaxed text-slate-700 dark:text-slate-300">
                                                                    {
                                                                        item.first_aid
                                                                    }
                                                                </p>
                                                            </div>

                                                            {/* Saran Jenis Obat */}
                                                            {item.medicines
                                                                .length > 0 && (
                                                                <div className="space-y-2">
                                                                    <p className="flex items-center gap-1.5 font-bold text-[#0F172A] dark:text-foreground">
                                                                        <Pill className="size-3.5 text-primary" />
                                                                        Saran
                                                                        Jenis
                                                                        Obat /
                                                                        Terapi
                                                                        Suportif:
                                                                    </p>
                                                                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                                                                        {item.medicines.map(
                                                                            (
                                                                                med,
                                                                            ) => (
                                                                                <div
                                                                                    key={
                                                                                        med.id
                                                                                    }
                                                                                    className="rounded-xl border border-slate-200 bg-white p-3 dark:border-border dark:bg-card"
                                                                                >
                                                                                    <div className="flex flex-wrap items-center justify-between gap-1">
                                                                                        <span className="font-bold text-[#0F172A] dark:text-foreground">
                                                                                            {
                                                                                                med.name
                                                                                            }
                                                                                        </span>
                                                                                        {med.requires_vet_prescription ? (
                                                                                            <Badge
                                                                                                variant="destructive"
                                                                                                className="text-[9px]"
                                                                                            >
                                                                                                Resep
                                                                                                Dokter
                                                                                                Hewan
                                                                                            </Badge>
                                                                                        ) : (
                                                                                            <Badge
                                                                                                variant="info"
                                                                                                className="text-[9px] capitalize"
                                                                                            >
                                                                                                {
                                                                                                    med.category
                                                                                                }
                                                                                            </Badge>
                                                                                        )}
                                                                                    </div>
                                                                                    <p className="mt-1 text-[11px] leading-snug text-slate-600 dark:text-muted-foreground">
                                                                                        {med.note ||
                                                                                            med.dosage_note}
                                                                                    </p>
                                                                                </div>
                                                                            ),
                                                                        )}
                                                                    </div>
                                                                </div>
                                                            )}
                                                        </div>
                                                    </div>
                                                );
                                            },
                                        )}
                                    </div>
                                )}

                                {diagnosisResult.symptom_medicines &&
                                    diagnosisResult.symptom_medicines.length >
                                        0 && (
                                        <div className="rounded-2xl border border-cyan-200 bg-cyan-50/50 p-4 dark:border-cyan-500/30 dark:bg-cyan-950/20">
                                            <div className="mb-2.5 flex items-center gap-1.5 text-xs font-bold text-[#0E8A9E]">
                                                <Pill className="size-4" />
                                                Saran Obat Terkait Gejala &amp;
                                                Ciri Kotoran
                                            </div>
                                            <div className="grid gap-2 sm:grid-cols-2">
                                                {diagnosisResult.symptom_medicines.map(
                                                    (med) => (
                                                        <div
                                                            key={med.id}
                                                            className="rounded-xl border border-cyan-200/80 bg-white p-3 dark:border-border dark:bg-card"
                                                        >
                                                            <div className="flex flex-wrap items-center justify-between gap-1.5">
                                                                <p className="text-xs font-bold text-[#0F172A] dark:text-foreground">
                                                                    {med.name}
                                                                </p>
                                                                {med.requires_vet_prescription ? (
                                                                    <Badge
                                                                        variant="destructive"
                                                                        className="text-[9px]"
                                                                    >
                                                                        Resep
                                                                        Dokter
                                                                        Hewan
                                                                    </Badge>
                                                                ) : (
                                                                    <Badge
                                                                        variant="info"
                                                                        className="text-[9px] capitalize"
                                                                    >
                                                                        {
                                                                            med.category
                                                                        }
                                                                    </Badge>
                                                                )}
                                                            </div>
                                                            <p className="mt-1 text-[11px] leading-snug text-slate-600 dark:text-muted-foreground">
                                                                {med.note ||
                                                                    med.dosage_note}
                                                            </p>
                                                        </div>
                                                    ),
                                                )}
                                            </div>
                                        </div>
                                    )}

                                {/* Mandatory Official Veterinary Disclaimer */}
                                <div
                                    role="note"
                                    className="flex items-start gap-3 rounded-xl border border-amber-200/90 bg-gradient-to-br from-[#FEF6D8] via-[#FEF9E7] to-[#FFFDF5] p-3.5 text-xs leading-relaxed text-[#92400E] dark:border-amber-500/30 dark:from-amber-950/45 dark:to-slate-900/50 dark:text-amber-200"
                                >
                                    <AlertTriangle className="mt-0.5 size-4 shrink-0 text-[#A16207]" />
                                    <div>
                                        <p className="font-bold text-[#78350F] dark:text-amber-200">
                                            Perhatian — Skrining Awal Indikatif
                                        </p>
                                        <p>
                                            Hasil analisis ini bersifat
                                            indikatif dan tidak menggantikan
                                            pemeriksaan klinis dokter hewan.
                                            Untuk diagnosis akurat dan pemberian
                                            obat keras/antibiotik, silakan
                                            hubungi{' '}
                                            <strong>
                                                Puskeswan atau Dinas Ketahanan
                                                Pangan dan Pertanian Kab.
                                                Indramayu Bidang Peternakan
                                                &amp; Kesehatan Hewan
                                            </strong>
                                            .
                                        </p>
                                    </div>
                                </div>
                            </div>
                        )}

                        {/* Wizard Footer Navigation */}
                        <div className="flex items-center justify-between border-t border-slate-200 pt-4 dark:border-border">
                            {step === 1 ? (
                                <Button
                                    type="button"
                                    variant="outline"
                                    onClick={() => setWizardOpen(false)}
                                >
                                    Tutup
                                </Button>
                            ) : step === 4 ? (
                                <Button
                                    type="button"
                                    variant="outline"
                                    onClick={() => resetWizard(1)}
                                    className="gap-1.5"
                                >
                                    <RotateCcw className="size-3.5" />
                                    Cek Hewan Lain
                                </Button>
                            ) : (
                                <Button
                                    type="button"
                                    variant="outline"
                                    onClick={() =>
                                        setStep((s) =>
                                            s > 1
                                                ? ((s - 1) as 1 | 2 | 3 | 4)
                                                : 1,
                                        )
                                    }
                                    className="gap-1.5"
                                >
                                    <ChevronLeft className="size-4" />
                                    Kembali
                                </Button>
                            )}

                            {step < 3 && (
                                <Button
                                    type="button"
                                    onClick={() =>
                                        setStep((s) => (s + 1) as 1 | 2 | 3 | 4)
                                    }
                                    disabled={step === 1 && !selectedAnimalId}
                                    className="gap-1.5"
                                >
                                    Lanjut
                                    <ChevronRight className="size-4" />
                                </Button>
                            )}

                            {step === 3 && (
                                <Button
                                    type="button"
                                    onClick={handleRunDiagnosis}
                                    disabled={diagnosing || photoAnalyzing}
                                    className="gap-2"
                                >
                                    {diagnosing ? (
                                        <Spinner className="size-4" />
                                    ) : (
                                        <Sparkles className="size-4" />
                                    )}
                                    {diagnosing
                                        ? 'Menganalisis...'
                                        : 'Lihat Perkiraan Penyakit & Obat'}
                                </Button>
                            )}

                            {step === 4 && (
                                <div className="flex flex-wrap items-center gap-2">
                                    <Button
                                        type="button"
                                        variant="outline"
                                        className="gap-1.5 border-blue-200 text-primary hover:bg-[#EAF4FF]"
                                        onClick={() => {
                                            const selectedNames =
                                                diagnosisResult?.selected_symptoms
                                                    ?.map((s) => s.name)
                                                    .join(', ') ?? '';
                                            const topDisease =
                                                diagnosisResult?.results?.[0]
                                                    ?.name;
                                            const draft = `Halo Dokter, saya baru melakukan Cek Keswan untuk ${diagnosisResult?.animal?.name ?? 'hewan saya'}. Gejala yang terdeteksi: ${selectedNames || '-'}.${topDisease ? ` Hasil perkiraan awal: ${topDisease}.` : ''} Mohon arahan penanganan lebih lanjut.`;
                                            setConsultationPrefill({
                                                animalTypeId: selectedAnimalId,
                                                question: draft,
                                            });
                                            setWizardOpen(false);
                                            setTimeout(() => {
                                                document
                                                    .getElementById(
                                                        'konsultasi-dokter',
                                                    )
                                                    ?.scrollIntoView({
                                                        behavior: 'smooth',
                                                    });
                                            }, 150);
                                        }}
                                    >
                                        <MessageSquareHeart className="size-4" />
                                        Tanya Dokter Hewan
                                    </Button>
                                    <Button
                                        type="button"
                                        onClick={() => setWizardOpen(false)}
                                    >
                                        Selesai
                                    </Button>
                                </div>
                            )}
                        </div>
                    </div>
                </DialogContent>
            </Dialog>
        </>
    );
}
