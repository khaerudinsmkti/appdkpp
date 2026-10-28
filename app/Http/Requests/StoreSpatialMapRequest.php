<?php

namespace App\Http\Requests;

use App\Models\SpatialMap;
use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class StoreSpatialMapRequest extends FormRequest
{
    /**
     * Determine if the user is authorized to make this request.
     */
    public function authorize(): bool
    {
        return $this->user() !== null;
    }

    /**
     * Get the validation rules that apply to the request.
     *
     * @return array<string, ValidationRule|array<mixed>|string>
     */
    public function rules(): array
    {
        return [
            'type' => ['required', 'string', Rule::in([SpatialMap::TYPE_LP2B, SpatialMap::TYPE_LSD])],
            'year' => ['required', 'integer', 'min:2000', 'max:2100'],
            'kecamatan' => ['required', 'string', 'max:100'],
            'name' => ['required', 'string', 'max:255'],
            'description' => ['nullable', 'string', 'max:1000'],
            'is_active' => ['nullable', 'boolean'],
            'replace_existing' => ['nullable', 'boolean'],
            'geojson_file' => ['nullable', 'file', 'max:51200', 'required_without_all:geojson_payload,upload_id'],
            'geojson_payload' => ['nullable', 'string', 'required_without_all:geojson_file,upload_id'],
            'upload_id' => ['nullable', 'string', 'max:100', 'regex:/^[A-Za-z0-9_-]+$/', 'required_without_all:geojson_file,geojson_payload'],
            'payload_encoding' => ['nullable', 'string', 'max:30'],
            'original_filename' => ['nullable', 'string', 'max:255'],
            'source_format' => ['nullable', 'string', 'max:20'],
        ];
    }

    /**
     * Get custom validation messages.
     *
     * @return array<string, string>
     */
    public function messages(): array
    {
        return [
            'type.required' => 'Kategori peta (LP2B atau LSD) wajib dipilih.',
            'type.in' => 'Kategori peta harus LP2B atau LSD.',
            'year.required' => 'Tahun pemutakhiran peta wajib diisi.',
            'year.integer' => 'Tahun peta harus berupa angka.',
            'kecamatan.required' => 'Wilayah Kecamatan wajib dipilih.',
            'name.required' => 'Nama peta wajib diisi.',
            'geojson_file.required' => 'File peta spasial (.kmz, .kml, .geojson, atau .json) wajib diunggah.',
            'geojson_file.required_without_all' => 'File peta spasial (.kmz, .kml, .geojson, atau .json) wajib dipilih terlebih dahulu.',
            'geojson_file.uploaded' => 'Gagal mengunggah file ke server. Silakan tunggu konversi otomatis selesai lalu klik Simpan.',
            'geojson_file.max' => 'Ukuran file peta spasial maksimal 50 MB.',
            'geojson_payload.required_without_all' => 'Data GeoJSON hasil konversi wajib tersedia jika file tidak dikirim langsung.',
            'upload_id.required_without_all' => 'Data peta belum selesai diproses. Silakan pilih ulang file KMZ/GeoJSON Anda.',
        ];
    }
}
