<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\KeswanConsultation;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;
use Inertia\Inertia;
use Inertia\Response;

class KeswanConsultationController extends Controller
{
    public function index(Request $request): Response
    {
        $search = trim((string) $request->input('search', ''));
        $status = strtolower(trim((string) $request->input('status', 'ALL')));
        $urgency = strtolower(trim((string) $request->input('urgency', 'ALL')));
        $perPage = (int) $request->integer('per_page', 15);
        if (! in_array($perPage, [15, 30, 50], true)) {
            $perPage = 15;
        }

        $query = KeswanConsultation::query()
            ->with(['animalType:id,name', 'answeredBy:id,name']);

        if ($search !== '') {
            $normalized = KeswanConsultation::normalizeWhatsapp($search);
            $query->where(function ($q) use ($search, $normalized) {
                $q->where('ticket_code', 'like', "%{$search}%")
                    ->orWhere('reporter_name', 'like', "%{$search}%")
                    ->orWhere('whatsapp_number', 'like', "%{$search}%")
                    ->orWhere('kecamatan', 'like', "%{$search}%")
                    ->orWhere('desa', 'like', "%{$search}%")
                    ->orWhere('question', 'like', "%{$search}%");
                if ($normalized !== '') {
                    $q->orWhere('whatsapp_normalized', 'like', "%{$normalized}%");
                }
            });
        }

        if (in_array($status, ['pending', 'answered', 'closed'], true)) {
            $query->where('status', $status);
        }

        if (in_array($urgency, ['normal', 'darurat'], true)) {
            $query->where('urgency', $urgency);
        }

        $portalUrl = url('/cek-keswan');

        $consultations = $query
            ->orderByRaw("CASE WHEN status = 'pending' AND urgency = 'darurat' THEN 0 WHEN status = 'pending' THEN 1 WHEN status = 'answered' THEN 2 ELSE 3 END")
            ->orderByDesc('created_at')
            ->paginate($perPage)
            ->withQueryString()
            ->through(function (KeswanConsultation $c) use ($portalUrl) {
                $vetLabel = $c->vet_name ?: ($c->answeredBy?->name ?? 'Dokter Hewan DKPP Indramayu');
                $waText = "Halo Bapak/Ibu {$c->reporter_name}, pertanyaan konsultasi Keswan Anda (Tiket {$c->ticket_code}) di SI Ketan AYU sudah dijawab oleh {$vetLabel}. Silakan cek jawabannya dengan memasukkan nomor WhatsApp Anda di: {$portalUrl}";

                return [
                    'id' => $c->id,
                    'ticket_code' => $c->ticket_code,
                    'reporter_name' => $c->reporter_name,
                    'whatsapp_number' => $c->whatsapp_number,
                    'whatsapp_normalized' => $c->whatsapp_normalized,
                    'kecamatan' => $c->kecamatan,
                    'desa' => $c->desa,
                    'address' => $c->address,
                    'animal_name' => $c->animalType?->name ?? 'Umum / Lainnya',
                    'urgency' => $c->urgency,
                    'question' => $c->question,
                    'photo_urls' => $c->photo_urls,
                    'status' => $c->status,
                    'answer' => $c->answer,
                    'vet_name' => $c->vet_name,
                    'answered_by_name' => $c->answeredBy?->name,
                    'created_at' => $c->created_at?->timezone('Asia/Jakarta')->translatedFormat('d M Y, H:i').' WIB',
                    'answered_at' => $c->answered_at?->timezone('Asia/Jakarta')->translatedFormat('d M Y, H:i').' WIB',
                    'wa_notify_url' => 'https://wa.me/'.$c->whatsapp_normalized.'?text='.rawurlencode($waText),
                ];
            });

        $summary = [
            'total' => KeswanConsultation::count(),
            'pending' => KeswanConsultation::where('status', 'pending')->count(),
            'urgentPending' => KeswanConsultation::where('status', 'pending')->where('urgency', 'darurat')->count(),
            'answered' => KeswanConsultation::whereIn('status', ['answered', 'closed'])->count(),
        ];

        return Inertia::render('admin/keswan/consultations', [
            'consultations' => $consultations,
            'summary' => $summary,
            'filters' => [
                'search' => $search,
                'status' => in_array($status, ['pending', 'answered', 'closed'], true) ? $status : 'ALL',
                'urgency' => in_array($urgency, ['normal', 'darurat'], true) ? $urgency : 'ALL',
                'per_page' => $perPage,
            ],
            'defaultVetName' => $request->user()?->name ? 'drh. '.$request->user()->name : 'Dokter Hewan DKPP Indramayu',
        ]);
    }

    public function reply(Request $request, KeswanConsultation $consultation): RedirectResponse
    {
        $validated = $request->validate([
            'answer' => ['required', 'string', 'min:5', 'max:4000'],
            'vet_name' => ['required', 'string', 'max:120'],
            'status' => ['required', 'in:answered,closed'],
        ]);

        $consultation->update([
            'answer' => trim($validated['answer']),
            'vet_name' => trim($validated['vet_name']),
            'status' => $validated['status'],
            'answered_by' => $request->user()?->id,
            'answered_at' => now(),
        ]);

        return back()->with('status', "Jawaban konsultasi {$consultation->ticket_code} berhasil disimpan.");
    }

    public function destroy(KeswanConsultation $consultation): RedirectResponse
    {
        foreach ($consultation->photos ?? [] as $path) {
            if (is_string($path) && $path !== '') {
                Storage::disk('public')->delete($path);
            }
        }

        $consultation->delete();

        return back()->with('status', 'Data konsultasi berhasil dihapus.');
    }
}
