<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class VisitorLog extends Model
{
    public const CATEGORIES = [
        'masyarakat_umum' => 'Masyarakat Umum',
        'petani_peternak' => 'Petani / Peternak',
        'mahasiswa' => 'Mahasiswa / Pelajar / Peneliti',
        'asn_tni_polri' => 'Pegawai ASN / TNI / POLRI',
        'bumn_bumd' => 'Pegawai BUMN / BUMD',
        'swasta_usaha' => 'Swasta / Pelaku Usaha',
        'lainnya' => 'Lainnya',
    ];

    protected $fillable = [
        'visitor_category',
        'custom_category',
        'entry_page',
        'device_type',
        'visitor_hash',
        'visited_date',
    ];

    protected function casts(): array
    {
        return [
            'visited_date' => 'date',
        ];
    }
}
