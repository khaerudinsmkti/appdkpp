import { Head, router, useForm, usePage } from '@inertiajs/react';
import {
    AlertTriangle,
    CheckCircle2,
    ChevronLeft,
    ChevronRight,
    Clock,
    ExternalLink,
    MessageSquareHeart,
    MessageSquareReply,
    Search,
    Send,
    Stethoscope,
    Trash2,
} from 'lucide-react';
import { type FormEvent, useState } from 'react';
import { toast } from 'sonner';
import { PageBanner } from '@/components/page-banner';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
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
import { Spinner } from '@/components/ui/spinner';

interface ConsultationRow {
    id: number;
    ticket_code: string;
    reporter_name: string;
    whatsapp_number: string;
    whatsapp_normalized: string;
    kecamatan: string;
    desa: string;
    address: string;
    animal_name: string;
    urgency: 'normal' | 'darurat';
    question: string;
    photo_urls: string[];
    status: 'pending' | 'answered' | 'closed';
    answer: string | null;
    vet_name: string | null;
    answered_by_name: string | null;
    created_at: string;
    answered_at: string | null;
    wa_notify_url: string;
}

interface PaginationLink {
    url: string | null;
    label: string;
    active: boolean;
}

interface PaginatedConsultations {
    data: ConsultationRow[];
    current_page: number;
    last_page: number;
    per_page: number;
    total: number;
    from: number | null;
    to: number | null;
    prev_page_url: string | null;
    next_page_url: string | null;
    links: PaginationLink[];
}

interface AdminConsultationsProps {
    consultations: PaginatedConsultations;
    summary: {
        total: number;
        pending: number;
        urgentPending: number;
        answered: number;
    };
    filters: {
        search: string;
        status: string;
        urgency: string;
        per_page: number;
    };
    defaultVetName: string;
}

export default function AdminKeswanConsultations({
    consultations,
    summary,
    filters,
    defaultVetName,
}: AdminConsultationsProps) {
    const { auth } = usePage().props;
    const canReply = (auth?.permissions ?? []).includes(
        'keswan_consultation.reply',
    );

    const [search, setSearch] = useState(filters.search);
    const [statusFilter, setStatusFilter] = useState(filters.status || 'ALL');
    const [urgencyFilter, setUrgencyFilter] = useState(
        filters.urgency || 'ALL',
    );

    const [activeItem, setActiveItem] = useState<ConsultationRow | null>(null);
    const [lightboxUrl, setLightboxUrl] = useState<string | null>(null);
    const [deletingItem, setDeletingItem] = useState<ConsultationRow | null>(
        null,
    );
    const [deletingBusy, setDeletingBusy] = useState(false);

    const replyForm = useForm({
        answer: '',
        vet_name: defaultVetName,
        status: 'answered' as 'answered' | 'closed',
    });

    const applyFilter = (e?: FormEvent) => {
        e?.preventDefault();
        router.get(
            '/admin/keswan/konsultasi',
            {
                search: search.trim() || undefined,
                status: statusFilter !== 'ALL' ? statusFilter : undefined,
                urgency: urgencyFilter !== 'ALL' ? urgencyFilter : undefined,
            },
            { preserveScroll: true, preserveState: true },
        );
    };

    const goToUrl = (url: string | null) => {
        if (!url) return;
        router.get(url, {}, { preserveScroll: true, preserveState: true });
    };

    const openReplyModal = (item: ConsultationRow) => {
        setActiveItem(item);
        replyForm.setData({
            answer: item.answer ?? '',
            vet_name: item.vet_name || defaultVetName,
            status: item.status === 'closed' ? 'closed' : 'answered',
        });
        replyForm.clearErrors();
    };

    const buildDirectWhatsappAnswerUrl = (
        item: ConsultationRow,
        answerText: string,
        vetName: string,
    ) => {
        const cleanAnswer = answerText.trim() || item.answer || '';
        const vetLabel = vetName.trim() || item.vet_name || defaultVetName;
        const message = cleanAnswer
            ? `Halo Bapak/Ibu ${item.reporter_name},\n\nBerikut jawaban konsultasi Kesehatan Hewan (Tiket *${item.ticket_code}*) dari *${vetLabel}* — DKPP Kabupaten Indramayu:\n\n${cleanAnswer}\n\nAnda juga dapat melihat riwayat lengkapnya di SI Ketan AYU (${window.location.origin}/cek-keswan).`
            : `Halo Bapak/Ibu ${item.reporter_name}, pertanyaan konsultasi Kesehatan Hewan (Tiket *${item.ticket_code}*) Anda telah diterima oleh ${vetLabel} — DKPP Kabupaten Indramayu.`;

        return `https://wa.me/${item.whatsapp_normalized}?text=${encodeURIComponent(message)}`;
    };

    const handleSubmitReply = (e: FormEvent) => {
        e.preventDefault();
        if (!activeItem) return;
        replyForm.patch(`/admin/keswan/konsultasi/${activeItem.id}/reply`, {
            preserveScroll: true,
            onSuccess: () => {
                toast.success(
                    `Jawaban konsultasi ${activeItem.ticket_code} berhasil dikirim & disimpan.`,
                );
                setActiveItem(null);
            },
            onError: () => {
                toast.error('Gagal menyimpan jawaban. Periksa isian Anda.');
            },
        });
    };

    const confirmDelete = () => {
        if (!deletingItem) return;
        const ticket = deletingItem.ticket_code;
        setDeletingBusy(true);
        router.delete(`/admin/keswan/konsultasi/${deletingItem.id}`, {
            preserveScroll: true,
            onSuccess: () => {
                toast.success(`Konsultasi ${ticket} berhasil dihapus.`);
                setDeletingItem(null);
            },
            onError: () => {
                toast.error('Gagal menghapus data konsultasi.');
            },
            onFinish: () => setDeletingBusy(false),
        });
    };

    return (
        <>
            <Head title="Konsultasi Dokter Hewan — Admin SI Ketan AYU" />

            <div className="space-y-5">
                <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-border dark:bg-card">
                    <PageBanner
                        title="Konsultasi Dokter Hewan"
                        badge={`${summary.pending} Menunggu Jawaban`}
                    />
                </div>

                {/* 4 Compact KPI Cards */}
                <div className="grid grid-cols-2 gap-3.5 lg:grid-cols-4">
                    <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs dark:border-border dark:bg-card">
                        <div className="flex items-center justify-between">
                            <span className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                                Total Konsultasi
                            </span>
                            <MessageSquareHeart className="size-4 text-primary" />
                        </div>
                        <p className="mt-1.5 text-lg font-extrabold text-[#0F172A] dark:text-white">
                            {summary.total}
                        </p>
                        <p className="text-[11px] text-slate-500">
                            Pertanyaan masuk
                        </p>
                    </div>

                    <div className="rounded-2xl border border-amber-200/80 bg-gradient-to-br from-[#FEF6D8] to-white p-4 shadow-xs dark:border-amber-500/25 dark:from-amber-950/35 dark:to-card">
                        <div className="flex items-center justify-between">
                            <span className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                                Menunggu Jawaban
                            </span>
                            <Clock className="size-4 text-[#A16207]" />
                        </div>
                        <p className="mt-1.5 text-lg font-extrabold text-[#0F172A] dark:text-white">
                            {summary.pending}
                        </p>
                        <p className="text-[11px] text-slate-500">
                            Perlu ditinjau dokter
                        </p>
                    </div>

                    <div className="rounded-2xl border border-rose-200/80 bg-gradient-to-br from-rose-50 to-white p-4 shadow-xs dark:border-rose-500/25 dark:from-rose-950/35 dark:to-card">
                        <div className="flex items-center justify-between">
                            <span className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                                Darurat (Belum Dijawab)
                            </span>
                            <AlertTriangle className="size-4 text-rose-600" />
                        </div>
                        <p className="mt-1.5 text-lg font-extrabold text-[#0F172A] dark:text-white">
                            {summary.urgentPending}
                        </p>
                        <p className="text-[11px] text-slate-500">
                            Prioritas utama
                        </p>
                    </div>

                    <div className="rounded-2xl border border-emerald-200/80 bg-gradient-to-br from-emerald-50 to-white p-4 shadow-xs dark:border-emerald-500/25 dark:from-emerald-950/35 dark:to-card">
                        <div className="flex items-center justify-between">
                            <span className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                                Sudah Dijawab
                            </span>
                            <CheckCircle2 className="size-4 text-emerald-600" />
                        </div>
                        <p className="mt-1.5 text-lg font-extrabold text-[#0F172A] dark:text-white">
                            {summary.answered}
                        </p>
                        <p className="text-[11px] text-slate-500">
                            Selesai ditangani
                        </p>
                    </div>
                </div>

                {/* Filter & Table Card */}
                <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-border dark:bg-card">
                    <form
                        onSubmit={applyFilter}
                        className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 p-4 dark:border-border"
                    >
                        <div className="flex flex-1 flex-wrap items-center gap-2.5">
                            <div className="relative min-w-[200px] flex-1 sm:max-w-xs">
                                <Search className="pointer-events-none absolute top-1/2 left-3 size-3.5 -translate-y-1/2 text-slate-400" />
                                <Input
                                    value={search}
                                    onChange={(e) => setSearch(e.target.value)}
                                    placeholder="Cari tiket, nama, WA, desa..."
                                    className="h-9 rounded-xl pl-8 text-xs"
                                />
                            </div>
                            <select
                                value={statusFilter}
                                onChange={(e) =>
                                    setStatusFilter(e.target.value)
                                }
                                className="h-9 rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-medium text-slate-700 dark:border-border dark:bg-secondary dark:text-foreground"
                            >
                                <option value="ALL">Semua Status</option>
                                <option value="pending">
                                    Menunggu Jawaban
                                </option>
                                <option value="answered">Sudah Dijawab</option>
                                <option value="closed">Selesai</option>
                            </select>
                            <select
                                value={urgencyFilter}
                                onChange={(e) =>
                                    setUrgencyFilter(e.target.value)
                                }
                                className="h-9 rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-medium text-slate-700 dark:border-border dark:bg-secondary dark:text-foreground"
                            >
                                <option value="ALL">Semua Kondisi</option>
                                <option value="darurat">Darurat</option>
                                <option value="normal">Biasa</option>
                            </select>
                            <Button
                                type="submit"
                                size="sm"
                                className="h-9 rounded-xl px-4 text-xs"
                            >
                                Terapkan
                            </Button>
                        </div>

                        <Badge variant="secondary" className="text-[11px]">
                            {consultations.total} konsultasi
                        </Badge>
                    </form>

                    <div className="overflow-x-auto">
                        <table className="w-full text-left text-xs">
                            <thead className="border-b border-slate-200 bg-slate-50 text-[11px] font-bold tracking-wider text-slate-600 uppercase dark:border-border dark:bg-secondary/40 dark:text-slate-300">
                                <tr>
                                    <th className="px-4 py-3">
                                        Tiket &amp; Pelapor
                                    </th>
                                    <th className="px-4 py-3">Wilayah</th>
                                    <th className="px-4 py-3">
                                        Hewan &amp; Pertanyaan
                                    </th>
                                    <th className="px-4 py-3">Status</th>
                                    <th className="px-4 py-3 text-right">
                                        Aksi
                                    </th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100 dark:divide-border">
                                {consultations.data.map((item) => (
                                    <tr
                                        key={item.id}
                                        className="hover:bg-slate-50/70 dark:hover:bg-secondary/20"
                                    >
                                        <td className="px-4 py-3">
                                            <div className="flex items-center gap-1.5">
                                                <code className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[10px] font-bold text-[#0B3B68] dark:bg-secondary dark:text-sky-300">
                                                    {item.ticket_code}
                                                </code>
                                                {item.urgency === 'darurat' && (
                                                    <Badge
                                                        variant="destructive"
                                                        className="text-[9px]"
                                                    >
                                                        DARURAT
                                                    </Badge>
                                                )}
                                            </div>
                                            <p className="mt-1 font-bold text-[#0F172A] dark:text-white">
                                                {item.reporter_name}
                                            </p>
                                            <p className="font-mono text-[11px] text-slate-500">
                                                {item.whatsapp_number}
                                            </p>
                                        </td>
                                        <td className="px-4 py-3">
                                            <p className="font-semibold text-slate-800 dark:text-slate-200">
                                                Desa {item.desa}
                                            </p>
                                            <p className="text-[11px] text-slate-500">
                                                Kec. {item.kecamatan}
                                            </p>
                                        </td>
                                        <td className="max-w-md px-4 py-3">
                                            <p className="text-[11px] font-bold text-primary">
                                                {item.animal_name}
                                                {item.photo_urls.length > 0 && (
                                                    <span className="ml-2 font-normal text-slate-500">
                                                        ({item.photo_urls.length}{' '}
                                                        foto)
                                                    </span>
                                                )}
                                            </p>
                                            <p className="mt-0.5 line-clamp-2 text-xs text-slate-700 dark:text-slate-300">
                                                {item.question}
                                            </p>
                                            <p className="mt-1 text-[10px] text-slate-400">
                                                {item.created_at}
                                            </p>
                                        </td>
                                        <td className="px-4 py-3">
                                            {item.status === 'pending' ? (
                                                <Badge
                                                    variant="warning"
                                                    className="gap-1 text-[10px]"
                                                >
                                                    <Clock className="size-3" />
                                                    Menunggu
                                                </Badge>
                                            ) : (
                                                <div className="space-y-0.5">
                                                    <Badge
                                                        variant="success"
                                                        className="gap-1 text-[10px]"
                                                    >
                                                        <CheckCircle2 className="size-3" />
                                                        {item.status === 'closed'
                                                            ? 'Selesai'
                                                            : 'Dijawab'}
                                                    </Badge>
                                                    {item.vet_name && (
                                                        <p className="text-[10px] text-slate-500">
                                                            {item.vet_name}
                                                        </p>
                                                    )}
                                                </div>
                                            )}
                                        </td>
                                        <td className="px-4 py-3 text-right">
                                            <div className="inline-flex items-center gap-1.5">
                                                <Button
                                                    type="button"
                                                    size="sm"
                                                    variant={
                                                        item.status ===
                                                        'pending'
                                                            ? 'default'
                                                            : 'outline'
                                                    }
                                                    className="h-8 gap-1.5 rounded-lg text-xs"
                                                    onClick={() =>
                                                        openReplyModal(item)
                                                    }
                                                >
                                                    <MessageSquareReply className="size-3.5" />
                                                    {item.status === 'pending'
                                                        ? 'Jawab'
                                                        : 'Detail'}
                                                </Button>
                                                {item.answer && (
                                                    <a
                                                        href={item.wa_notify_url}
                                                        target="_blank"
                                                        rel="noopener noreferrer"
                                                        title="Kabari pelapor via WhatsApp"
                                                        className="inline-flex h-8 items-center gap-1 rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 text-[11px] font-semibold text-emerald-700 transition hover:bg-emerald-100"
                                                    >
                                                        <ExternalLink className="size-3" />
                                                        WA
                                                    </a>
                                                )}
                                                {canReply && (
                                                    <Button
                                                        type="button"
                                                        size="icon"
                                                        variant="outline"
                                                        className="size-8 rounded-lg border-rose-200 text-rose-600 hover:bg-rose-50"
                                                        onClick={() =>
                                                            setDeletingItem(
                                                                item,
                                                            )
                                                        }
                                                    >
                                                        <Trash2 className="size-3.5" />
                                                    </Button>
                                                )}
                                            </div>
                                        </td>
                                    </tr>
                                ))}
                                {consultations.data.length === 0 && (
                                    <tr>
                                        <td
                                            colSpan={5}
                                            className="px-4 py-10 text-center text-xs text-slate-500"
                                        >
                                            Belum ada pertanyaan konsultasi yang
                                            masuk.
                                        </td>
                                    </tr>
                                )}
                            </tbody>
                        </table>
                    </div>

                    {/* Pagination Footer */}
                    {consultations.total > 0 && (
                        <div className="flex flex-col items-center justify-between gap-3 border-t border-slate-200 bg-slate-50/70 px-4 py-3 sm:flex-row dark:border-border dark:bg-secondary/30">
                            <p className="text-xs text-slate-600 dark:text-slate-300">
                                Menampilkan{' '}
                                <strong>
                                    {consultations.from ?? 0}–
                                    {consultations.to ?? 0}
                                </strong>{' '}
                                dari <strong>{consultations.total}</strong>{' '}
                                konsultasi
                            </p>
                            <div className="flex items-center gap-1">
                                <Button
                                    type="button"
                                    variant="outline"
                                    size="sm"
                                    disabled={!consultations.prev_page_url}
                                    onClick={() =>
                                        goToUrl(consultations.prev_page_url)
                                    }
                                    className="h-8 gap-1 rounded-lg px-2.5 text-xs"
                                >
                                    <ChevronLeft className="size-3.5" />
                                    Sebelumnya
                                </Button>
                                <Button
                                    type="button"
                                    variant="outline"
                                    size="sm"
                                    disabled={!consultations.next_page_url}
                                    onClick={() =>
                                        goToUrl(consultations.next_page_url)
                                    }
                                    className="h-8 gap-1 rounded-lg px-2.5 text-xs"
                                >
                                    Berikutnya
                                    <ChevronRight className="size-3.5" />
                                </Button>
                            </div>
                        </div>
                    )}
                </section>
            </div>

            {/* Modal Jawab / Detail Konsultasi */}
            <Dialog
                open={Boolean(activeItem)}
                onOpenChange={(open) => !open && setActiveItem(null)}
            >
                <DialogContent className="flex max-h-[90dvh] max-w-2xl flex-col gap-0 overflow-hidden rounded-2xl p-0">
                    {activeItem && (
                        <>
                            <div className="shrink-0 bg-gradient-to-r from-[#0A4785] via-[#1360B0] to-[#2574C7] px-6 py-4 text-white">
                                <div className="flex items-center gap-3 pr-6">
                                    <span className="flex size-10 shrink-0 items-center justify-center rounded-xl border border-white/25 bg-white/15">
                                        <Stethoscope className="size-5 text-amber-300" />
                                    </span>
                                    <DialogHeader className="space-y-0.5 text-left">
                                        <DialogTitle className="text-base font-bold text-white">
                                            Konsultasi {activeItem.ticket_code}{' '}
                                            — {activeItem.reporter_name}
                                        </DialogTitle>
                                        <DialogDescription className="text-xs text-blue-100/90">
                                            WA: {activeItem.whatsapp_number} •
                                            Desa {activeItem.desa}, Kec.{' '}
                                            {activeItem.kecamatan}
                                        </DialogDescription>
                                    </DialogHeader>
                                </div>
                            </div>

                            <div className="min-h-0 flex-1 space-y-4 overflow-y-auto bg-[#F4F7FA] p-5 dark:bg-background">
                                {/* Pelapor & Keluhan Card */}
                                <div className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4 dark:border-border dark:bg-card">
                                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                                        <span className="font-bold text-primary">
                                            Hewan: {activeItem.animal_name}
                                        </span>
                                        <span className="text-[11px] text-slate-500">
                                            Dikirim: {activeItem.created_at}
                                        </span>
                                    </div>
                                    <p className="text-[11px] text-slate-500">
                                        <strong>Alamat Lengkap:</strong>{' '}
                                        {activeItem.address}, Desa{' '}
                                        {activeItem.desa}, Kec.{' '}
                                        {activeItem.kecamatan}
                                    </p>
                                    <div className="rounded-xl bg-slate-50 p-3 text-xs leading-relaxed whitespace-pre-line text-[#0F172A] dark:bg-secondary/40 dark:text-foreground">
                                        {activeItem.question}
                                    </div>

                                    {activeItem.photo_urls.length > 0 && (
                                        <div className="space-y-1.5">
                                            <p className="text-[11px] font-semibold text-slate-600">
                                                Foto Lampiran (klik untuk
                                                perbesar):
                                            </p>
                                            <div className="flex flex-wrap gap-2">
                                                {activeItem.photo_urls.map(
                                                    (url, i) => (
                                                        <button
                                                            key={`${url}-${i}`}
                                                            type="button"
                                                            onClick={() =>
                                                                setLightboxUrl(
                                                                    url,
                                                                )
                                                            }
                                                            className="size-20 cursor-pointer overflow-hidden rounded-xl border border-slate-200 transition hover:opacity-85"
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
                                        </div>
                                    )}
                                </div>

                                {/* Reply Form */}
                                <form
                                    id="vet-reply-form"
                                    onSubmit={handleSubmitReply}
                                    className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4 dark:border-border dark:bg-card"
                                >
                                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                                        <div className="space-y-1.5">
                                            <Label className="text-xs font-semibold">
                                                Nama Dokter Hewan Penjawab
                                            </Label>
                                            <Input
                                                value={replyForm.data.vet_name}
                                                onChange={(e) =>
                                                    replyForm.setData(
                                                        'vet_name',
                                                        e.target.value,
                                                    )
                                                }
                                                disabled={!canReply}
                                                className="h-9.5 rounded-xl text-xs"
                                                required
                                            />
                                        </div>
                                        <div className="space-y-1.5">
                                            <Label className="text-xs font-semibold">
                                                Status Konsultasi
                                            </Label>
                                            <select
                                                value={replyForm.data.status}
                                                onChange={(e) =>
                                                    replyForm.setData(
                                                        'status',
                                                        e.target.value as
                                                            | 'answered'
                                                            | 'closed',
                                                    )
                                                }
                                                disabled={!canReply}
                                                className="h-9.5 w-full rounded-xl border border-slate-200 bg-white px-3 text-xs dark:border-border dark:bg-secondary"
                                            >
                                                <option value="answered">
                                                    Sudah Dijawab
                                                </option>
                                                <option value="closed">
                                                    Selesai / Ditutup
                                                </option>
                                            </select>
                                        </div>
                                    </div>

                                    <div className="space-y-1.5">
                                        <Label className="text-xs font-semibold">
                                            Jawaban / Saran Medis Dokter Hewan
                                        </Label>
                                        <textarea
                                            rows={5}
                                            value={replyForm.data.answer}
                                            onChange={(e) =>
                                                replyForm.setData(
                                                    'answer',
                                                    e.target.value,
                                                )
                                            }
                                            disabled={!canReply}
                                            placeholder="Tuliskan analisis awal, saran pertolongan pertama, rekomendasi obat, atau jadwal pemeriksaan langsung ke Puskeswan..."
                                            className="w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 text-xs leading-relaxed focus:border-primary focus:bg-white focus:outline-none dark:border-border dark:bg-secondary"
                                            required
                                        />
                                    </div>
                                </form>
                            </div>

                            <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-t border-slate-200 bg-white px-5 py-3.5 dark:border-border dark:bg-card">
                                <a
                                    href={buildDirectWhatsappAnswerUrl(
                                        activeItem,
                                        replyForm.data.answer,
                                        replyForm.data.vet_name,
                                    )}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 text-xs font-bold text-white shadow-xs transition hover:bg-emerald-700"
                                >
                                    <ExternalLink className="size-3.5" />
                                    Kirim Jawaban ke WhatsApp
                                </a>

                                <div className="flex items-center gap-2">
                                    <Button
                                        type="button"
                                        variant="outline"
                                        size="sm"
                                        className="h-9 rounded-xl px-4 text-xs"
                                        onClick={() => setActiveItem(null)}
                                    >
                                        Tutup
                                    </Button>
                                    {canReply && (
                                        <Button
                                            type="submit"
                                            form="vet-reply-form"
                                            size="sm"
                                            disabled={replyForm.processing}
                                            className="h-9 gap-1.5 rounded-xl px-4 text-xs font-bold"
                                        >
                                            {replyForm.processing ? (
                                                <Spinner className="size-3.5" />
                                            ) : (
                                                <Send className="size-3.5" />
                                            )}
                                            Kirim Jawaban
                                        </Button>
                                    )}
                                </div>
                            </div>
                        </>
                    )}
                </DialogContent>
            </Dialog>

            {/* Lightbox */}
            <Dialog
                open={Boolean(lightboxUrl)}
                onOpenChange={(open) => !open && setLightboxUrl(null)}
            >
                <DialogContent className="max-w-2xl rounded-2xl p-3">
                    <DialogHeader className="sr-only">
                        <DialogTitle>Pratinjau Foto Lampiran</DialogTitle>
                    </DialogHeader>
                    {lightboxUrl && (
                        <img
                            src={lightboxUrl}
                            alt="Foto lampiran"
                            className="max-h-[78vh] w-full rounded-xl object-contain"
                        />
                    )}
                </DialogContent>
            </Dialog>

            {/* Konfirmasi Hapus */}
            <Dialog
                open={Boolean(deletingItem)}
                onOpenChange={(open) =>
                    !open && !deletingBusy && setDeletingItem(null)
                }
            >
                <DialogContent className="max-w-md rounded-2xl">
                    <DialogHeader>
                        <div className="flex items-center gap-3">
                            <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-rose-100 text-rose-600">
                                <AlertTriangle className="size-5" />
                            </span>
                            <div>
                                <DialogTitle className="text-base font-bold">
                                    Konfirmasi Hapus Konsultasi
                                </DialogTitle>
                                <DialogDescription className="text-xs">
                                    Tindakan ini tidak dapat dibatalkan.
                                </DialogDescription>
                            </div>
                        </div>
                    </DialogHeader>
                    {deletingItem && (
                        <p className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-900">
                            Hapus data konsultasi{' '}
                            <strong>{deletingItem.ticket_code}</strong> milik{' '}
                            <strong>{deletingItem.reporter_name}</strong> beserta
                            seluruh foto lampirannya?
                        </p>
                    )}
                    <DialogFooter className="gap-2">
                        <Button
                            type="button"
                            variant="outline"
                            disabled={deletingBusy}
                            onClick={() => setDeletingItem(null)}
                        >
                            Batal
                        </Button>
                        <Button
                            type="button"
                            variant="destructive"
                            disabled={deletingBusy}
                            onClick={confirmDelete}
                            className="gap-1.5"
                        >
                            {deletingBusy ? (
                                <Spinner className="size-3.5" />
                            ) : (
                                <Trash2 className="size-3.5" />
                            )}
                            Ya, Hapus Data
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        </>
    );
}
