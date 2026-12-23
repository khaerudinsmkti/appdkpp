<!DOCTYPE html>
<html lang="id">
<head>
    <meta charset="utf-8" />
    <title>Laporan Sebaran Tanam, Kekeringan &amp; Puso — SI Ketan AYU</title>
    <style>
        @page {
            size: A4 portrait;
            margin: 10mm 10mm 12mm 10mm;
        }
        * { box-sizing: border-box; }
        body {
            font-family: DejaVu Sans, Helvetica, Arial, sans-serif;
            color: #0F172A;
            font-size: 9.5px;
            line-height: 1.35;
            margin: 0;
            padding: 0;
        }
        .header-table {
            width: 100%;
            border-collapse: collapse;
            border-bottom: 2.5px solid #0B3B68;
            margin-bottom: 10px;
            padding-bottom: 8px;
        }
        .header-table td {
            border: none;
            vertical-align: middle;
            padding: 0 0 8px 0;
        }
        .logo-cell { width: 52px; }
        .logo-img {
            width: 44px;
            height: 44px;
            border-radius: 8px;
        }
        .title-main {
            font-size: 13.5px;
            font-weight: bold;
            color: #0B3B68;
            margin: 0 0 2px 0;
        }
        .title-sub {
            font-size: 9.5px;
            color: #475569;
            margin: 0;
        }
        .meta-right {
            text-align: right;
            font-size: 9px;
            color: #475569;
        }
        .meta-right strong { color: #0F172A; }

        .filter-strip {
            background: #EAF4FF;
            border: 1px solid #BFDBFE;
            border-radius: 6px;
            padding: 6px 10px;
            margin-bottom: 10px;
            font-size: 9px;
            color: #1E293B;
        }
        .filter-strip span {
            margin-right: 12px;
        }

        .kpi-table {
            width: 100%;
            border-collapse: separate;
            border-spacing: 6px 0;
            margin: 0 -6px 10px -6px;
        }
        .kpi-table td {
            width: 25%;
            background: #F8FAFC;
            border: 1px solid #CBD5E1;
            border-radius: 6px;
            padding: 7px 10px;
        }
        .kpi-label {
            font-size: 8px;
            font-weight: bold;
            color: #64748B;
            text-transform: uppercase;
        }
        .kpi-val {
            font-size: 13px;
            font-weight: bold;
            color: #0F172A;
            margin-top: 2px;
        }

        .data-table {
            width: 100%;
            border-collapse: separate;
            border-spacing: 0;
            border-top: 1px solid #CBD5E1;
            border-left: 1px solid #CBD5E1;
            font-size: 8px;
        }
        .data-table thead { display: table-header-group; }
        .data-table th {
            background: #0B3B68;
            color: #FFFFFF;
            font-weight: bold;
            text-align: left;
            padding: 5px 4.5px;
            border-right: 1px solid #0B3B68;
            border-bottom: 1px solid #0B3B68;
            font-size: 7.5px;
            text-transform: uppercase;
        }
        .data-table td {
            padding: 4px 4.5px;
            border-right: 1px solid #CBD5E1;
            border-bottom: 1px solid #CBD5E1;
            vertical-align: top;
        }
        .data-table tbody tr:nth-child(even) {
            background: #F8FAFC;
        }
        .num {
            text-align: right;
            white-space: nowrap;
        }
        .badge {
            display: inline-block;
            padding: 2px 6px;
            border-radius: 10px;
            font-size: 8px;
            font-weight: bold;
            background: #E2E8F0;
            color: #334155;
            white-space: nowrap;
        }
        .badge-panen { background: #FFEDD5; color: #9A3412; }
        .badge-siap { background: #FEF3C7; color: #92400E; }
        .badge-menjelang { background: #FEF9C3; color: #854D0E; }
        .badge-tumbuh { background: #DCFCE7; color: #166534; }
        .data-table tfoot td {
            font-weight: bold;
            background: #EFF6FF;
            border-top: 2px solid #0B3B68;
            color: #0F172A;
            padding: 6px 7px;
        }
        .footer-table {
            width: 100%;
            border-collapse: collapse;
            margin-top: 10px;
            border-top: 1px solid #CBD5E1;
        }
        .footer-table td {
            border: none;
            padding-top: 6px;
            font-size: 8.5px;
            color: #64748B;
        }
    </style>
</head>
<body>
    <table class="header-table">
        <tr>
            @if(!empty($logoDataUri))
                <td class="logo-cell">
                    <img src="{{ $logoDataUri }}" alt="Logo SI Ketan AYU" class="logo-img" />
                </td>
            @endif
            <td>
                <div class="title-main">SI Ketan AYU — Dinas Ketahanan Pangan dan Pertanian Kab. Indramayu</div>
                <div class="title-sub">Laporan Sebaran Luas Tanam, Kekeringan, Puso &amp; Perkiraan Panen (Level Desa &amp; Kecamatan)</div>
            </td>
            <td class="meta-right">
                <div>Tanggal Pantau: <strong>{{ $meta['ref_date'] }}</strong></div>
                <div>Dicetak: <strong>{{ $meta['printed_at'] }}</strong></div>
            </td>
        </tr>
    </table>

    <div class="filter-strip">
        <span><strong>Level:</strong> {{ $meta['level'] ?? 'Level Desa' }}</span>
        <span><strong>Mode:</strong> {{ $meta['mode'] ?? 'Fase Tanam & Panen' }}</span>
        @if(!empty($meta['phase']) && $meta['phase'] !== 'Semua Fase')
            <span><strong>Status Fase:</strong> {{ $meta['phase'] }}</span>
        @endif
        <span><strong>Tahun:</strong> {{ $meta['year'] }}</span>
        <span><strong>Musim:</strong> {{ $meta['season'] }}</span>
        <span><strong>Wilayah:</strong> {{ $meta['kecamatan'] }}</span>
        <span><strong>Komoditas:</strong> {{ $meta['commodity'] }}</span>
        @if(!empty($meta['search']))
            <span><strong>Pencarian:</strong> "{{ $meta['search'] }}"</span>
        @endif
    </div>

    <table class="kpi-table">
        <tr>
            <td>
                <div class="kpi-label">Total Luas Tanam</div>
                <div class="kpi-val">{{ number_format($totals['planting_ha'], 2, ',', '.') }} Ha</div>
            </td>
            <td>
                <div class="kpi-label">Siap / Panen Raya (&le;14 Hr)</div>
                <div class="kpi-val">{{ number_format($totals['ready_ha'], 2, ',', '.') }} Ha</div>
            </td>
            <td>
                <div class="kpi-label">Total Kekeringan</div>
                <div class="kpi-val">{{ number_format($totals['drought_ha'], 2, ',', '.') }} Ha</div>
            </td>
            <td>
                <div class="kpi-label">Total Puso</div>
                <div class="kpi-val">{{ number_format($totals['puso_ha'], 2, ',', '.') }} Ha</div>
            </td>
        </tr>
    </table>

    <table class="data-table">
        <thead>
            <tr>
                <th style="width: 28px;" class="num">No</th>
                <th>Desa / Kecamatan</th>
                <th>Komoditas</th>
                <th>Tgl Tanam</th>
                <th>Est. Panen</th>
                <th>Status Fase</th>
                <th class="num">Tanam (Ha)</th>
                <th class="num">Kering (Ha)</th>
                <th class="num">Puso (Ha)</th>
            </tr>
        </thead>
        <tbody>
            @forelse($rows as $index => $row)
                @php
                    $badgeClass = match($row['status_label']) {
                        'Panen Raya' => 'badge-panen',
                        'Siap Panen' => 'badge-siap',
                        'Menjelang Panen' => 'badge-menjelang',
                        'Generatif', 'Vegetatif' => 'badge-tumbuh',
                        default => '',
                    };
                @endphp
                <tr>
                    <td class="num">{{ $index + 1 }}</td>
                    <td>
                        @if($row['scope_level'] === 'kecamatan' || empty($row['desa']))
                            <strong>Kec. {{ $row['kecamatan'] }}</strong>
                            <div style="font-size:8px;color:#0066CC;font-weight:bold;">Rekap Kecamatan</div>
                        @else
                            <strong>{{ $row['desa'] }}</strong>
                            <div style="font-size:8px;color:#64748B;">Kec. {{ $row['kecamatan'] }}</div>
                        @endif
                    </td>
                    <td>
                        {{ $row['commodity_name'] }}
                        <div style="font-size:8px;color:#64748B;">{{ $row['season_type'] }} {{ $row['season_year'] }}</div>
                    </td>
                    <td style="white-space:nowrap;">{{ $row['planting_date'] }}</td>
                    <td style="white-space:nowrap;font-weight:bold;">{{ $row['expected_harvest_date'] }}</td>
                    <td>
                        <span class="badge {{ $badgeClass }}">{{ $row['status_label'] }}</span>
                    </td>
                    <td class="num">{{ $row['planting_area_ha'] > 0 ? number_format($row['planting_area_ha'], 2, ',', '.') : '-' }}</td>
                    <td class="num">{{ $row['drought_area_ha'] > 0 ? number_format($row['drought_area_ha'], 2, ',', '.') : '-' }}</td>
                    <td class="num">{{ $row['puso_area_ha'] > 0 ? number_format($row['puso_area_ha'], 2, ',', '.') : '-' }}</td>
                </tr>
            @empty
                <tr>
                    <td colspan="9" style="text-align:center;padding:16px;color:#64748B;">
                        Tidak ada data laporan sesuai filter yang dipilih.
                    </td>
                </tr>
            @endforelse
        </tbody>
        @if($totals['count'] > 0)
            <tfoot>
                <tr>
                    <td colspan="6">TOTAL ({{ $totals['count'] }} Laporan)</td>
                    <td class="num">{{ number_format($totals['planting_ha'], 2, ',', '.') }}</td>
                    <td class="num">{{ number_format($totals['drought_ha'], 2, ',', '.') }}</td>
                    <td class="num">{{ number_format($totals['puso_ha'], 2, ',', '.') }}</td>
                </tr>
            </tfoot>
        @endif
    </table>

    <table class="footer-table">
        <tr>
            <td>Sumber: SI Ketan AYU — Sistem Informasi Ketahanan Pangan Indramayu (DKPP Kab. Indramayu)</td>
            <td style="text-align:right;">Data bersifat indikatif lapangan sesuai laporan PPL/BPP</td>
        </tr>
    </table>
</body>
</html>
