import { Head, router, useForm } from '@inertiajs/react';
import {
    Activity,
    BookOpen,
    ImageIcon,
    Pencil,
    Pill,
    Plus,
    Save,
    Stethoscope,
    Trash2,
} from 'lucide-react';
import { type FormEvent, useState } from 'react';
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
    name: string;
}

interface Symptom {
    id: number;
    code: string;
    name: string;
    category: string;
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
    activeSection: 'diseases' | 'medicines' | 'articles';
    animalTypes: AnimalType[];
    symptoms: Symptom[];
    medicines: Medicine[];
    diseases: Disease[];
    articles: Article[];
    stats: {
        totalDiseases: number;
        totalMedicines: number;
        totalSymptoms: number;
        totalArticles: number;
        totalChecks: number;
    };
}

const SECTION_META: Record<
    'diseases' | 'medicines' | 'articles',
    { title: string; subtitle: string }
> = {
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

                    <div className="grid grid-cols-2 gap-3 px-4 py-3 lg:grid-cols-4">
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
                                                                router.delete(
                                                                    `/admin/keswan/diseases/${d.id}`,
                                                                    {
                                                                        preserveScroll: true,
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
                                                                router.delete(
                                                                    `/admin/keswan/medicines/${m.id}`,
                                                                    {
                                                                        preserveScroll: true,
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
                                                                router.delete(
                                                                    `/admin/keswan/articles/${a.id}`,
                                                                    {
                                                                        preserveScroll: true,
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
