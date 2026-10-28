<?php

namespace App\Http\Requests;

use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;

class CheckCoordinateRequest extends FormRequest
{
    /**
     * Determine if the user is authorized to make this request.
     */
    public function authorize(): bool
    {
        return true;
    }

    /**
     * Get the validation rules that apply to the request.
     *
     * @return array<string, ValidationRule|array<mixed>|string>
     */
    public function rules(): array
    {
        return [
            'latitude' => ['required', 'numeric', 'between:-90,90'],
            'longitude' => ['required', 'numeric', 'between:-180,180'],
            'year' => ['nullable', 'integer', 'between:2000,2100'],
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
            'latitude.required' => 'Titik koordinat Latitude wajib diisi.',
            'latitude.numeric' => 'Latitude harus berupa angka desimal.',
            'latitude.between' => 'Latitude harus berada pada rentang -90 hingga 90.',
            'longitude.required' => 'Titik koordinat Longitude wajib diisi.',
            'longitude.numeric' => 'Longitude harus berupa angka desimal.',
            'longitude.between' => 'Longitude harus berada pada rentang -180 hingga 180.',
        ];
    }
}
