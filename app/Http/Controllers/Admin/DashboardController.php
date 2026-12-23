<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\Disease;
use App\Models\KeswanCheckLog;
use App\Models\SpatialMap;
use App\Models\VisitorLog;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Inertia\Inertia;
use Inertia\Response;
use Symfony\Component\HttpFoundation\StreamedResponse;

class DashboardController extends Controller
{
    public function index(Request $request): Response
    {
        $days = (int) $request->integer('days', 30);
        if (! in_array($days, [7, 30, 90, 365], true)) {
            $days = 30;
        }

        $today = now()->timezone('Asia/Jakarta')->toDateString();
        $sinceDate = now()->timezone('Asia/Jakarta')->subDays($days - 1)->toDateString();

        $totalVisitors = VisitorLog::count();
        $todayVisitors = VisitorLog::where('visited_date', $today)->count();
        $periodVisitors = VisitorLog::where('visited_date', '>=', $sinceDate)->count();

        // Category breakdown (within selected period)
        $rawCategoryCounts = VisitorLog::query()
            ->select('visitor_category', DB::raw('COUNT(*) as total'))
            ->where('visited_date', '>=', $sinceDate)
            ->groupBy('visitor_category')
            ->pluck('total', 'visitor_category')
            ->all();

        $categoryBreakdown = collect(VisitorLog::CATEGORIES)
            ->map(function (string $label, string $key) use ($rawCategoryCounts, $periodVisitors): array {
                $count = (int) ($rawCategoryCounts[$key] ?? 0);
                $percent = $periodVisitors > 0 ? round(($count / $periodVisitors) * 100, 1) : 0;

                return [
                    'key' => $key,
                    'label' => $label,
                    'count' => $count,
                    'percent' => $percent,
                ];
            })
            ->sortByDesc('count')
            ->values()
            ->all();

        // Daily trend (last 14 days for crisp bar chart)
        $trendDays = min($days, 14);
        $trendStart = now()->timezone('Asia/Jakarta')->subDays($trendDays - 1);
        $rawDaily = VisitorLog::query()
            ->select('visited_date', DB::raw('COUNT(*) as total'))
            ->where('visited_date', '>=', $trendStart->toDateString())
            ->groupBy('visited_date')
            ->pluck('total', 'visited_date')
            ->all();

        $dailyTrend = [];
        for ($i = 0; $i < $trendDays; $i++) {
            $dateObj = $trendStart->copy()->addDays($i);
            $dateKey = $dateObj->toDateString();
            $dailyTrend[] = [
                'date' => $dateKey,
                'label' => $dateObj->format('d M'),
                'count' => (int) ($rawDaily[$dateKey] ?? 0),
            ];
        }

        // Device & Entry Page breakdown
        $mobileCount = VisitorLog::where('visited_date', '>=', $sinceDate)
            ->where('device_type', 'mobile')
            ->count();
        $desktopCount = max(0, $periodVisitors - $mobileCount);

        $rawPages = VisitorLog::query()
            ->select('entry_page', DB::raw('COUNT(*) as total'))
            ->where('visited_date', '>=', $sinceDate)
            ->groupBy('entry_page')
            ->orderByDesc('total')
            ->limit(5)
            ->get()
            ->map(fn ($row) => [
                'path' => $row->entry_page,
                'label' => match ($row->entry_page) {
                    '/' => 'Portal Utama (Beranda)',
                    '/peta-lp2b' => 'Peta & Cek LP2B & LSD',
                    '/cek-keswan' => 'Cek Keswan',
                    default => $row->entry_page,
                },
                'count' => (int) $row->total,
                'percent' => $periodVisitors > 0 ? round(((int) $row->total / $periodVisitors) * 100, 1) : 0,
            ])
            ->values()
            ->all();

        return Inertia::render('dashboard', [
            'selectedDays' => $days,
            'visitorStats' => [
                'total' => $totalVisitors,
                'today' => $todayVisitors,
                'period' => $periodVisitors,
                'mobile' => $mobileCount,
                'desktop' => $desktopCount,
                'categories' => $categoryBreakdown,
                'dailyTrend' => $dailyTrend,
                'pages' => $rawPages,
            ],
            'portalStats' => [
                'activeMaps' => SpatialMap::where('is_active', true)->count(),
                'activeDiseases' => Disease::where('is_active', true)->count(),
                'keswanChecks' => KeswanCheckLog::count(),
            ],
        ]);
    }

    public function exportVisitorsCsv(Request $request): StreamedResponse
    {
        $days = (int) $request->integer('days', 30);
        if (! in_array($days, [7, 30, 90, 365], true)) {
            $days = 30;
        }

        $sinceDate = now()->timezone('Asia/Jakarta')->subDays($days - 1)->toDateString();
        $filename = 'rekap-pengunjung-dkpp-'.now()->timezone('Asia/Jakarta')->format('Ymd').'.csv';

        return response()->streamDownload(function () use ($sinceDate): void {
            $handle = fopen('php://output', 'w');
            if ($handle === false) {
                return;
            }

            // UTF-8 BOM for Excel compatibility
            fwrite($handle, "\xEF\xBB\xBF");
            fputcsv($handle, [
                'Tanggal',
                'Waktu (WIB)',
                'Kategori Pengunjung',
                'Keterangan Lainnya',
                'Halaman Masuk',
                'Perangkat',
            ]);

            VisitorLog::query()
                ->where('visited_date', '>=', $sinceDate)
                ->orderByDesc('created_at')
                ->chunk(500, function ($logs) use ($handle): void {
                    foreach ($logs as $log) {
                        fputcsv($handle, [
                            $log->visited_date?->format('Y-m-d') ?? '-',
                            $log->created_at?->timezone('Asia/Jakarta')->format('H:i:s') ?? '-',
                            VisitorLog::CATEGORIES[$log->visitor_category] ?? $log->visitor_category,
                            $log->custom_category ?? '-',
                            $log->entry_page,
                            ucfirst($log->device_type),
                        ]);
                    }
                });

            fclose($handle);
        }, $filename, [
            'Content-Type' => 'text/csv; charset=UTF-8',
        ]);
    }
}
