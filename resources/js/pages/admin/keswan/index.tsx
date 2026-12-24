import { Head, router, useForm } from '@inertiajs/react';
import {
    Activity,
    AlertTriangle,
    BookOpen,
    ImageIcon,
    PawPrint,
    Pencil,
    Pill,
    Plus,
    Save,
    Stethoscope,
    Trash2,
} from 'lucide-react';
import { type FormEvent, useState } from 'react';
import { toast } from 'sonner';
import InputError from '@/components/input-error';
import { PageBanner } from '@/components/page-banner';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import { Spinner } from '@/components/ui/spinner';

interface AnimalType {
    id: number;
    slug: string;
    name: string;
    category: string;
    description: string | null;
    icon: string;
    image_url?: string | null;
    is_active: boolean;
    sort_order: number;
    diseases_count?: number;
}

interface Symptom {
    id: number;
    code: string;
    name: string;
    category: 'fisik' | 'kotoran' | 'perilaku' | 'nafsu_makan' | string;
    description?: string;
    visual_color?: string;
    visual_hint?: string;
    is_active?: boolean;
    diseases_count?: number;
    medicine_ids?: number[];
    medicines?: Array<{
        id: number;
        name: string;
        category: string;
        requires_vet_prescription: boolean;
    }>;
}

interface Medicine {
    id: number;
    name: string;
    active_ingredient: string | null;
    category: string;
    dosage_note: string;
    requires_vet_prescription: boolean;
}

interface Disease {
    id: number;
    animal_type_id: number;
    name: string;
    animal_name: string;
    severity: string;
    is_contagious: boolean;
    description: string;
    first_aid: string;
    prevention: string;
    symptoms_count: number;
    medicines_count: number;
    symptom_ids: number[];
    medicine_ids: number[];
}

interface Article {
    id: number;
    title: string;
    category: string;
    excerpt: string;
    content: string;
    image_url: string | null;
    author_name: string;
    published_at: string;
}

interface AdminKeswanProps {
    activeSection:
        | 'animal-types'
        | 'symptoms'
        | 'diseases'
        | 'medicines'
        | 'articles';
    animalTypes: AnimalType[];
    symptoms: Symptom[];
    medicines: Medicine[];
    diseases: Disease[];
    articles: Article[];
    stats: {
        totalAnimalTypes?: number;
        totalDiseases: number;
        totalMedicines: number;
        totalSymptoms: number;
        totalArticles: number;
        totalChecks: number;
    };
}

const SECTION_META: Record<
    'animal-types' | 'symptoms' | 'diseases' | 'medicines' | 'articles',
    { title: string; subtitle: string }
> = {
    'animal-types': {
        title: 'Kelola Keswan — Master Jenis Hewan',
        subtitle: 'Kelola daftar jenis hewan ternak, unggas, dan hewan kesayangan',
    },
    symptoms: {
        title: 'Kelola Keswan — Gejala, Ciri Kotoran & Saran Obat',
        subtitle:
            'Kelola gejala klinis, ciri visual kotoran hewan, dan saran obat terkait',
    },
    diseases: {
        title: 'Kelola Keswan — Data Penyakit Hewan',
        subtitle: 'Basis data penyakit hewan beserta bobot gejala & saran obat',
    },
    medicines: {
        title: 'Kelola Keswan — Master Obat Veteriner',
        subtitle: 'Referensi obat, suplemen, dan penanda resep dokter hewan',
    },
    articles: {
        title: 'Kelola Keswan — Artikel Edukasi',
        subtitle: 'Berita dan artikel edukasi kesehatan hewan untuk publik',
    },
};

export default function AdminKeswanIndex({
    activeSection,
    animalTypes,
    symptoms,
    medicines,
    diseases,
    articles,
    stats,
}: AdminKeswanProps) {
    const meta = SECTION_META[activeSection] ?? SECTION_META.diseases;

    // ==================== CREATE FORMS ====================
    const animalTypeForm = useForm<{
        name: string;
        category: string;
        description: string;
        icon: string;
        sort_order: string;
        is_active: boolean;
        image: File | null;
    }>({
        name: '',
        category: 'ternak',
        description: '',
        icon: 'paw-print',
        sort_order: String((animalTypes.length || 0) + 1),
        is_active: true,
        image: null,
    });
    const [animalImagePreview, setAnimalImagePreview] = useState<string | null>(
        null,
    );

    const [symptomCategoryFilter, setSymptomCategoryFilter] =
        useState<string>('ALL');

    const symptomForm = useForm({
        name: '',
        code: '',
        category: 'kotoran',
        description: '',
        visual_color: '#D97706',
        visual_hint: '',
        is_active: true,
        medicine_ids: [] as number[],
    });

    const diseaseForm = useForm({
        animal_type_id: String(animalTypes[0]?.id ?? ''),
        name: '',
        severity: 'sedang',
        is_contagious: false,
        description: '',
        first_aid: '',
        prevention: '',
        symptom_ids: [] as number[],
        medicine_ids: [] as number[],
    });

    const medicineForm = useForm({
        name: '',
        active_ingredient: '',
        category: 'suportif',
        dosage_note: '',
        requires_vet_prescription: false,
    });

    const [articleImageInputKey, setArticleImageInputKey] = useState(0);
    const [articlePreviewUrl, setArticlePreviewUrl] = useState<string | null>(
        null,
    );
    const articleForm = useForm<{
        title: string;
        category: string;
        excerpt: string;
        content: string;
        author_name: string;
        image: File | null;
    }>({
        title: '',
        category: 'edukasi',
        excerpt: '',
        content: '',
        author_name: 'Bidang Keswan DKPP Indramayu',
        image: null,
    });

    // ==================== EDIT DIALOG STATES ====================
    const [editingAnimalType, setEditingAnimalType] =
        useState<AnimalType | null>(null);
    const editAnimalTypeForm = useForm<{
        name: string;
        category: string;
        description: string;
        icon: string;
        sort_order: string;
        is_active: boolean;
        image: File | null;
        remove_image: boolean;
    }>({
        name: '',
        category: 'ternak',
        description: '',
        icon: 'paw-print',
        sort_order: '1',
        is_active: true,
        image: null,
        remove_image: false,
    });
    const [editAnimalImagePreview, setEditAnimalImagePreview] = useState<
        string | null
    >(null);

    const [editingSymptom, setEditingSymptom] = useState<Symptom | null>(null);
    const [pendingDelete, setPendingDelete] = useState<{
        typeLabel: string;
        name: string;
        detail?: string;
        url: string;
    } | null>(null);
    const [pendingDeleteBusy, setPendingDeleteBusy] = useState(false);
    const editSymptomForm = useForm({
        name: '',
        code: '',
        category: 'kotoran',
        description: '',
        visual_color: '#D97706',
        visual_hint: '',
        is_active: true,
        medicine_ids: [] as number[],
    });

    const [editingDisease, setEditingDisease] = useState<Disease | null>(null);
    const editDiseaseForm = useForm({
        animal_type_id: '',
        name: '',
        severity: 'sedang',
        is_contagious: false,
        description: '',
        first_aid: '',
        prevention: '',
        symptom_ids: [] as number[],
        medicine_ids: [] as number[],
    });

    const [editingMedicine, setEditingMedicine] = useState<Medicine | null>(
        null,
    );
    const editMedicineForm = useForm({
        name: '',
        active_ingredient: '',
        category: 'suportif',
        dosage_note: '',
        requires_vet_prescription: false,
    });

    const [editingArticle, setEditingArticle] = useState<Article | null>(null);
    const [editArticlePreviewUrl, setEditArticlePreviewUrl] = useState<
        string | null
    >(null);
    const editArticleForm = useForm<{
        title: string;
        category: string;
        excerpt: string;
        content: string;
        author_name: string;
        image: File | null;
        remove_image: boolean;
    }>({
        title: '',
        category: 'edukasi',
        excerpt: '',
        content: '',
        author_name: '',
        image: null,
        remove_image: false,
    });

    const toggleFormArray = (
        formObj: typeof diseaseForm | typeof editDiseaseForm,
        field: 'symptom_ids' | 'medicine_ids',
        id: number,
    ) => {
        const current = formObj.data[field];
        const next = current.includes(id)
            ? current.filter((x) => x !== id)
            : [...current, id];
        formObj.setData({
            ...formObj.data,
            [field]: next,
        });
    };

    // ==================== HANDLERS ====================
    const submitAnimalType = (e: FormEvent) => {
        e.preventDefault();
        animalTypeForm.post('/admin/keswan/animal-types', {
            forceFormData: true,
            preserveScroll: true,
            onSuccess: () => {
                animalTypeForm.reset();
                setAnimalImagePreview(null);
                toast.success('Jenis hewan berhasil ditambahkan.');
            },
        });
    };

    const openEditAnimalType = (a: AnimalType) => {
        setEditingAnimalType(a);
        setEditAnimalImagePreview(a.image_url ?? null);
        editAnimalTypeForm.setData({
            name: a.name,
            category: a.category || 'ternak',
            description: a.description ?? '',
            icon: a.icon || 'paw-print',
            sort_order: String(a.sort_order ?? 0),
            is_active: a.is_active,
            image: null,
            remove_image: false,
        });
        editAnimalTypeForm.clearErrors();
    };

    const submitEditAnimalType = (e: FormEvent) => {
        e.preventDefault();
        if (!editingAnimalType) return;
        editAnimalTypeForm.post(
            `/admin/keswan/animal-types/${editingAnimalType.id}`,
            {
                forceFormData: true,
                preserveScroll: true,
                onSuccess: () => {
                    toast.success('Jenis hewan berhasil diperbarui.');
                    setEditingAnimalType(null);
                },
            },
        );
    };

    const toggleSymptomMedicine = (
        formObj: typeof symptomForm | typeof editSymptomForm,
        id: number,
    ) => {
        const current = formObj.data.medicine_ids;
        const next = current.includes(id)
            ? current.filter((x) => x !== id)
            : [...current, id];
        formObj.setData({
            ...formObj.data,
            medicine_ids: next,
        });
    };

    const submitSymptom = (e: FormEvent) => {
        e.preventDefault();
        symptomForm.post('/admin/keswan/symptoms', {
            preserveScroll: true,
            onSuccess: () => symptomForm.reset(),
        });
    };

    const openEditSymptom = (s: Symptom) => {
        setEditingSymptom(s);
        editSymptomForm.setData({
            name: s.name,
            code: s.code,
            category: s.category || 'fisik',
            description: s.description ?? '',
            visual_color: s.visual_color || '#D97706',
            visual_hint: s.visual_hint ?? '',
            is_active: s.is_active ?? true,
            medicine_ids: s.medicine_ids ?? [],
        });
        editSymptomForm.clearErrors();
    };

    const submitEditSymptom = (e: FormEvent) => {
        e.preventDefault();
        if (!editingSymptom) return;
        editSymptomForm.patch(`/admin/keswan/symptoms/${editingSymptom.id}`, {
            preserveScroll: true,
            onSuccess: () => {
                toast.success(
                    `Data "${editSymptomForm.data.name}" berhasil diperbarui.`,
                );
                setEditingSymptom(null);
            },
            onError: () => {
                toast.error(
                    'Gagal memperbarui data. Periksa kembali isian form.',
                );
            },
        });
    };

    const confirmPendingDelete = () => {
        if (!pendingDelete) return;
        const { typeLabel, name, url } = pendingDelete;
        setPendingDeleteBusy(true);
        router.delete(url, {
            preserveScroll: true,
            onSuccess: () => {
                toast.success(`${typeLabel} "${name}" berhasil dihapus.`);
                setPendingDelete(null);
            },
            onError: (errors) => {
                const msg =
                    (errors as Record<string, string>).delete ||
                    `Gagal menghapus ${typeLabel.toLowerCase()} "${name}".`;
                toast.error(msg);
                setPendingDelete(null);
            },
            onFinish: () => setPendingDeleteBusy(false),
        });
    };

    const submitDisease = (e: FormEvent) => {
        e.preventDefault();
        diseaseForm.post('/admin/keswan/diseases', {
            preserveScroll: true,
            onSuccess: () => diseaseForm.reset(),
        });
    };

    const openEditDisease = (d: Disease) => {
        setEditingDisease(d);
        editDiseaseForm.setData({
            animal_type_id: String(d.animal_type_id),
            name: d.name,
            severity: d.severity,
            is_contagious: d.is_contagious,
            description: d.description,
            first_aid: d.first_aid,
            prevention: d.prevention ?? '',
            symptom_ids: [...d.symptom_ids],
            medicine_ids: [...d.medicine_ids],
        });
        editDiseaseForm.clearErrors();
    };

    const submitEditDisease = (e: FormEvent) => {
        e.preventDefault();
        if (!editingDisease) return;
        editDiseaseForm.patch(`/admin/keswan/diseases/${editingDisease.id}`, {
            preserveScroll: true,
            onSuccess: () => setEditingDisease(null),
        });
    };

    const submitMedicine = (e: FormEvent) => {
        e.preventDefault();
        medicineForm.post('/admin/keswan/medicines', {
            preserveScroll: true,
            onSuccess: () => medicineForm.reset(),
        });
    };

    const openEditMedicine = (m: Medicine) => {
        setEditingMedicine(m);
        editMedicineForm.setData({
            name: m.name,
            active_ingredient: m.active_ingredient ?? '',
            category: m.category,
            dosage_note: m.dosage_note,
            requires_vet_prescription: m.requires_vet_prescription,
        });
        editMedicineForm.clearErrors();
    };

    const submitEditMedicine = (e: FormEvent) => {
        e.preventDefault();
        if (!editingMedicine) return;
        editMedicineForm.patch(
            `/admin/keswan/medicines/${editingMedicine.id}`,
            {
                preserveScroll: true,
                onSuccess: () => setEditingMedicine(null),
            },
        );
    };

    const submitArticle = (e: FormEvent) => {
        e.preventDefault();
        articleForm.post('/admin/keswan/articles', {
            forceFormData: true,
            preserveScroll: true,
            onSuccess: () => {
                articleForm.reset();
                setArticlePreviewUrl(null);
                setArticleImageInputKey((k) => k + 1);
            },
        });
    };

    const openEditArticle = (a: Article) => {
        setEditingArticle(a);
        setEditArticlePreviewUrl(a.image_url);
        editArticleForm.setData({
            title: a.title,
            category: a.category,
            excerpt: a.excerpt,
            content: a.content,
            author_name: a.author_name,
            image: null,
            remove_image: false,
        });
        editArticleForm.clearErrors();
    };

    const submitEditArticle = (e: FormEvent) => {
        e.preventDefault();
        if (!editingArticle) return;
        editArticleForm.post(`/admin/keswan/articles/${editingArticle.id}`, {
            forceFormData: true,
            preserveScroll: true,
            onSuccess: () => {
                setEditingArticle(null);
                setEditArticlePreviewUrl(null);
            },
        });
    };

    return (
        <>
            <Head title={meta.title} />

            <div className="space-y-5">
                {/* Banner + 4 Compact Horizontal KPI Cards */}
                <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-border dark:bg-card">
                    <PageBanner
                        title={meta.title}
                        badge={`${stats.totalChecks} Skrining Masyarakat`}
                    />

                    <div className="grid grid-cols-2 gap-3 px-4 py-3 sm:grid-cols-3 lg:grid-cols-5">
                        <div className="flex items-center gap-3 rounded-xl border border-indigo-200/70 bg-gradient-to-br from-[#EEF2FF] via-[#F5F7FF] to-white px-3 py-2.5 dark:border-indigo-500/25 dark:from-indigo-950/40 dark:to-slate-900/50">
                            <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-indigo-500/15 text-indigo-600 dark:text-indigo-400">
                                <PawPrint className="size-4" />
                            </span>
                            <div className="min-w-0">
                                <p className="text-base leading-tight font-extrabold text-[#0F172A] dark:text-white">
                                    {stats.totalAnimalTypes ?? animalTypes.length}
                                </p>
                                <p className="truncate text-[11px] font-medium text-slate-600 dark:text-slate-300">
                                    Jenis Hewan
                                </p>
                            </div>
                        </div>

                        <div className="flex items-center gap-3 rounded-xl border border-blue-200/70 bg-gradient-to-br from-[#EAF4FF] via-[#F3F8FF] to-white px-3 py-2.5 dark:border-blue-500/25 dark:from-blue-950/40 dark:to-slate-900/50">
                            <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-primary/12 text-primary">
                                <Stethoscope className="size-4" />
                            </span>
                            <div className="min-w-0">
                                <p className="text-base leading-tight font-extrabold text-[#0F172A] dark:text-white">
                                    {stats.totalDiseases}
                                </p>
                                <p className="truncate text-[11px] font-medium text-slate-600 dark:text-slate-300">
                                    Data Penyakit
                                </p>
                            </div>
                        </div>

                        <div className="flex items-center gap-3 rounded-xl border border-cyan-200/70 bg-gradient-to-br from-[#E2F7FC] via-[#EDF9FD] to-[#F7FCFE] px-3 py-2.5 dark:border-cyan-500/25 dark:from-cyan-950/40 dark:to-slate-900/50">
                            <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-cyan-500/15 text-[#0E8A9E]">
                                <Pill className="size-4" />
                            </span>
                            <div className="min-w-0">
                                <p className="text-base leading-tight font-extrabold text-[#0F172A] dark:text-white">
                                    {stats.totalMedicines}
                                </p>
                                <p className="truncate text-[11px] font-medium text-slate-600 dark:text-slate-300">
                                    Master Obat
                                </p>
                            </div>
                        </div>

                        <div className="flex items-center gap-3 rounded-xl border border-amber-200/80 bg-gradient-to-br from-[#FEF6D8] via-[#FEF9E7] to-[#FFFDF5] px-3 py-2.5 dark:border-amber-500/25 dark:from-amber-950/40 dark:to-slate-900/50">
                            <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-amber-500/15 text-[#A16207]">
                                <Activity className="size-4" />
                            </span>
                            <div className="min-w-0">
                                <p className="text-base leading-tight font-extrabold text-[#0F172A] dark:text-white">
                                    {stats.totalSymptoms}
                                </p>
                                <p className="truncate text-[11px] font-medium text-slate-600 dark:text-slate-300">
                                    Gejala &amp; Kotoran
                                </p>
                            </div>
                        </div>

                        <div className="flex items-center gap-3 rounded-xl border border-emerald-200/75 bg-gradient-to-br from-[#ECFDF5] via-[#F3FDF8] to-white px-3 py-2.5 dark:border-emerald-500/25 dark:from-emerald-950/40 dark:to-slate-900/50">
                            <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-emerald-500/15 text-emerald-700">
                                <BookOpen className="size-4" />
                            </span>
                            <div className="min-w-0">
                                <p className="text-base leading-tight font-extrabold text-[#0F172A] dark:text-white">
                                    {stats.totalArticles}
                                </p>
                                <p className="truncate text-[11px] font-medium text-slate-600 dark:text-slate-300">
                                    Artikel Edukasi
                                </p>
                            </div>
                        </div>
                    </div>
                </section>

                {/* Active Submenu Section Content */}
                <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-border dark:bg-card">
                    <div className="flex items-center justify-between gap-3 border-b border-slate-200 bg-slate-50/70 px-5 py-3.5 dark:border-border dark:bg-secondary/40">
                        <div className="flex items-center gap-2.5">
                            <span className="size-2 rounded-full bg-primary" />
                            <h2 className="text-sm font-bold text-[#1E293B] dark:text-foreground">
                                {meta.subtitle}
                            </h2>
                        </div>
                    </div>

                    {/* ==================== SECTION: JENIS HEWAN ==================== */}
                    {activeSection === 'animal-types' && (
                        <div className="space-y-6 p-5">
                            <form
                                onSubmit={submitAnimalType}
                                className="space-y-4 rounded-2xl border border-slate-200 bg-slate-50/60 p-4 dark:border-border dark:bg-secondary/30"
                            >
                                <h3 className="text-sm font-bold text-[#0F172A] dark:text-foreground">
                                    Tambah Jenis Hewan Baru
                                </h3>
                                <div className="grid gap-3 sm:grid-cols-3">
                                    <div className="grid gap-1">
                                        <Label className="text-xs">
                                            Nama Jenis Hewan
                                        </Label>
                                        <Input
                                            value={animalTypeForm.data.name}
                                            onChange={(e) =>
                                                animalTypeForm.setData(
                                                    'name',
                                                    e.target.value,
                                                )
                                            }
                                            placeholder="Contoh: Kelinci & Marmut"
                                            required
                                        />
                                        <InputError
                                            message={animalTypeForm.errors.name}
                                        />
                                    </div>
                                    <div className="grid gap-1">
                                        <Label className="text-xs">
                                            Kategori
                                        </Label>
                                        <Select
                                            value={animalTypeForm.data.category}
                                            onValueChange={(v) =>
                                                animalTypeForm.setData(
                                                    'category',
                                                    v,
                                                )
                                            }
                                        >
                                            <SelectTrigger className="h-10 rounded-xl bg-white">
                                                <SelectValue />
                                            </SelectTrigger>
                                            <SelectContent>
                                                <SelectItem value="ternak">
                                                    Ternak (Ruminansia)
                                                </SelectItem>
                                                <SelectItem value="unggas">
                                                    Unggas
                                                </SelectItem>
                                                <SelectItem value="kesayangan">
                                                    Hewan Kesayangan
                                                </SelectItem>
                                            </SelectContent>
                                        </Select>
                                        <InputError
                                            message={
                                                animalTypeForm.errors.category
                                            }
                                        />
                                    </div>
                                    <div className="grid gap-1">
                                        <Label className="text-xs">
                                            Urutan Tampil
                                        </Label>
                                        <Input
                                            type="number"
                                            min={0}
                                            value={
                                                animalTypeForm.data.sort_order
                                            }
                                            onChange={(e) =>
                                                animalTypeForm.setData(
                                                    'sort_order',
                                                    e.target.value,
                                                )
                                            }
                                        />
                                    </div>
                                </div>

                                <div className="grid gap-3 sm:grid-cols-3">
                                    <div className="grid gap-1">
                                        <Label className="text-xs">Ikon</Label>
                                        <Select
                                            value={animalTypeForm.data.icon}
                                            onValueChange={(v) =>
                                                animalTypeForm.setData(
                                                    'icon',
                                                    v,
                                                )
                                            }
                                        >
                                            <SelectTrigger className="h-10 rounded-xl bg-white">
                                                <SelectValue />
                                            </SelectTrigger>
                                            <SelectContent>
                                                <SelectItem value="beef">
                                                    Ternak Besar (beef)
                                                </SelectItem>
                                                <SelectItem value="shield">
                                                    Kambing / Domba (shield)
                                                </SelectItem>
                                                <SelectItem value="bird">
                                                    Unggas (bird)
                                                </SelectItem>
                                                <SelectItem value="cat">
                                                    Kucing / Anjing (cat)
                                                </SelectItem>
                                                <SelectItem value="paw-print">
                                                    Umum (paw-print)
                                                </SelectItem>
                                            </SelectContent>
                                        </Select>
                                    </div>
                                    <div className="grid gap-1 sm:col-span-2">
                                        <Label className="text-xs">
                                            Deskripsi Singkat
                                        </Label>
                                        <Input
                                            value={
                                                animalTypeForm.data.description
                                            }
                                            onChange={(e) =>
                                                animalTypeForm.setData(
                                                    'description',
                                                    e.target.value,
                                                )
                                            }
                                            placeholder="Contoh: Ternak ruminansia kecil (kambing lokal, etawa, domba)"
                                        />
                                    </div>
                                </div>

                                <div className="grid gap-1.5">
                                    <Label className="text-xs">
                                        Gambar Jenis Hewan (Opsional — tampil di
                                        form Cek Keswan)
                                    </Label>
                                    <div className="flex flex-wrap items-center gap-3">
                                        {animalImagePreview && (
                                            <img
                                                src={animalImagePreview}
                                                alt="Preview hewan"
                                                className="size-14 rounded-xl border border-slate-200 object-cover"
                                            />
                                        )}
                                        <Input
                                            type="file"
                                            accept=".jpg,.jpeg,.png,.webp"
                                            onChange={(e) => {
                                                const file =
                                                    e.target.files?.[0] ?? null;
                                                animalTypeForm.setData(
                                                    'image',
                                                    file,
                                                );
                                                setAnimalImagePreview(
                                                    file
                                                        ? URL.createObjectURL(
                                                              file,
                                                          )
                                                        : null,
                                                );
                                            }}
                                            className="max-w-sm bg-white text-xs"
                                        />
                                    </div>
                                    <InputError
                                        message={animalTypeForm.errors.image}
                                    />
                                </div>

                                <label className="flex items-center gap-2 text-xs font-medium text-slate-700 dark:text-slate-300">
                                    <Checkbox
                                        checked={animalTypeForm.data.is_active}
                                        onCheckedChange={(c) =>
                                            animalTypeForm.setData(
                                                'is_active',
                                                Boolean(c),
                                            )
                                        }
                                    />
                                    Tampilkan di halaman publik Cek Keswan
                                </label>

                                <Button
                                    type="submit"
                                    disabled={animalTypeForm.processing}
                                    className="gap-1.5"
                                >
                                    {animalTypeForm.processing ? (
                                        <Spinner className="size-3.5" />
                                    ) : (
                                        <Plus className="size-3.5" />
                                    )}
                                    Simpan Jenis Hewan
                                </Button>
                            </form>

                            <div className="space-y-3">
                                {animalTypes.map((a) => (
                                    <div
                                        key={a.id}
                                        className="flex flex-col justify-between gap-3 rounded-xl border border-slate-200 p-4 sm:flex-row sm:items-center dark:border-border"
                                    >
                                        <div className="flex items-start gap-3.5">
                                            {a.image_url ? (
                                                <img
                                                    src={a.image_url}
                                                    alt={a.name}
                                                    className="size-14 shrink-0 rounded-xl border border-slate-200 object-cover"
                                                />
                                            ) : (
                                                <span className="flex size-14 shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-slate-400">
                                                    <PawPrint className="size-6" />
                                                </span>
                                            )}
                                            <div className="space-y-1">
                                                <div className="flex flex-wrap items-center gap-2">
                                                    <h4 className="font-bold text-[#0F172A] dark:text-foreground">
                                                        {a.name}
                                                    </h4>
                                                    <Badge
                                                        variant="secondary"
                                                        className="text-[10px] uppercase"
                                                    >
                                                        {a.category}
                                                    </Badge>
                                                    <Badge
                                                        variant={
                                                            a.is_active
                                                                ? 'success'
                                                                : 'outline'
                                                        }
                                                        className="text-[10px]"
                                                    >
                                                        {a.is_active
                                                            ? 'Aktif'
                                                            : 'Nonaktif'}
                                                    </Badge>
                                                    <Badge
                                                        variant="info"
                                                        className="text-[10px]"
                                                    >
                                                        {a.diseases_count ?? 0}{' '}
                                                        Penyakit
                                                    </Badge>
                                                </div>
                                                {a.description && (
                                                    <p className="text-xs text-slate-600 dark:text-muted-foreground">
                                                        {a.description}
                                                    </p>
                                                )}
                                                <p className="font-mono text-[11px] text-slate-500">
                                                    Slug: {a.slug} • Urutan:{' '}
                                                    {a.sort_order} • Ikon:{' '}
                                                    {a.icon}
                                                </p>
                                            </div>
                                        </div>
                                        <div className="flex shrink-0 items-center gap-2">
                                            <Button
                                                variant="outline"
                                                size="sm"
                                                className="gap-1.5"
                                                onClick={() =>
                                                    openEditAnimalType(a)
                                                }
                                            >
                                                <Pencil className="size-3.5" />
                                                Edit
                                            </Button>
                                            <Button
                                                variant="outline"
                                                size="sm"
                                                className="gap-1.5 border-rose-200 text-rose-600 hover:bg-rose-50"
                                                onClick={() =>
                                                    setPendingDelete({
                                                        typeLabel: 'Jenis Hewan',
                                                        name: a.name,
                                                        detail: `Slug: ${a.slug}. Pastikan jenis hewan ini tidak sedang digunakan pada data penyakit.`,
                                                        url: `/admin/keswan/animal-types/${a.id}`,
                                                    })
                                                }
                                            >
                                                <Trash2 className="size-3.5" />
                                                Hapus
                                            </Button>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        </div>
                    )}

                    {/* ==================== SECTION: GEJALA & CIRI KOTORAN ==================== */}
                    {activeSection === 'symptoms' && (
                        <div className="space-y-6 p-5">
                            <form
                                onSubmit={submitSymptom}
                                className="space-y-4 rounded-2xl border border-slate-200 bg-slate-50/60 p-4 dark:border-border dark:bg-secondary/30"
                            >
                                <h3 className="text-sm font-bold text-[#0F172A] dark:text-foreground">
                                    Tambah Gejala atau Ciri Kotoran Hewan
                                </h3>
                                <div className="grid gap-3 sm:grid-cols-3">
                                    <div className="grid gap-1 sm:col-span-2">
                                        <Label className="text-xs">
                                            Nama Gejala / Ciri Kotoran
                                        </Label>
                                        <Input
                                            value={symptomForm.data.name}
                                            onChange={(e) =>
                                                symptomForm.setData(
                                                    'name',
                                                    e.target.value,
                                                )
                                            }
                                            placeholder="Contoh: Kotoran Cair Berwarna Hijau Kehitaman"
                                            required
                                        />
                                        <InputError
                                            message={symptomForm.errors.name}
                                        />
                                    </div>
                                    <div className="grid gap-1">
                                        <Label className="text-xs">
                                            Kategori
                                        </Label>
                                        <Select
                                            value={symptomForm.data.category}
                                            onValueChange={(v) =>
                                                symptomForm.setData(
                                                    'category',
                                                    v,
                                                )
                                            }
                                        >
                                            <SelectTrigger className="h-10 rounded-xl bg-white">
                                                <SelectValue />
                                            </SelectTrigger>
                                            <SelectContent>
                                                <SelectItem value="kotoran">
                                                    Ciri Kotoran (Visual Picker)
                                                </SelectItem>
                                                <SelectItem value="fisik">
                                                    Gejala Fisik
                                                </SelectItem>
                                                <SelectItem value="perilaku">
                                                    Perilaku
                                                </SelectItem>
                                                <SelectItem value="nafsu_makan">
                                                    Nafsu Makan
                                                </SelectItem>
                                            </SelectContent>
                                        </Select>
                                        <InputError
                                            message={
                                                symptomForm.errors.category
                                            }
                                        />
                                    </div>
                                </div>

                                <div className="grid gap-3 sm:grid-cols-3">
                                    <div className="grid gap-1">
                                        <Label className="text-xs">
                                            Kode Unik (Opsional)
                                        </Label>
                                        <Input
                                            value={symptomForm.data.code}
                                            onChange={(e) =>
                                                symptomForm.setData(
                                                    'code',
                                                    e.target.value,
                                                )
                                            }
                                            placeholder="Otomatis dari nama"
                                            className="font-mono text-xs"
                                        />
                                    </div>
                                    <div className="grid gap-1 sm:col-span-2">
                                        <Label className="text-xs">
                                            Deskripsi Singkat
                                        </Label>
                                        <Input
                                            value={symptomForm.data.description}
                                            onChange={(e) =>
                                                symptomForm.setData(
                                                    'description',
                                                    e.target.value,
                                                )
                                            }
                                            placeholder="Penjelasan singkat kondisi gejala atau kotoran"
                                        />
                                    </div>
                                </div>

                                {symptomForm.data.category === 'kotoran' && (
                                    <div className="grid gap-3 rounded-xl border border-amber-200/80 bg-amber-50/50 p-3 sm:grid-cols-3 dark:border-amber-500/25 dark:bg-amber-950/20">
                                        <div className="grid gap-1">
                                            <Label className="text-xs">
                                                Warna Visual Kotoran
                                            </Label>
                                            <div className="flex items-center gap-2">
                                                <input
                                                    type="color"
                                                    value={
                                                        symptomForm.data
                                                            .visual_color ||
                                                        '#D97706'
                                                    }
                                                    onChange={(e) =>
                                                        symptomForm.setData(
                                                            'visual_color',
                                                            e.target.value,
                                                        )
                                                    }
                                                    className="h-10 w-12 cursor-pointer rounded-lg border border-slate-200 bg-white p-1"
                                                />
                                                <Input
                                                    value={
                                                        symptomForm.data
                                                            .visual_color
                                                    }
                                                    onChange={(e) =>
                                                        symptomForm.setData(
                                                            'visual_color',
                                                            e.target.value,
                                                        )
                                                    }
                                                    placeholder="#D97706"
                                                    className="font-mono text-xs"
                                                />
                                            </div>
                                        </div>
                                        <div className="grid gap-1 sm:col-span-2">
                                            <Label className="text-xs">
                                                Petunjuk Visual Kotoran (Visual
                                                Picker)
                                            </Label>
                                            <Input
                                                value={
                                                    symptomForm.data.visual_hint
                                                }
                                                onChange={(e) =>
                                                    symptomForm.setData(
                                                        'visual_hint',
                                                        e.target.value,
                                                    )
                                                }
                                                placeholder="Contoh: Encer / cair kekuningan hingga cokelat muda, bau tajam"
                                            />
                                        </div>
                                    </div>
                                )}

                                <div>
                                    <Label className="mb-2 block text-xs font-semibold">
                                        Saran Obat Terkait (Opsional — muncul
                                        sebagai rekomendasi langsung)
                                    </Label>
                                    <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                                        {medicines.map((m) => (
                                            <label
                                                key={m.id}
                                                className="flex cursor-pointer items-center gap-2 rounded-lg border border-slate-200 bg-white p-2 text-xs hover:bg-slate-50 dark:border-border dark:bg-card"
                                            >
                                                <Checkbox
                                                    checked={symptomForm.data.medicine_ids.includes(
                                                        m.id,
                                                    )}
                                                    onCheckedChange={() =>
                                                        toggleSymptomMedicine(
                                                            symptomForm,
                                                            m.id,
                                                        )
                                                    }
                                                />
                                                <span className="truncate font-medium">
                                                    {m.name}
                                                </span>
                                            </label>
                                        ))}
                                    </div>
                                </div>

                                <div className="grid gap-1.5">
                                    <Label className="text-xs">
                                        Gambar Jenis Hewan (Opsional — tampil di
                                        form Cek Keswan)
                                    </Label>
                                    <div className="flex flex-wrap items-center gap-3">
                                        {animalImagePreview && (
                                            <img
                                                src={animalImagePreview}
                                                alt="Preview hewan"
                                                className="size-14 rounded-xl border border-slate-200 object-cover"
                                            />
                                        )}
                                        <Input
                                            type="file"
                                            accept=".jpg,.jpeg,.png,.webp"
                                            onChange={(e) => {
                                                const file =
                                                    e.target.files?.[0] ?? null;
                                                animalTypeForm.setData(
                                                    'image',
                                                    file,
                                                );
                                                setAnimalImagePreview(
                                                    file
                                                        ? URL.createObjectURL(
                                                              file,
                                                          )
                                                        : null,
                                                );
                                            }}
                                            className="max-w-sm bg-white text-xs"
                                        />
                                    </div>
                                    <InputError
                                        message={animalTypeForm.errors.image}
                                    />
                                </div>

                                <label className="flex items-center gap-2 text-xs font-medium text-slate-700 dark:text-slate-300">
                                    <Checkbox
                                        checked={symptomForm.data.is_active}
                                        onCheckedChange={(c) =>
                                            symptomForm.setData(
                                                'is_active',
                                                Boolean(c),
                                            )
                                        }
                                    />
                                    Aktifkan di halaman publik Cek Keswan
                                </label>

                                <Button
                                    type="submit"
                                    disabled={symptomForm.processing}
                                    className="gap-1.5"
                                >
                                    {symptomForm.processing ? (
                                        <Spinner className="size-3.5" />
                                    ) : (
                                        <Plus className="size-3.5" />
                                    )}
                                    Simpan Gejala &amp; Saran Obat
                                </Button>
                            </form>

                            {/* Filter Kategori Gejala */}
                            <div className="flex flex-wrap items-center gap-1.5">
                                {[
                                    { key: 'ALL', label: 'Semua' },
                                    { key: 'kotoran', label: 'Ciri Kotoran' },
                                    { key: 'fisik', label: 'Gejala Fisik' },
                                    { key: 'perilaku', label: 'Perilaku' },
                                    { key: 'nafsu_makan', label: 'Nafsu Makan' },
                                ].map((tab) => (
                                    <button
                                        key={tab.key}
                                        type="button"
                                        onClick={() =>
                                            setSymptomCategoryFilter(tab.key)
                                        }
                                        className={`cursor-pointer rounded-full border px-3 py-1 text-xs font-semibold transition ${
                                            symptomCategoryFilter === tab.key
                                                ? 'border-blue-200 bg-[#EAF4FF] text-primary dark:border-primary/40 dark:bg-primary/20'
                                                : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50 dark:border-border dark:bg-card dark:text-muted-foreground'
                                        }`}
                                    >
                                        {tab.label}
                                    </button>
                                ))}
                            </div>

                            <div className="space-y-3">
                                {symptoms
                                    .filter(
                                        (s) =>
                                            symptomCategoryFilter === 'ALL' ||
                                            s.category ===
                                                symptomCategoryFilter,
                                    )
                                    .map((s) => (
                                        <div
                                            key={s.id}
                                            className="flex flex-col justify-between gap-3 rounded-xl border border-slate-200 p-4 sm:flex-row sm:items-center dark:border-border"
                                        >
                                            <div className="space-y-1.5">
                                                <div className="flex flex-wrap items-center gap-2">
                                                    {s.visual_color && (
                                                        <span
                                                            className="size-4 shrink-0 rounded-full border border-slate-300 shadow-xs"
                                                            style={{
                                                                backgroundColor:
                                                                    s.visual_color,
                                                            }}
                                                            title={`Warna visual: ${s.visual_color}`}
                                                        />
                                                    )}
                                                    <h4 className="font-bold text-[#0F172A] dark:text-foreground">
                                                        {s.name}
                                                    </h4>
                                                    <Badge
                                                        variant="secondary"
                                                        className="text-[10px] uppercase"
                                                    >
                                                        {s.category ===
                                                        'kotoran'
                                                            ? 'Ciri Kotoran'
                                                            : s.category ===
                                                                'nafsu_makan'
                                                              ? 'Nafsu Makan'
                                                              : s.category}
                                                    </Badge>
                                                    <Badge
                                                        variant={
                                                            s.is_active !==
                                                            false
                                                                ? 'success'
                                                                : 'outline'
                                                        }
                                                        className="text-[10px]"
                                                    >
                                                        {s.is_active !== false
                                                            ? 'Aktif'
                                                            : 'Nonaktif'}
                                                    </Badge>
                                                    <Badge
                                                        variant="info"
                                                        className="text-[10px]"
                                                    >
                                                        {s.diseases_count ?? 0}{' '}
                                                        Penyakit
                                                    </Badge>
                                                </div>
                                                {s.visual_hint && (
                                                    <p className="text-xs font-medium text-amber-800 dark:text-amber-300">
                                                        Petunjuk Visual:{' '}
                                                        {s.visual_hint}
                                                    </p>
                                                )}
                                                {s.description && (
                                                    <p className="text-xs text-slate-600 dark:text-muted-foreground">
                                                        {s.description}
                                                    </p>
                                                )}
                                                <div className="flex flex-wrap items-center gap-1.5">
                                                    <span className="font-mono text-[11px] text-slate-500">
                                                        Kode: {s.code}
                                                    </span>
                                                    {(s.medicines?.length ??
                                                        0) > 0 && (
                                                        <>
                                                            <span className="text-slate-300">
                                                                •
                                                            </span>
                                                            <span className="text-[11px] font-semibold text-[#0E8A9E]">
                                                                Saran Obat:
                                                            </span>
                                                            {s.medicines?.map(
                                                                (med) => (
                                                                    <Badge
                                                                        key={
                                                                            med.id
                                                                        }
                                                                        variant="outline"
                                                                        className="border-cyan-200 bg-cyan-50/70 text-[10px] text-[#0E8A9E] dark:border-cyan-500/30 dark:bg-cyan-950/30"
                                                                    >
                                                                        {
                                                                            med.name
                                                                        }
                                                                    </Badge>
                                                                ),
                                                            )}
                                                        </>
                                                    )}
                                                </div>
                                            </div>
                                            <div className="flex shrink-0 items-center gap-2">
                                                <Button
                                                    variant="outline"
                                                    size="sm"
                                                    className="gap-1.5"
                                                    onClick={() =>
                                                        openEditSymptom(s)
                                                    }
                                                >
                                                    <Pencil className="size-3.5" />
                                                    Edit
                                                </Button>
                                                <Button
                                                    variant="outline"
                                                    size="sm"
                                                    className="gap-1.5 border-rose-200 text-rose-600 hover:bg-rose-50"
                                                    onClick={() =>
                                                        setPendingDelete({
                                                            typeLabel:
                                                                'Gejala / Ciri Kotoran',
                                                            name: s.name,
                                                            detail: `Kode: ${s.code}. Relasi gejala ini dengan daftar penyakit dan saran obat terkait akan ikut terlepas.`,
                                                            url: `/admin/keswan/symptoms/${s.id}`,
                                                        })
                                                    }
                                                >
                                                    <Trash2 className="size-3.5" />
                                                    Hapus
                                                </Button>
                                            </div>
                                        </div>
                                    ))}
                            </div>
                        </div>
                    )}

                    {/* ==================== SECTION: PENYAKIT ==================== */}
                    {activeSection === 'diseases' && (
                        <div className="space-y-6 p-5">
                            <form
                                onSubmit={submitDisease}
                                className="space-y-4 rounded-2xl border border-slate-200 bg-slate-50/60 p-4 dark:border-border dark:bg-secondary/30"
                            >
                                <h3 className="text-sm font-bold text-[#0F172A] dark:text-foreground">
                                    Tambah Data Penyakit Baru
                                </h3>
                                <div className="grid gap-3 sm:grid-cols-3">
                                    <div className="grid gap-1">
                                        <Label className="text-xs">
                                            Jenis Hewan
                                        </Label>
                                        <Select
                                            value={diseaseForm.data.animal_type_id}
                                            onValueChange={(v) =>
                                                diseaseForm.setData(
                                                    'animal_type_id',
                                                    v,
                                                )
                                            }
                                        >
                                            <SelectTrigger className="h-10 rounded-xl bg-white">
                                                <SelectValue />
                                            </SelectTrigger>
                                            <SelectContent>
                                                {animalTypes.map((a) => (
                                                    <SelectItem
                                                        key={a.id}
                                                        value={String(a.id)}
                                                    >
                                                        {a.name}
                                                    </SelectItem>
                                                ))}
                                            </SelectContent>
                                        </Select>
                                    </div>
                                    <div className="grid gap-1">
                                        <Label className="text-xs">
                                            Nama Penyakit
                                        </Label>
                                        <Input
                                            value={diseaseForm.data.name}
                                            onChange={(e) =>
                                                diseaseForm.setData(
                                                    'name',
                                                    e.target.value,
                                                )
                                            }
                                            placeholder="Contoh: Mastitis Sapi Perah"
                                            required
                                        />
                                    </div>
                                    <div className="grid gap-1">
                                        <Label className="text-xs">
                                            Tingkat Urgensi
                                        </Label>
                                        <Select
                                            value={diseaseForm.data.severity}
                                            onValueChange={(v) =>
                                                diseaseForm.setData(
                                                    'severity',
                                                    v,
                                                )
                                            }
                                        >
                                            <SelectTrigger className="h-10 rounded-xl bg-white">
                                                <SelectValue />
                                            </SelectTrigger>
                                            <SelectContent>
                                                <SelectItem value="ringan">
                                                    Ringan
                                                </SelectItem>
                                                <SelectItem value="sedang">
                                                    Sedang
                                                </SelectItem>
                                                <SelectItem value="darurat">
                                                    Darurat
                                                </SelectItem>
                                            </SelectContent>
                                        </Select>
                                    </div>
                                </div>

                                <div className="grid gap-3 sm:grid-cols-2">
                                    <div className="grid gap-1">
                                        <Label className="text-xs">
                                            Deskripsi Penyakit
                                        </Label>
                                        <Input
                                            value={diseaseForm.data.description}
                                            onChange={(e) =>
                                                diseaseForm.setData(
                                                    'description',
                                                    e.target.value,
                                                )
                                            }
                                            placeholder="Penjelasan singkat penyakit"
                                            required
                                        />
                                    </div>
                                    <div className="grid gap-1">
                                        <Label className="text-xs">
                                            Penanganan Awal
                                        </Label>
                                        <Input
                                            value={diseaseForm.data.first_aid}
                                            onChange={(e) =>
                                                diseaseForm.setData(
                                                    'first_aid',
                                                    e.target.value,
                                                )
                                            }
                                            placeholder="Langkah pertolongan pertama"
                                            required
                                        />
                                    </div>
                                </div>

                                <div className="space-y-1.5">
                                    <Label className="text-xs">
                                        Pilih Gejala &amp; Ciri Kotoran Terkait
                                        (minimal 1):
                                    </Label>
                                    <div className="flex flex-wrap gap-1.5">
                                        {symptoms.map((s) => {
                                            const active =
                                                diseaseForm.data.symptom_ids.includes(
                                                    s.id,
                                                );
                                            return (
                                                <button
                                                    key={s.id}
                                                    type="button"
                                                    onClick={() =>
                                                        toggleFormArray(
                                                            diseaseForm,
                                                            'symptom_ids',
                                                            s.id,
                                                        )
                                                    }
                                                    className={`cursor-pointer rounded-full border px-2.5 py-1 text-[11px] font-medium transition ${
                                                        active
                                                            ? 'border-primary bg-[#EAF4FF] text-primary'
                                                            : 'border-slate-200 bg-white text-slate-600'
                                                    }`}
                                                >
                                                    {s.name}
                                                </button>
                                            );
                                        })}
                                    </div>
                                </div>

                                <div className="space-y-1.5">
                                    <Label className="text-xs">
                                        Pilih Saran Obat Terkait:
                                    </Label>
                                    <div className="flex flex-wrap gap-1.5">
                                        {medicines.map((m) => {
                                            const active =
                                                diseaseForm.data.medicine_ids.includes(
                                                    m.id,
                                                );
                                            return (
                                                <button
                                                    key={m.id}
                                                    type="button"
                                                    onClick={() =>
                                                        toggleFormArray(
                                                            diseaseForm,
                                                            'medicine_ids',
                                                            m.id,
                                                        )
                                                    }
                                                    className={`cursor-pointer rounded-full border px-2.5 py-1 text-[11px] font-medium transition ${
                                                        active
                                                            ? 'border-emerald-300 bg-emerald-50 text-emerald-700'
                                                            : 'border-slate-200 bg-white text-slate-600'
                                                    }`}
                                                >
                                                    {m.name}
                                                </button>
                                            );
                                        })}
                                    </div>
                                </div>

                                <div className="flex items-center justify-between pt-1">
                                    <label className="flex items-center gap-2 text-xs text-slate-700">
                                        <Checkbox
                                            checked={
                                                diseaseForm.data.is_contagious
                                            }
                                            onCheckedChange={(v) =>
                                                diseaseForm.setData(
                                                    'is_contagious',
                                                    v === true,
                                                )
                                            }
                                        />
                                        <span>Penyakit bersifat menular</span>
                                    </label>
                                    <Button
                                        type="submit"
                                        size="sm"
                                        disabled={diseaseForm.processing}
                                    >
                                        <Plus className="size-3.5" />
                                        Simpan Penyakit
                                    </Button>
                                </div>
                            </form>

                            <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-border">
                                <table className="w-full min-w-[680px] border-collapse text-left text-xs">
                                    <thead>
                                        <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-bold tracking-wider text-slate-500 uppercase">
                                            <th className="px-4 py-3">
                                                Nama Penyakit
                                            </th>
                                            <th className="px-3 py-3">Hewan</th>
                                            <th className="px-3 py-3">
                                                Urgensi
                                            </th>
                                            <th className="px-3 py-3">
                                                Gejala / Obat
                                            </th>
                                            <th className="px-4 py-3 text-right">
                                                Aksi
                                            </th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-200">
                                        {diseases.map((d) => (
                                            <tr key={d.id}>
                                                <td className="px-4 py-3 font-bold text-[#0F172A] dark:text-foreground">
                                                    {d.name}
                                                </td>
                                                <td className="px-3 py-3 text-slate-600">
                                                    {d.animal_name}
                                                </td>
                                                <td className="px-3 py-3">
                                                    <Badge
                                                        variant={
                                                            d.severity ===
                                                            'darurat'
                                                                ? 'destructive'
                                                                : d.severity ===
                                                                    'sedang'
                                                                  ? 'warning'
                                                                  : 'success'
                                                        }
                                                        className="capitalize"
                                                    >
                                                        {d.severity}
                                                    </Badge>
                                                </td>
                                                <td className="px-3 py-3 font-mono text-slate-600">
                                                    {d.symptoms_count} gejala ·{' '}
                                                    {d.medicines_count} obat
                                                </td>
                                                <td className="px-4 py-3 text-right">
                                                    <div className="inline-flex items-center gap-1.5">
                                                        <Button
                                                            type="button"
                                                            size="icon"
                                                            variant="outline"
                                                            className="size-8 border-blue-200 text-primary hover:bg-[#EAF4FF]"
                                                            title="Edit penyakit"
                                                            onClick={() =>
                                                                openEditDisease(
                                                                    d,
                                                                )
                                                            }
                                                        >
                                                            <Pencil className="size-3.5" />
                                                        </Button>
                                                        <Button
                                                            type="button"
                                                            size="icon"
                                                            variant="outline"
                                                            className="size-8 border-rose-200 text-rose-600 hover:bg-rose-50"
                                                            title="Hapus penyakit"
                                                            onClick={() =>
                                                                setPendingDelete(
                                                                    {
                                                                        typeLabel:
                                                                            'Data Penyakit',
                                                                        name: d.name,
                                                                        detail: `Hewan: ${d.animal_name}. Seluruh pemetaan gejala & obat pada penyakit ini akan ikut terhapus.`,
                                                                        url: `/admin/keswan/diseases/${d.id}`,
                                                                    },
                                                                )
                                                            }
                                                        >
                                                            <Trash2 className="size-3.5" />
                                                        </Button>
                                                    </div>
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        </div>
                    )}

                    {/* ==================== SECTION: MASTER OBAT ==================== */}
                    {activeSection === 'medicines' && (
                        <div className="space-y-6 p-5">
                            <form
                                onSubmit={submitMedicine}
                                className="space-y-4 rounded-2xl border border-slate-200 bg-slate-50/60 p-4 dark:border-border dark:bg-secondary/30"
                            >
                                <h3 className="text-sm font-bold text-[#0F172A] dark:text-foreground">
                                    Tambah Master Obat Baru
                                </h3>
                                <div className="grid gap-3 sm:grid-cols-3">
                                    <Input
                                        value={medicineForm.data.name}
                                        onChange={(e) =>
                                            medicineForm.setData(
                                                'name',
                                                e.target.value,
                                            )
                                        }
                                        placeholder="Nama Obat / Suplemen"
                                        required
                                    />
                                    <Input
                                        value={
                                            medicineForm.data.active_ingredient
                                        }
                                        onChange={(e) =>
                                            medicineForm.setData(
                                                'active_ingredient',
                                                e.target.value,
                                            )
                                        }
                                        placeholder="Bahan Aktif (opsional)"
                                    />
                                    <Select
                                        value={medicineForm.data.category}
                                        onValueChange={(v) =>
                                            medicineForm.setData('category', v)
                                        }
                                    >
                                        <SelectTrigger className="h-10 rounded-xl bg-white">
                                            <SelectValue />
                                        </SelectTrigger>
                                        <SelectContent>
                                            <SelectItem value="vitamin">
                                                Vitamin
                                            </SelectItem>
                                            <SelectItem value="elektrolit">
                                                Elektrolit
                                            </SelectItem>
                                            <SelectItem value="antiparasit">
                                                Antiparasit
                                            </SelectItem>
                                            <SelectItem value="antiseptik">
                                                Antiseptik
                                            </SelectItem>
                                            <SelectItem value="suportif">
                                                Suportif
                                            </SelectItem>
                                            <SelectItem value="antibiotik">
                                                Antibiotik
                                            </SelectItem>
                                        </SelectContent>
                                    </Select>
                                </div>
                                <Input
                                    value={medicineForm.data.dosage_note}
                                    onChange={(e) =>
                                        medicineForm.setData(
                                            'dosage_note',
                                            e.target.value,
                                        )
                                    }
                                    placeholder="Catatan penggunaan / dosis umum"
                                    required
                                />
                                <div className="flex items-center justify-between">
                                    <label className="flex items-center gap-2 text-xs text-slate-700">
                                        <Checkbox
                                            checked={
                                                medicineForm.data
                                                    .requires_vet_prescription
                                            }
                                            onCheckedChange={(v) =>
                                                medicineForm.setData(
                                                    'requires_vet_prescription',
                                                    v === true,
                                                )
                                            }
                                        />
                                        <span>
                                            Wajib resep / pengawasan dokter
                                            hewan
                                        </span>
                                    </label>
                                    <Button
                                        type="submit"
                                        size="sm"
                                        disabled={medicineForm.processing}
                                    >
                                        <Plus className="size-3.5" />
                                        Simpan Obat
                                    </Button>
                                </div>
                            </form>

                            <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-border">
                                <table className="w-full min-w-[640px] border-collapse text-left text-xs">
                                    <thead>
                                        <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-bold tracking-wider text-slate-500 uppercase">
                                            <th className="px-4 py-3">
                                                Nama Obat
                                            </th>
                                            <th className="px-3 py-3">
                                                Kategori
                                            </th>
                                            <th className="px-3 py-3">
                                                Status Resep
                                            </th>
                                            <th className="px-4 py-3 text-right">
                                                Aksi
                                            </th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-200">
                                        {medicines.map((m) => (
                                            <tr key={m.id}>
                                                <td className="px-4 py-3">
                                                    <p className="font-bold text-[#0F172A] dark:text-foreground">
                                                        {m.name}
                                                    </p>
                                                    <p className="text-[11px] text-slate-500">
                                                        {m.dosage_note}
                                                    </p>
                                                </td>
                                                <td className="px-3 py-3 capitalize">
                                                    <Badge variant="info">
                                                        {m.category}
                                                    </Badge>
                                                </td>
                                                <td className="px-3 py-3">
                                                    {m.requires_vet_prescription ? (
                                                        <Badge variant="destructive">
                                                            Resep Dokter Hewan
                                                        </Badge>
                                                    ) : (
                                                        <Badge variant="success">
                                                            Suportif / Bebas
                                                        </Badge>
                                                    )}
                                                </td>
                                                <td className="px-4 py-3 text-right">
                                                    <div className="inline-flex items-center gap-1.5">
                                                        <Button
                                                            type="button"
                                                            size="icon"
                                                            variant="outline"
                                                            className="size-8 border-blue-200 text-primary hover:bg-[#EAF4FF]"
                                                            title="Edit obat"
                                                            onClick={() =>
                                                                openEditMedicine(
                                                                    m,
                                                                )
                                                            }
                                                        >
                                                            <Pencil className="size-3.5" />
                                                        </Button>
                                                        <Button
                                                            type="button"
                                                            size="icon"
                                                            variant="outline"
                                                            className="size-8 border-rose-200 text-rose-600 hover:bg-rose-50"
                                                            title="Hapus obat"
                                                            onClick={() =>
                                                                setPendingDelete(
                                                                    {
                                                                        typeLabel:
                                                                            'Master Obat',
                                                                        name: m.name,
                                                                        detail: `Kategori: ${m.category}. Relasi obat ini dengan penyakit & gejala akan ikut terlepas.`,
                                                                        url: `/admin/keswan/medicines/${m.id}`,
                                                                    },
                                                                )
                                                            }
                                                        >
                                                            <Trash2 className="size-3.5" />
                                                        </Button>
                                                    </div>
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        </div>
                    )}

                    {/* ==================== SECTION: ARTIKEL EDUKASI ==================== */}
                    {activeSection === 'articles' && (
                        <div className="space-y-6 p-5">
                            <form
                                onSubmit={submitArticle}
                                className="space-y-4 rounded-2xl border border-slate-200 bg-slate-50/60 p-4 dark:border-border dark:bg-secondary/30"
                            >
                                <h3 className="text-sm font-bold text-[#0F172A] dark:text-foreground">
                                    Terbitkan Berita / Edukasi Keswan Baru
                                </h3>
                                <div className="grid gap-3 sm:grid-cols-3">
                                    <div className="sm:col-span-2">
                                        <Input
                                            value={articleForm.data.title}
                                            onChange={(e) =>
                                                articleForm.setData(
                                                    'title',
                                                    e.target.value,
                                                )
                                            }
                                            placeholder="Judul Berita / Artikel Edukasi"
                                            required
                                        />
                                        <InputError
                                            message={articleForm.errors.title}
                                        />
                                    </div>
                                    <Select
                                        value={articleForm.data.category}
                                        onValueChange={(v) =>
                                            articleForm.setData('category', v)
                                        }
                                    >
                                        <SelectTrigger className="h-10 rounded-xl bg-white">
                                            <SelectValue />
                                        </SelectTrigger>
                                        <SelectContent>
                                            <SelectItem value="edukasi">
                                                Edukasi
                                            </SelectItem>
                                            <SelectItem value="pencegahan">
                                                Pencegahan
                                            </SelectItem>
                                            <SelectItem value="wabah">
                                                Kewaspadaan Wabah
                                            </SelectItem>
                                            <SelectItem value="nutrisi">
                                                Obat &amp; Nutrisi
                                            </SelectItem>
                                        </SelectContent>
                                    </Select>
                                </div>

                                <div className="grid gap-3 sm:grid-cols-2">
                                    <div>
                                        <Input
                                            value={articleForm.data.excerpt}
                                            onChange={(e) =>
                                                articleForm.setData(
                                                    'excerpt',
                                                    e.target.value,
                                                )
                                            }
                                            placeholder="Ringkasan singkat artikel"
                                            required
                                        />
                                        <InputError
                                            message={articleForm.errors.excerpt}
                                        />
                                    </div>
                                    <div className="space-y-1">
                                        <Input
                                            key={articleImageInputKey}
                                            type="file"
                                            accept="image/jpeg,image/png,image/webp"
                                            onChange={(e) => {
                                                const file =
                                                    e.target.files?.[0] ?? null;
                                                articleForm.setData(
                                                    'image',
                                                    file,
                                                );
                                                setArticlePreviewUrl(
                                                    file
                                                        ? URL.createObjectURL(
                                                              file,
                                                          )
                                                        : null,
                                                );
                                            }}
                                            className="cursor-pointer py-1.5 text-xs file:mr-3 file:rounded-lg file:border-0 file:bg-[#EAF4FF] file:px-3 file:py-1 file:text-xs file:font-semibold file:text-primary"
                                        />
                                        <InputError
                                            message={articleForm.errors.image}
                                        />
                                    </div>
                                </div>

                                {articlePreviewUrl && (
                                    <div className="flex items-center gap-3 rounded-xl border border-slate-200 bg-white p-2.5">
                                        <img
                                            src={articlePreviewUrl}
                                            alt="Pratinjau gambar artikel"
                                            className="h-14 w-24 rounded-lg object-cover"
                                        />
                                        <span className="text-xs text-slate-600">
                                            Pratinjau gambar sampul artikel
                                        </span>
                                    </div>
                                )}

                                <textarea
                                    rows={4}
                                    value={articleForm.data.content}
                                    onChange={(e) =>
                                        articleForm.setData(
                                            'content',
                                            e.target.value,
                                        )
                                    }
                                    placeholder="Isi lengkap artikel edukasi kesehatan hewan..."
                                    required
                                    className="w-full rounded-xl border border-slate-200 bg-white p-3 text-sm focus:border-primary focus:ring-2 focus:ring-primary/20 focus:outline-none dark:border-input dark:bg-card"
                                />
                                <div className="flex justify-end">
                                    <Button
                                        type="submit"
                                        size="sm"
                                        disabled={articleForm.processing}
                                    >
                                        <Plus className="size-3.5" />
                                        Terbitkan Artikel
                                    </Button>
                                </div>
                            </form>

                            <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-border">
                                <table className="w-full min-w-[680px] border-collapse text-left text-xs">
                                    <thead>
                                        <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-bold tracking-wider text-slate-500 uppercase">
                                            <th className="px-4 py-3">
                                                Gambar &amp; Judul
                                            </th>
                                            <th className="px-3 py-3">
                                                Kategori
                                            </th>
                                            <th className="px-3 py-3">
                                                Tanggal
                                            </th>
                                            <th className="px-4 py-3 text-right">
                                                Aksi
                                            </th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-200">
                                        {articles.map((a) => (
                                            <tr key={a.id}>
                                                <td className="px-4 py-3">
                                                    <div className="flex items-center gap-3">
                                                        {a.image_url ? (
                                                            <img
                                                                src={
                                                                    a.image_url
                                                                }
                                                                alt={a.title}
                                                                className="h-11 w-16 shrink-0 rounded-lg border border-slate-200 object-cover"
                                                            />
                                                        ) : (
                                                            <span className="flex h-11 w-16 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-slate-50 text-slate-400">
                                                                <ImageIcon className="size-4" />
                                                            </span>
                                                        )}
                                                        <div className="min-w-0">
                                                            <p className="font-bold text-[#0F172A] dark:text-foreground">
                                                                {a.title}
                                                            </p>
                                                            <p className="truncate text-[11px] text-slate-500">
                                                                {a.excerpt}
                                                            </p>
                                                        </div>
                                                    </div>
                                                </td>
                                                <td className="px-3 py-3 capitalize">
                                                    <Badge variant="default">
                                                        {a.category}
                                                    </Badge>
                                                </td>
                                                <td className="px-3 py-3 font-mono text-slate-500">
                                                    {a.published_at}
                                                </td>
                                                <td className="px-4 py-3 text-right">
                                                    <div className="inline-flex items-center gap-1.5">
                                                        <Button
                                                            type="button"
                                                            size="icon"
                                                            variant="outline"
                                                            className="size-8 border-blue-200 text-primary hover:bg-[#EAF4FF]"
                                                            title="Edit artikel"
                                                            onClick={() =>
                                                                openEditArticle(
                                                                    a,
                                                                )
                                                            }
                                                        >
                                                            <Pencil className="size-3.5" />
                                                        </Button>
                                                        <Button
                                                            type="button"
                                                            size="icon"
                                                            variant="outline"
                                                            className="size-8 border-rose-200 text-rose-600 hover:bg-rose-50"
                                                            title="Hapus artikel"
                                                            onClick={() =>
                                                                setPendingDelete(
                                                                    {
                                                                        typeLabel:
                                                                            'Artikel Edukasi',
                                                                        name: a.title,
                                                                        detail: `Kategori: ${a.category}. Artikel dan gambar sampulnya akan dihapus permanen.`,
                                                                        url: `/admin/keswan/articles/${a.id}`,
                                                                    },
                                                                )
                                                            }
                                                        >
                                                            <Trash2 className="size-3.5" />
                                                        </Button>
                                                    </div>
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        </div>
                    )}
                </section>
            </div>

            {/* ==================== EDIT DISEASE DIALOG ==================== */}
            {/* ==================== MODAL EDIT GEJALA & CIRI KOTORAN ==================== */}
            <Dialog
                open={Boolean(editingSymptom)}
                onOpenChange={(open) => !open && setEditingSymptom(null)}
            >
                <DialogContent className="max-h-[88vh] max-w-2xl overflow-y-auto rounded-2xl">
                    <DialogHeader>
                        <DialogTitle>
                            Edit Gejala / Ciri Kotoran &amp; Saran Obat
                        </DialogTitle>
                        <DialogDescription>
                            Perbarui detail gejala, tampilan warna kotoran, dan
                            daftar saran obat terkait.
                        </DialogDescription>
                    </DialogHeader>
                    <form onSubmit={submitEditSymptom} className="space-y-4">
                        <div className="grid gap-3 sm:grid-cols-2">
                            <div className="grid gap-1">
                                <Label className="text-xs">
                                    Nama Gejala / Ciri Kotoran
                                </Label>
                                <Input
                                    value={editSymptomForm.data.name}
                                    onChange={(e) =>
                                        editSymptomForm.setData(
                                            'name',
                                            e.target.value,
                                        )
                                    }
                                    required
                                />
                                <InputError
                                    message={editSymptomForm.errors.name}
                                />
                            </div>
                            <div className="grid gap-1">
                                <Label className="text-xs">Kategori</Label>
                                <Select
                                    value={editSymptomForm.data.category}
                                    onValueChange={(v) =>
                                        editSymptomForm.setData('category', v)
                                    }
                                >
                                    <SelectTrigger className="h-10 rounded-xl bg-white">
                                        <SelectValue />
                                    </SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="kotoran">
                                            Ciri Kotoran (Visual Picker)
                                        </SelectItem>
                                        <SelectItem value="fisik">
                                            Gejala Fisik
                                        </SelectItem>
                                        <SelectItem value="perilaku">
                                            Perilaku
                                        </SelectItem>
                                        <SelectItem value="nafsu_makan">
                                            Nafsu Makan
                                        </SelectItem>
                                    </SelectContent>
                                </Select>
                            </div>
                        </div>

                        <div className="grid gap-3 sm:grid-cols-2">
                            <div className="grid gap-1">
                                <Label className="text-xs">Kode Unik</Label>
                                <Input
                                    value={editSymptomForm.data.code}
                                    onChange={(e) =>
                                        editSymptomForm.setData(
                                            'code',
                                            e.target.value,
                                        )
                                    }
                                    className="font-mono text-xs"
                                />
                            </div>
                            <div className="grid gap-1">
                                <Label className="text-xs">
                                    Deskripsi Singkat
                                </Label>
                                <Input
                                    value={editSymptomForm.data.description}
                                    onChange={(e) =>
                                        editSymptomForm.setData(
                                            'description',
                                            e.target.value,
                                        )
                                    }
                                />
                            </div>
                        </div>

                        {editSymptomForm.data.category === 'kotoran' && (
                            <div className="grid gap-3 rounded-xl border border-amber-200/80 bg-amber-50/50 p-3 sm:grid-cols-3 dark:border-amber-500/25 dark:bg-amber-950/20">
                                <div className="grid gap-1">
                                    <Label className="text-xs">
                                        Warna Visual
                                    </Label>
                                    <div className="flex items-center gap-2">
                                        <input
                                            type="color"
                                            value={
                                                editSymptomForm.data
                                                    .visual_color || '#D97706'
                                            }
                                            onChange={(e) =>
                                                editSymptomForm.setData(
                                                    'visual_color',
                                                    e.target.value,
                                                )
                                            }
                                            className="h-10 w-12 cursor-pointer rounded-lg border border-slate-200 bg-white p-1"
                                        />
                                        <Input
                                            value={
                                                editSymptomForm.data
                                                    .visual_color
                                            }
                                            onChange={(e) =>
                                                editSymptomForm.setData(
                                                    'visual_color',
                                                    e.target.value,
                                                )
                                            }
                                            className="font-mono text-xs"
                                        />
                                    </div>
                                </div>
                                <div className="grid gap-1 sm:col-span-2">
                                    <Label className="text-xs">
                                        Petunjuk Visual Kotoran
                                    </Label>
                                    <Input
                                        value={editSymptomForm.data.visual_hint}
                                        onChange={(e) =>
                                            editSymptomForm.setData(
                                                'visual_hint',
                                                e.target.value,
                                            )
                                        }
                                    />
                                </div>
                            </div>
                        )}

                        <div>
                            <Label className="mb-2 block text-xs font-semibold">
                                Saran Obat Terkait
                            </Label>
                            <div className="grid max-h-48 gap-2 overflow-y-auto sm:grid-cols-2">
                                {medicines.map((m) => (
                                    <label
                                        key={m.id}
                                        className="flex cursor-pointer items-center gap-2 rounded-lg border border-slate-200 p-2 text-xs hover:bg-slate-50 dark:border-border"
                                    >
                                        <Checkbox
                                            checked={editSymptomForm.data.medicine_ids.includes(
                                                m.id,
                                            )}
                                            onCheckedChange={() =>
                                                toggleSymptomMedicine(
                                                    editSymptomForm,
                                                    m.id,
                                                )
                                            }
                                        />
                                        <span className="truncate font-medium">
                                            {m.name}
                                        </span>
                                    </label>
                                ))}
                            </div>
                        </div>

                        <label className="flex items-center gap-2 text-xs font-medium text-slate-700 dark:text-slate-300">
                            <Checkbox
                                checked={editSymptomForm.data.is_active}
                                onCheckedChange={(c) =>
                                    editSymptomForm.setData(
                                        'is_active',
                                        Boolean(c),
                                    )
                                }
                            />
                            Aktifkan di halaman publik Cek Keswan
                        </label>

                        <DialogFooter className="gap-2">
                            <Button
                                type="button"
                                variant="outline"
                                onClick={() => setEditingSymptom(null)}
                            >
                                Batal
                            </Button>
                            <Button
                                type="submit"
                                disabled={editSymptomForm.processing}
                                className="gap-1.5"
                            >
                                {editSymptomForm.processing ? (
                                    <Spinner className="size-3.5" />
                                ) : (
                                    <Save className="size-3.5" />
                                )}
                                Simpan Perubahan
                            </Button>
                        </DialogFooter>
                    </form>
                </DialogContent>
            </Dialog>

            {/* Modal Verifikasi Hapus Terpadu (Semua Modul Kelola Keswan) */}
            <Dialog
                open={Boolean(pendingDelete)}
                onOpenChange={(open) =>
                    !open && !pendingDeleteBusy && setPendingDelete(null)
                }
            >
                <DialogContent className="max-w-md rounded-2xl">
                    <DialogHeader>
                        <div className="flex items-center gap-3">
                            <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-rose-100 text-rose-600">
                                <AlertTriangle className="size-5" />
                            </span>
                            <div>
                                <DialogTitle className="text-base font-bold text-[#0F172A] dark:text-white">
                                    Konfirmasi Hapus {pendingDelete?.typeLabel}
                                </DialogTitle>
                                <DialogDescription className="text-xs">
                                    Tindakan ini tidak dapat dibatalkan.
                                </DialogDescription>
                            </div>
                        </div>
                    </DialogHeader>

                    {pendingDelete && (
                        <div className="space-y-2 rounded-xl border border-rose-200/80 bg-rose-50/70 p-3.5 text-xs text-rose-900 dark:border-rose-500/30 dark:bg-rose-950/30 dark:text-rose-200">
                            <p>
                                Anda yakin ingin menghapus{' '}
                                {pendingDelete.typeLabel.toLowerCase()}{' '}
                                <strong>&ldquo;{pendingDelete.name}&rdquo;</strong>
                                ?
                            </p>
                            {pendingDelete.detail && (
                                <p className="text-[11px] text-rose-700/90 dark:text-rose-300">
                                    {pendingDelete.detail}
                                </p>
                            )}
                        </div>
                    )}

                    <DialogFooter className="gap-2">
                        <Button
                            type="button"
                            variant="outline"
                            disabled={pendingDeleteBusy}
                            onClick={() => setPendingDelete(null)}
                        >
                            Batal
                        </Button>
                        <Button
                            type="button"
                            variant="destructive"
                            disabled={pendingDeleteBusy}
                            onClick={confirmPendingDelete}
                            className="gap-1.5"
                        >
                            {pendingDeleteBusy ? (
                                <Spinner className="size-3.5" />
                            ) : (
                                <Trash2 className="size-3.5" />
                            )}
                            Ya, Hapus Data
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>

            {/* ==================== MODAL EDIT JENIS HEWAN ==================== */}
            <Dialog
                open={Boolean(editingAnimalType)}
                onOpenChange={(open) => !open && setEditingAnimalType(null)}
            >
                <DialogContent className="max-h-[88vh] max-w-xl overflow-y-auto rounded-2xl">
                    <DialogHeader>
                        <DialogTitle>Edit Jenis Hewan</DialogTitle>
                        <DialogDescription>
                            Perbarui nama, kategori, ikon, urutan tampil, atau
                            status aktif jenis hewan.
                        </DialogDescription>
                    </DialogHeader>
                    <form onSubmit={submitEditAnimalType} className="space-y-4">
                        <div className="grid gap-3 sm:grid-cols-2">
                            <div className="grid gap-1">
                                <Label className="text-xs">
                                    Nama Jenis Hewan
                                </Label>
                                <Input
                                    value={editAnimalTypeForm.data.name}
                                    onChange={(e) =>
                                        editAnimalTypeForm.setData(
                                            'name',
                                            e.target.value,
                                        )
                                    }
                                    required
                                />
                                <InputError
                                    message={editAnimalTypeForm.errors.name}
                                />
                            </div>
                            <div className="grid gap-1">
                                <Label className="text-xs">Kategori</Label>
                                <Select
                                    value={editAnimalTypeForm.data.category}
                                    onValueChange={(v) =>
                                        editAnimalTypeForm.setData(
                                            'category',
                                            v,
                                        )
                                    }
                                >
                                    <SelectTrigger className="h-10 rounded-xl bg-white">
                                        <SelectValue />
                                    </SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="ternak">
                                            Ternak (Ruminansia)
                                        </SelectItem>
                                        <SelectItem value="unggas">
                                            Unggas
                                        </SelectItem>
                                        <SelectItem value="kesayangan">
                                            Hewan Kesayangan
                                        </SelectItem>
                                    </SelectContent>
                                </Select>
                            </div>
                        </div>

                        <div className="grid gap-3 sm:grid-cols-2">
                            <div className="grid gap-1">
                                <Label className="text-xs">Ikon</Label>
                                <Select
                                    value={editAnimalTypeForm.data.icon}
                                    onValueChange={(v) =>
                                        editAnimalTypeForm.setData('icon', v)
                                    }
                                >
                                    <SelectTrigger className="h-10 rounded-xl bg-white">
                                        <SelectValue />
                                    </SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="beef">
                                            Ternak Besar (beef)
                                        </SelectItem>
                                        <SelectItem value="shield">
                                            Kambing / Domba (shield)
                                        </SelectItem>
                                        <SelectItem value="bird">
                                            Unggas (bird)
                                        </SelectItem>
                                        <SelectItem value="cat">
                                            Kucing / Anjing (cat)
                                        </SelectItem>
                                        <SelectItem value="paw-print">
                                            Umum (paw-print)
                                        </SelectItem>
                                    </SelectContent>
                                </Select>
                            </div>
                            <div className="grid gap-1">
                                <Label className="text-xs">Urutan Tampil</Label>
                                <Input
                                    type="number"
                                    min={0}
                                    value={editAnimalTypeForm.data.sort_order}
                                    onChange={(e) =>
                                        editAnimalTypeForm.setData(
                                            'sort_order',
                                            e.target.value,
                                        )
                                    }
                                />
                            </div>
                        </div>

                        <div className="grid gap-1">
                            <Label className="text-xs">Deskripsi Singkat</Label>
                            <Input
                                value={editAnimalTypeForm.data.description}
                                onChange={(e) =>
                                    editAnimalTypeForm.setData(
                                        'description',
                                        e.target.value,
                                    )
                                }
                            />
                        </div>

                        <div className="grid gap-1.5">
                            <Label className="text-xs">
                                Gambar Jenis Hewan (PNG/JPG/WEBP, maks. 2 MB)
                            </Label>
                            <div className="flex flex-wrap items-center gap-3">
                                {editAnimalImagePreview && (
                                    <div className="relative">
                                        <img
                                            src={editAnimalImagePreview}
                                            alt="Preview hewan"
                                            className="size-16 rounded-xl border border-slate-200 object-cover"
                                        />
                                    </div>
                                )}
                                <div className="flex flex-1 flex-col gap-1.5">
                                    <Input
                                        type="file"
                                        accept=".jpg,.jpeg,.png,.webp"
                                        onChange={(e) => {
                                            const file =
                                                e.target.files?.[0] ?? null;
                                            editAnimalTypeForm.setData({
                                                ...editAnimalTypeForm.data,
                                                image: file,
                                                remove_image: false,
                                            });
                                            if (file) {
                                                setEditAnimalImagePreview(
                                                    URL.createObjectURL(file),
                                                );
                                            }
                                        }}
                                        className="bg-white text-xs"
                                    />
                                    {editAnimalImagePreview && (
                                        <button
                                            type="button"
                                            onClick={() => {
                                                setEditAnimalImagePreview(null);
                                                editAnimalTypeForm.setData({
                                                    ...editAnimalTypeForm.data,
                                                    image: null,
                                                    remove_image: true,
                                                });
                                            }}
                                            className="w-fit cursor-pointer text-[11px] font-semibold text-rose-600 hover:underline"
                                        >
                                            Hapus Gambar
                                        </button>
                                    )}
                                </div>
                            </div>
                            <InputError
                                message={editAnimalTypeForm.errors.image}
                            />
                        </div>

                        <label className="flex items-center gap-2 text-xs font-medium text-slate-700 dark:text-slate-300">
                            <Checkbox
                                checked={editAnimalTypeForm.data.is_active}
                                onCheckedChange={(c) =>
                                    editAnimalTypeForm.setData(
                                        'is_active',
                                        Boolean(c),
                                    )
                                }
                            />
                            Tampilkan di halaman publik Cek Keswan
                        </label>

                        <DialogFooter className="gap-2">
                            <Button
                                type="button"
                                variant="outline"
                                onClick={() => setEditingAnimalType(null)}
                            >
                                Batal
                            </Button>
                            <Button
                                type="submit"
                                disabled={editAnimalTypeForm.processing}
                                className="gap-1.5"
                            >
                                {editAnimalTypeForm.processing ? (
                                    <Spinner className="size-3.5" />
                                ) : (
                                    <Save className="size-3.5" />
                                )}
                                Simpan Perubahan
                            </Button>
                        </DialogFooter>
                    </form>
                </DialogContent>
            </Dialog>

            <Dialog
                open={Boolean(editingDisease)}
                onOpenChange={(open) => !open && setEditingDisease(null)}
            >
                <DialogContent className="max-h-[88vh] max-w-2xl overflow-y-auto rounded-2xl">
                    <DialogHeader>
                        <DialogTitle className="text-base font-bold">
                            Edit Data Penyakit
                        </DialogTitle>
                        <DialogDescription className="text-xs">
                            Perbarui informasi penyakit, gejala terkait, dan
                            daftar obat yang disarankan.
                        </DialogDescription>
                    </DialogHeader>

                    <form onSubmit={submitEditDisease} className="space-y-4">
                        <div className="grid gap-3 sm:grid-cols-3">
                            <div className="grid gap-1">
                                <Label className="text-xs">Jenis Hewan</Label>
                                <Select
                                    value={editDiseaseForm.data.animal_type_id}
                                    onValueChange={(v) =>
                                        editDiseaseForm.setData(
                                            'animal_type_id',
                                            v,
                                        )
                                    }
                                >
                                    <SelectTrigger className="h-10 rounded-xl">
                                        <SelectValue />
                                    </SelectTrigger>
                                    <SelectContent>
                                        {animalTypes.map((a) => (
                                            <SelectItem
                                                key={a.id}
                                                value={String(a.id)}
                                            >
                                                {a.name}
                                            </SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                            </div>
                            <div className="grid gap-1">
                                <Label className="text-xs">Nama Penyakit</Label>
                                <Input
                                    value={editDiseaseForm.data.name}
                                    onChange={(e) =>
                                        editDiseaseForm.setData(
                                            'name',
                                            e.target.value,
                                        )
                                    }
                                    required
                                />
                            </div>
                            <div className="grid gap-1">
                                <Label className="text-xs">
                                    Tingkat Urgensi
                                </Label>
                                <Select
                                    value={editDiseaseForm.data.severity}
                                    onValueChange={(v) =>
                                        editDiseaseForm.setData('severity', v)
                                    }
                                >
                                    <SelectTrigger className="h-10 rounded-xl">
                                        <SelectValue />
                                    </SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="ringan">
                                            Ringan
                                        </SelectItem>
                                        <SelectItem value="sedang">
                                            Sedang
                                        </SelectItem>
                                        <SelectItem value="darurat">
                                            Darurat
                                        </SelectItem>
                                    </SelectContent>
                                </Select>
                            </div>
                        </div>

                        <div className="grid gap-1">
                            <Label className="text-xs">Deskripsi</Label>
                            <textarea
                                rows={2}
                                value={editDiseaseForm.data.description}
                                onChange={(e) =>
                                    editDiseaseForm.setData(
                                        'description',
                                        e.target.value,
                                    )
                                }
                                required
                                className="w-full rounded-xl border border-slate-200 p-2.5 text-sm"
                            />
                        </div>

                        <div className="grid gap-1">
                            <Label className="text-xs">Penanganan Awal</Label>
                            <textarea
                                rows={2}
                                value={editDiseaseForm.data.first_aid}
                                onChange={(e) =>
                                    editDiseaseForm.setData(
                                        'first_aid',
                                        e.target.value,
                                    )
                                }
                                required
                                className="w-full rounded-xl border border-slate-200 p-2.5 text-sm"
                            />
                        </div>

                        <div className="space-y-1.5">
                            <Label className="text-xs">Gejala Terkait:</Label>
                            <div className="flex flex-wrap gap-1.5">
                                {symptoms.map((s) => {
                                    const active =
                                        editDiseaseForm.data.symptom_ids.includes(
                                            s.id,
                                        );
                                    return (
                                        <button
                                            key={s.id}
                                            type="button"
                                            onClick={() =>
                                                toggleFormArray(
                                                    editDiseaseForm,
                                                    'symptom_ids',
                                                    s.id,
                                                )
                                            }
                                            className={`cursor-pointer rounded-full border px-2.5 py-1 text-[11px] font-medium transition ${
                                                active
                                                    ? 'border-primary bg-[#EAF4FF] text-primary'
                                                    : 'border-slate-200 bg-white text-slate-600'
                                            }`}
                                        >
                                            {s.name}
                                        </button>
                                    );
                                })}
                            </div>
                        </div>

                        <div className="space-y-1.5">
                            <Label className="text-xs">
                                Saran Obat Terkait:
                            </Label>
                            <div className="flex flex-wrap gap-1.5">
                                {medicines.map((m) => {
                                    const active =
                                        editDiseaseForm.data.medicine_ids.includes(
                                            m.id,
                                        );
                                    return (
                                        <button
                                            key={m.id}
                                            type="button"
                                            onClick={() =>
                                                toggleFormArray(
                                                    editDiseaseForm,
                                                    'medicine_ids',
                                                    m.id,
                                                )
                                            }
                                            className={`cursor-pointer rounded-full border px-2.5 py-1 text-[11px] font-medium transition ${
                                                active
                                                    ? 'border-emerald-300 bg-emerald-50 text-emerald-700'
                                                    : 'border-slate-200 bg-white text-slate-600'
                                            }`}
                                        >
                                            {m.name}
                                        </button>
                                    );
                                })}
                            </div>
                        </div>

                        <label className="flex items-center gap-2 text-xs text-slate-700">
                            <Checkbox
                                checked={editDiseaseForm.data.is_contagious}
                                onCheckedChange={(v) =>
                                    editDiseaseForm.setData(
                                        'is_contagious',
                                        v === true,
                                    )
                                }
                            />
                            <span>Penyakit bersifat menular</span>
                        </label>

                        <DialogFooter className="gap-2">
                            <Button
                                type="button"
                                variant="outline"
                                onClick={() => setEditingDisease(null)}
                            >
                                Batal
                            </Button>
                            <Button
                                type="submit"
                                disabled={editDiseaseForm.processing}
                                className="gap-1.5"
                            >
                                {editDiseaseForm.processing ? (
                                    <Spinner className="size-3.5" />
                                ) : (
                                    <Save className="size-3.5" />
                                )}
                                Simpan Perubahan
                            </Button>
                        </DialogFooter>
                    </form>
                </DialogContent>
            </Dialog>

            {/* ==================== EDIT MEDICINE DIALOG ==================== */}
            <Dialog
                open={Boolean(editingMedicine)}
                onOpenChange={(open) => !open && setEditingMedicine(null)}
            >
                <DialogContent className="max-w-lg rounded-2xl">
                    <DialogHeader>
                        <DialogTitle className="text-base font-bold">
                            Edit Master Obat
                        </DialogTitle>
                        <DialogDescription className="text-xs">
                            Perbarui detail obat, kategori, dan catatan dosis.
                        </DialogDescription>
                    </DialogHeader>

                    <form onSubmit={submitEditMedicine} className="space-y-4">
                        <div className="grid gap-1">
                            <Label className="text-xs">Nama Obat</Label>
                            <Input
                                value={editMedicineForm.data.name}
                                onChange={(e) =>
                                    editMedicineForm.setData(
                                        'name',
                                        e.target.value,
                                    )
                                }
                                required
                            />
                        </div>

                        <div className="grid gap-3 sm:grid-cols-2">
                            <div className="grid gap-1">
                                <Label className="text-xs">Bahan Aktif</Label>
                                <Input
                                    value={
                                        editMedicineForm.data.active_ingredient
                                    }
                                    onChange={(e) =>
                                        editMedicineForm.setData(
                                            'active_ingredient',
                                            e.target.value,
                                        )
                                    }
                                />
                            </div>
                            <div className="grid gap-1">
                                <Label className="text-xs">Kategori</Label>
                                <Select
                                    value={editMedicineForm.data.category}
                                    onValueChange={(v) =>
                                        editMedicineForm.setData('category', v)
                                    }
                                >
                                    <SelectTrigger className="h-10 rounded-xl">
                                        <SelectValue />
                                    </SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="vitamin">
                                            Vitamin
                                        </SelectItem>
                                        <SelectItem value="elektrolit">
                                            Elektrolit
                                        </SelectItem>
                                        <SelectItem value="antiparasit">
                                            Antiparasit
                                        </SelectItem>
                                        <SelectItem value="antiseptik">
                                            Antiseptik
                                        </SelectItem>
                                        <SelectItem value="suportif">
                                            Suportif
                                        </SelectItem>
                                        <SelectItem value="antibiotik">
                                            Antibiotik
                                        </SelectItem>
                                    </SelectContent>
                                </Select>
                            </div>
                        </div>

                        <div className="grid gap-1">
                            <Label className="text-xs">
                                Catatan Penggunaan / Dosis
                            </Label>
                            <textarea
                                rows={3}
                                value={editMedicineForm.data.dosage_note}
                                onChange={(e) =>
                                    editMedicineForm.setData(
                                        'dosage_note',
                                        e.target.value,
                                    )
                                }
                                required
                                className="w-full rounded-xl border border-slate-200 p-2.5 text-sm"
                            />
                        </div>

                        <label className="flex items-center gap-2 text-xs text-slate-700">
                            <Checkbox
                                checked={
                                    editMedicineForm.data
                                        .requires_vet_prescription
                                }
                                onCheckedChange={(v) =>
                                    editMedicineForm.setData(
                                        'requires_vet_prescription',
                                        v === true,
                                    )
                                }
                            />
                            <span>
                                Wajib resep / pengawasan dokter hewan
                            </span>
                        </label>

                        <DialogFooter className="gap-2">
                            <Button
                                type="button"
                                variant="outline"
                                onClick={() => setEditingMedicine(null)}
                            >
                                Batal
                            </Button>
                            <Button
                                type="submit"
                                disabled={editMedicineForm.processing}
                                className="gap-1.5"
                            >
                                {editMedicineForm.processing ? (
                                    <Spinner className="size-3.5" />
                                ) : (
                                    <Save className="size-3.5" />
                                )}
                                Simpan Perubahan
                            </Button>
                        </DialogFooter>
                    </form>
                </DialogContent>
            </Dialog>

            {/* ==================== EDIT ARTICLE DIALOG ==================== */}
            <Dialog
                open={Boolean(editingArticle)}
                onOpenChange={(open) => !open && setEditingArticle(null)}
            >
                <DialogContent className="max-h-[88vh] max-w-2xl overflow-y-auto rounded-2xl">
                    <DialogHeader>
                        <DialogTitle className="text-base font-bold">
                            Edit Artikel Edukasi Keswan
                        </DialogTitle>
                        <DialogDescription className="text-xs">
                            Perbarui judul, isi artikel, atau unggah gambar
                            sampul baru.
                        </DialogDescription>
                    </DialogHeader>

                    <form onSubmit={submitEditArticle} className="space-y-4">
                        <div className="grid gap-3 sm:grid-cols-3">
                            <div className="grid gap-1 sm:col-span-2">
                                <Label className="text-xs">Judul Artikel</Label>
                                <Input
                                    value={editArticleForm.data.title}
                                    onChange={(e) =>
                                        editArticleForm.setData(
                                            'title',
                                            e.target.value,
                                        )
                                    }
                                    required
                                />
                            </div>
                            <div className="grid gap-1">
                                <Label className="text-xs">Kategori</Label>
                                <Select
                                    value={editArticleForm.data.category}
                                    onValueChange={(v) =>
                                        editArticleForm.setData('category', v)
                                    }
                                >
                                    <SelectTrigger className="h-10 rounded-xl">
                                        <SelectValue />
                                    </SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="edukasi">
                                            Edukasi
                                        </SelectItem>
                                        <SelectItem value="pencegahan">
                                            Pencegahan
                                        </SelectItem>
                                        <SelectItem value="wabah">
                                            Kewaspadaan Wabah
                                        </SelectItem>
                                        <SelectItem value="nutrisi">
                                            Obat &amp; Nutrisi
                                        </SelectItem>
                                    </SelectContent>
                                </Select>
                            </div>
                        </div>

                        <div className="grid gap-1">
                            <Label className="text-xs">Ringkasan</Label>
                            <Input
                                value={editArticleForm.data.excerpt}
                                onChange={(e) =>
                                    editArticleForm.setData(
                                        'excerpt',
                                        e.target.value,
                                    )
                                }
                                required
                            />
                        </div>

                        <div className="space-y-2">
                            <Label className="text-xs">
                                Gambar Sampul Artikel (JPG / PNG / WEBP, maks. 3
                                MB)
                            </Label>
                            <Input
                                type="file"
                                accept="image/jpeg,image/png,image/webp"
                                onChange={(e) => {
                                    const file = e.target.files?.[0] ?? null;
                                    editArticleForm.setData('image', file);
                                    editArticleForm.setData(
                                        'remove_image',
                                        false,
                                    );
                                    if (file) {
                                        setEditArticlePreviewUrl(
                                            URL.createObjectURL(file),
                                        );
                                    }
                                }}
                                className="cursor-pointer py-1.5 text-xs file:mr-3 file:rounded-lg file:border-0 file:bg-[#EAF4FF] file:px-3 file:py-1 file:text-xs file:font-semibold file:text-primary"
                            />
                            {editArticlePreviewUrl && (
                                <div className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50 p-2.5">
                                    <img
                                        src={editArticlePreviewUrl}
                                        alt="Pratinjau sampul"
                                        className="h-16 w-28 rounded-lg object-cover"
                                    />
                                    <Button
                                        type="button"
                                        size="sm"
                                        variant="outline"
                                        className="border-rose-200 text-xs text-rose-600 hover:bg-rose-50"
                                        onClick={() => {
                                            setEditArticlePreviewUrl(null);
                                            editArticleForm.setData(
                                                'image',
                                                null,
                                            );
                                            editArticleForm.setData(
                                                'remove_image',
                                                true,
                                            );
                                        }}
                                    >
                                        Hapus Gambar
                                    </Button>
                                </div>
                            )}
                        </div>

                        <div className="grid gap-1">
                            <Label className="text-xs">Isi Artikel</Label>
                            <textarea
                                rows={5}
                                value={editArticleForm.data.content}
                                onChange={(e) =>
                                    editArticleForm.setData(
                                        'content',
                                        e.target.value,
                                    )
                                }
                                required
                                className="w-full rounded-xl border border-slate-200 p-3 text-sm"
                            />
                        </div>

                        <DialogFooter className="gap-2">
                            <Button
                                type="button"
                                variant="outline"
                                onClick={() => setEditingArticle(null)}
                            >
                                Batal
                            </Button>
                            <Button
                                type="submit"
                                disabled={editArticleForm.processing}
                                className="gap-1.5"
                            >
                                {editArticleForm.processing ? (
                                    <Spinner className="size-3.5" />
                                ) : (
                                    <Save className="size-3.5" />
                                )}
                                Simpan Perubahan
                            </Button>
                        </DialogFooter>
                    </form>
                </DialogContent>
            </Dialog>
        </>
    );
}

AdminKeswanIndex.layout = {
    breadcrumbs: [
        {
            title: 'Kelola Keswan',
            href: '/admin/keswan/penyakit',
        },
    ],
};
