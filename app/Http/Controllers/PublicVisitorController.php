<?php

namespace App\Http\Controllers;

use App\Models\VisitorLog;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

class PublicVisitorController extends Controller
{
    public function store(Request $request): JsonResponse
    {
        $allowedCategories = array_keys(VisitorLog::CATEGORIES);

        $validated = $request->validate([
            'visitor_category' => ['required', 'string', Rule::in($allowedCategories)],
            'custom_category' => ['nullable', 'string', 'max:120'],
            'entry_page' => ['nullable', 'string', 'max:120'],
        ]);

        $userAgent = (string) $request->userAgent();
        $isMobile = (bool) preg_match('/Mobile|Android|iPhone|iPad|iPod|Opera Mini|IEMobile/i', $userAgent);
        $deviceType = $isMobile ? 'mobile' : 'desktop';

        $today = now()->timezone('Asia/Jakarta')->toDateString();
        $visitorHash = hash('sha256', ($request->ip() ?? '0.0.0.0').'|'.$userAgent.'|'.$today.'|'.config('app.key'));

        $entryPage = $validated['entry_page'] ?: '/';
        if (! str_starts_with($entryPage, '/')) {
            $entryPage = '/'.$entryPage;
        }

        // Prevent duplicate spam from same visitor on same day; update category if resubmitted
        VisitorLog::updateOrCreate(
            [
                'visitor_hash' => $visitorHash,
                'visited_date' => $today,
            ],
            [
                'visitor_category' => $validated['visitor_category'],
                'custom_category' => $validated['visitor_category'] === 'lainnya'
                    ? trim((string) ($validated['custom_category'] ?? '')) ?: null
                    : null,
                'entry_page' => $entryPage,
                'device_type' => $deviceType,
            ],
        );

        return response()->json([
            'status' => 'ok',
            'message' => 'Terima kasih atas partisipasi Anda.',
        ]);
    }
}
