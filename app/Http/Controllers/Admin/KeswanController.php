<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\AnimalType;
use App\Models\Disease;
use App\Models\KeswanArticle;
use App\Models\KeswanCheckLog;
use App\Models\Medicine;
use App\Models\Symptom;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Inertia\Inertia;
use Inertia\Response;

class KeswanController extends Controller
{
    public function animalTypes(): Response
    {
        return $this->renderSection('animal-types');
    }

    public function symptoms(): Response
    {
        return $this->renderSection('symptoms');
    }

    public function diseases(): Response
    {
        return $this->renderSection('diseases');
    }

    public function medicines(): Response
    {
        return $this->renderSection('medicines');
    }

    public function articles(): Response
    {
        return $this->renderSection('articles');
    }

    private function renderSection(string $activeSection): Response
    {
        $animalTypes = AnimalType::withCount('diseases')
            ->orderBy('sort_order')
            ->orderBy('id')
            ->get();
        $symptoms = Symptom::with(['medicines:id,name,category,requires_vet_prescription'])
            ->withCount('diseases')
            ->orderBy('category')
            ->orderBy('name')
            ->get()
            ->map(fn (Symptom $s) => [
                'id' => $s->id,
                'code' => $s->code,
                'name' => $s->name,
                'category' => $s->category,
                'description' => $s->description ?? '',
                'visual_color' => $s->visual_color ?? '',
                'visual_hint' => $s->visual_hint ?? '',
                'is_active' => $s->is_active,
                'diseases_count' => $s->diseases_count ?? 0,
                'medicine_ids' => $s->medicines->pluck('id')->values()->all(),
                'medicines' => $s->medicines->map(fn (Medicine $m) => [
                    'id' => $m->id,
                    'name' => $m->name,
                    'category' => $m->category,
                    'requires_vet_prescription' => $m->requires_vet_prescription,
                ])->values()->all(),
            ]);
        $medicines = Medicine::orderBy('category')->orderBy('name')->get();

        $diseases = Disease::with(['animalType:id,name', 'symptoms:id,name,category', 'medicines:id,name,category,requires_vet_prescription'])
            ->orderByDesc('id')
            ->get()
            ->map(fn (Disease $d) => [
                'id' => $d->id,
                'name' => $d->name,
                'slug' => $d->slug,
                'animal_type_id' => $d->animal_type_id,
                'animal_name' => $d->animalType?->name ?? '-',
                'severity' => $d->severity,
                'is_contagious' => $d->is_contagious,
                'description' => $d->description,
                'first_aid' => $d->first_aid,
                'prevention' => $d->prevention ?? '',
                'is_active' => $d->is_active,
                'symptoms_count' => $d->symptoms->count(),
                'medicines_count' => $d->medicines->count(),
                'symptom_ids' => $d->symptoms->pluck('id')->values()->all(),
                'medicine_ids' => $d->medicines->pluck('id')->values()->all(),
            ]);

        $articles = KeswanArticle::orderByDesc('published_at')
            ->orderByDesc('id')
            ->get()
            ->map(fn (KeswanArticle $a) => [
                'id' => $a->id,
                'title' => $a->title,
                'category' => $a->category,
                'excerpt' => $a->excerpt,
                'content' => $a->content,
                'image_url' => $a->image_url,
                'author_name' => $a->author_name,
                'is_published' => $a->is_published,
                'published_at' => $a->published_at?->timezone('Asia/Jakarta')->format('d M Y') ?? '-',
            ]);

        return Inertia::render('admin/keswan/index', [
            'activeSection' => $activeSection,
            'animalTypes' => $animalTypes,
            'symptoms' => $symptoms,
            'medicines' => $medicines,
            'diseases' => $diseases,
            'articles' => $articles,
            'stats' => [
                'totalAnimalTypes' => AnimalType::count(),
                'totalDiseases' => Disease::count(),
                'totalMedicines' => Medicine::count(),
                'totalSymptoms' => Symptom::count(),
                'totalArticles' => KeswanArticle::count(),
                'totalChecks' => KeswanCheckLog::count(),
            ],
        ]);
    }

    public function storeAnimalType(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'name' => ['required', 'string', 'max:100'],
            'category' => ['required', 'in:ternak,unggas,kesayangan'],
            'description' => ['nullable', 'string', 'max:255'],
            'icon' => ['nullable', 'string', 'max:40'],
            'sort_order' => ['nullable', 'integer', 'min:0', 'max:9999'],
            'is_active' => ['boolean'],
            'image' => ['nullable', 'image', 'mimes:jpg,jpeg,png,webp', 'max:2048'],
        ]);

        $baseSlug = Str::slug($validated['name']);
        $slug = AnimalType::where('slug', $baseSlug)->exists()
            ? $baseSlug.'-'.Str::lower(Str::random(4))
            : $baseSlug;

        $imagePath = null;
        if ($request->hasFile('image')) {
            $imagePath = $request->file('image')->store('keswan-animals', 'public');
        }

        AnimalType::create([
            'slug' => $slug,
            'name' => $validated['name'],
            'category' => $validated['category'],
            'description' => $validated['description'] ?? null,
            'icon' => $validated['icon'] ?: 'paw-print',
            'image_path' => $imagePath,
            'sort_order' => (int) ($validated['sort_order'] ?? ((int) AnimalType::max('sort_order') + 1)),
            'is_active' => (bool) ($validated['is_active'] ?? true),
        ]);

        return back()->with('success', 'Jenis hewan berhasil ditambahkan.');
    }

    public function updateAnimalType(Request $request, AnimalType $animalType): RedirectResponse
    {
        $validated = $request->validate([
            'name' => ['required', 'string', 'max:100'],
            'category' => ['required', 'in:ternak,unggas,kesayangan'],
            'description' => ['nullable', 'string', 'max:255'],
            'icon' => ['nullable', 'string', 'max:40'],
            'sort_order' => ['nullable', 'integer', 'min:0', 'max:9999'],
            'is_active' => ['boolean'],
            'image' => ['nullable', 'image', 'mimes:jpg,jpeg,png,webp', 'max:2048'],
            'remove_image' => ['boolean'],
        ]);

        $imagePath = $animalType->image_path;
        if (! empty($validated['remove_image']) && $imagePath) {
            Storage::disk('public')->delete($imagePath);
            $imagePath = null;
        }
        if ($request->hasFile('image')) {
            if ($imagePath) {
                Storage::disk('public')->delete($imagePath);
            }
            $imagePath = $request->file('image')->store('keswan-animals', 'public');
        }

        $animalType->update([
            'name' => $validated['name'],
            'category' => $validated['category'],
            'description' => $validated['description'] ?? null,
            'icon' => $validated['icon'] ?: 'paw-print',
            'image_path' => $imagePath,
            'sort_order' => (int) ($validated['sort_order'] ?? $animalType->sort_order),
            'is_active' => (bool) ($validated['is_active'] ?? true),
        ]);

        return back()->with('success', 'Jenis hewan berhasil diperbarui.');
    }

    public function destroyAnimalType(AnimalType $animalType): RedirectResponse
    {
        if ($animalType->diseases()->exists()) {
            return back()->withErrors([
                'delete' => 'Jenis hewan tidak dapat dihapus karena masih digunakan oleh data penyakit.',
            ]);
        }

        if ($animalType->image_path) {
            Storage::disk('public')->delete($animalType->image_path);
        }

        $animalType->delete();

        return back()->with('success', 'Jenis hewan berhasil dihapus.');
    }

    public function storeSymptom(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'code' => ['nullable', 'string', 'max:60'],
            'name' => ['required', 'string', 'max:150'],
            'category' => ['required', 'in:fisik,kotoran,perilaku,nafsu_makan'],
            'description' => ['nullable', 'string', 'max:255'],
            'visual_color' => ['nullable', 'string', 'max:30'],
            'visual_hint' => ['nullable', 'string', 'max:180'],
            'is_active' => ['boolean'],
            'medicine_ids' => ['nullable', 'array'],
            'medicine_ids.*' => ['integer', 'exists:medicines,id'],
        ]);

        $rawCode = trim((string) ($validated['code'] ?? ''));
        $baseCode = Str::snake(Str::slug($rawCode !== '' ? $rawCode : $validated['name'], '_'));
        if ($baseCode === '') {
            $baseCode = 'gejala';
        }
        $code = Symptom::where('code', $baseCode)->exists()
            ? Str::limit($baseCode, 50, '').'_'.Str::lower(Str::random(4))
            : Str::limit($baseCode, 60, '');

        $symptom = Symptom::create([
            'code' => $code,
            'name' => $validated['name'],
            'category' => $validated['category'],
            'description' => $validated['description'] ?? null,
            'visual_color' => $validated['category'] === 'kotoran' ? ($validated['visual_color'] ?: '#D97706') : ($validated['visual_color'] ?? null),
            'visual_hint' => $validated['visual_hint'] ?? null,
            'is_active' => (bool) ($validated['is_active'] ?? true),
        ]);

        $this->syncSymptomMedicines($symptom, $validated['medicine_ids'] ?? []);

        return back()->with('success', 'Gejala & ciri kotoran berhasil ditambahkan.');
    }

    public function updateSymptom(Request $request, Symptom $symptom): RedirectResponse
    {
        $validated = $request->validate([
            'code' => ['nullable', 'string', 'max:60'],
            'name' => ['required', 'string', 'max:150'],
            'category' => ['required', 'in:fisik,kotoran,perilaku,nafsu_makan'],
            'description' => ['nullable', 'string', 'max:255'],
            'visual_color' => ['nullable', 'string', 'max:30'],
            'visual_hint' => ['nullable', 'string', 'max:180'],
            'is_active' => ['boolean'],
            'medicine_ids' => ['nullable', 'array'],
            'medicine_ids.*' => ['integer', 'exists:medicines,id'],
        ]);

        $rawCode = trim((string) ($validated['code'] ?? ''));
        $code = $symptom->code;
        if ($rawCode !== '' && $rawCode !== $symptom->code) {
            $candidate = Str::limit(Str::snake(Str::slug($rawCode, '_')), 60, '');
            if ($candidate !== '' && ! Symptom::where('code', $candidate)->whereKeyNot($symptom->id)->exists()) {
                $code = $candidate;
            }
        }

        $symptom->update([
            'code' => $code,
            'name' => $validated['name'],
            'category' => $validated['category'],
            'description' => $validated['description'] ?? null,
            'visual_color' => $validated['category'] === 'kotoran' ? ($validated['visual_color'] ?: '#D97706') : ($validated['visual_color'] ?? null),
            'visual_hint' => $validated['visual_hint'] ?? null,
            'is_active' => (bool) ($validated['is_active'] ?? true),
        ]);

        $this->syncSymptomMedicines($symptom, $validated['medicine_ids'] ?? []);

        return back()->with('success', 'Gejala & ciri kotoran berhasil diperbarui.');
    }

    public function destroySymptom(Symptom $symptom): RedirectResponse
    {
        $symptom->diseases()->detach();
        $symptom->medicines()->detach();
        $symptom->delete();

        return back()->with('success', 'Gejala & ciri kotoran berhasil dihapus.');
    }

    public function storeDisease(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'animal_type_id' => ['required', 'integer', 'exists:animal_types,id'],
            'name' => ['required', 'string', 'max:160'],
            'severity' => ['required', 'in:ringan,sedang,darurat'],
            'is_contagious' => ['boolean'],
            'description' => ['required', 'string'],
            'first_aid' => ['required', 'string'],
            'prevention' => ['nullable', 'string'],
            'symptom_ids' => ['required', 'array', 'min:1'],
            'symptom_ids.*' => ['integer', 'exists:symptoms,id'],
            'medicine_ids' => ['nullable', 'array'],
            'medicine_ids.*' => ['integer', 'exists:medicines,id'],
        ]);

        $slug = Str::slug($validated['name']).'-'.Str::lower(Str::random(4));

        $disease = Disease::create([
            'animal_type_id' => $validated['animal_type_id'],
            'slug' => $slug,
            'name' => $validated['name'],
            'severity' => $validated['severity'],
            'is_contagious' => (bool) ($validated['is_contagious'] ?? false),
            'description' => $validated['description'],
            'first_aid' => $validated['first_aid'],
            'prevention' => $validated['prevention'] ?? null,
            'is_active' => true,
        ]);

        $this->syncDiseaseRelations($disease, $validated['symptom_ids'], $validated['medicine_ids'] ?? []);

        return back()->with('success', 'Data penyakit berhasil ditambahkan.');
    }

    public function updateDisease(Request $request, Disease $disease): RedirectResponse
    {
        $validated = $request->validate([
            'animal_type_id' => ['required', 'integer', 'exists:animal_types,id'],
            'name' => ['required', 'string', 'max:160'],
            'severity' => ['required', 'in:ringan,sedang,darurat'],
            'is_contagious' => ['boolean'],
            'description' => ['required', 'string'],
            'first_aid' => ['required', 'string'],
            'prevention' => ['nullable', 'string'],
            'symptom_ids' => ['required', 'array', 'min:1'],
            'symptom_ids.*' => ['integer', 'exists:symptoms,id'],
            'medicine_ids' => ['nullable', 'array'],
            'medicine_ids.*' => ['integer', 'exists:medicines,id'],
        ]);

        $disease->update([
            'animal_type_id' => $validated['animal_type_id'],
            'name' => $validated['name'],
            'severity' => $validated['severity'],
            'is_contagious' => (bool) ($validated['is_contagious'] ?? false),
            'description' => $validated['description'],
            'first_aid' => $validated['first_aid'],
            'prevention' => $validated['prevention'] ?? null,
        ]);

        $this->syncDiseaseRelations($disease, $validated['symptom_ids'], $validated['medicine_ids'] ?? []);

        return back()->with('success', 'Data penyakit berhasil diperbarui.');
    }

    public function destroyDisease(Disease $disease): RedirectResponse
    {
        $disease->delete();

        return back()->with('success', 'Data penyakit berhasil dihapus.');
    }

    public function storeMedicine(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'name' => ['required', 'string', 'max:150'],
            'active_ingredient' => ['nullable', 'string', 'max:180'],
            'category' => ['required', 'in:vitamin,elektrolit,antiparasit,antibiotik,antiseptik,suportif'],
            'dosage_note' => ['required', 'string'],
            'requires_vet_prescription' => ['boolean'],
        ]);

        Medicine::create([
            'name' => $validated['name'],
            'active_ingredient' => $validated['active_ingredient'] ?? null,
            'category' => $validated['category'],
            'dosage_note' => $validated['dosage_note'],
            'requires_vet_prescription' => (bool) ($validated['requires_vet_prescription'] ?? false),
            'is_active' => true,
        ]);

        return back()->with('success', 'Data obat berhasil ditambahkan.');
    }

    public function updateMedicine(Request $request, Medicine $medicine): RedirectResponse
    {
        $validated = $request->validate([
            'name' => ['required', 'string', 'max:150'],
            'active_ingredient' => ['nullable', 'string', 'max:180'],
            'category' => ['required', 'in:vitamin,elektrolit,antiparasit,antibiotik,antiseptik,suportif'],
            'dosage_note' => ['required', 'string'],
            'requires_vet_prescription' => ['boolean'],
        ]);

        $medicine->update([
            'name' => $validated['name'],
            'active_ingredient' => $validated['active_ingredient'] ?? null,
            'category' => $validated['category'],
            'dosage_note' => $validated['dosage_note'],
            'requires_vet_prescription' => (bool) ($validated['requires_vet_prescription'] ?? false),
        ]);

        return back()->with('success', 'Data obat berhasil diperbarui.');
    }

    public function destroyMedicine(Medicine $medicine): RedirectResponse
    {
        $medicine->delete();

        return back()->with('success', 'Data obat berhasil dihapus.');
    }

    public function storeArticle(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'title' => ['required', 'string', 'max:200'],
            'category' => ['required', 'in:edukasi,pencegahan,wabah,nutrisi'],
            'excerpt' => ['required', 'string', 'max:320'],
            'content' => ['required', 'string'],
            'author_name' => ['nullable', 'string', 'max:120'],
            'image' => ['nullable', 'image', 'mimes:jpg,jpeg,png,webp', 'max:3072'],
        ]);

        $imagePath = null;
        if ($request->hasFile('image')) {
            $imagePath = $request->file('image')->store('keswan-articles', 'public');
        }

        KeswanArticle::create([
            'slug' => Str::slug($validated['title']).'-'.Str::lower(Str::random(4)),
            'title' => $validated['title'],
            'category' => $validated['category'],
            'excerpt' => $validated['excerpt'],
            'image_path' => $imagePath,
            'content' => $validated['content'],
            'author_name' => $validated['author_name'] ?: 'Bidang Keswan DKPP Indramayu',
            'is_published' => true,
            'published_at' => now(),
        ]);

        return back()->with('success', 'Artikel edukasi kesehatan hewan berhasil diterbitkan.');
    }

    public function updateArticle(Request $request, KeswanArticle $article): RedirectResponse
    {
        $validated = $request->validate([
            'title' => ['required', 'string', 'max:200'],
            'category' => ['required', 'in:edukasi,pencegahan,wabah,nutrisi'],
            'excerpt' => ['required', 'string', 'max:320'],
            'content' => ['required', 'string'],
            'author_name' => ['nullable', 'string', 'max:120'],
            'image' => ['nullable', 'image', 'mimes:jpg,jpeg,png,webp', 'max:3072'],
            'remove_image' => ['nullable', 'boolean'],
        ]);

        $imagePath = $article->image_path;

        if ($request->boolean('remove_image') && $imagePath) {
            Storage::disk('public')->delete($imagePath);
            $imagePath = null;
        }

        if ($request->hasFile('image')) {
            if ($imagePath) {
                Storage::disk('public')->delete($imagePath);
            }
            $imagePath = $request->file('image')->store('keswan-articles', 'public');
        }

        $article->update([
            'title' => $validated['title'],
            'category' => $validated['category'],
            'excerpt' => $validated['excerpt'],
            'image_path' => $imagePath,
            'content' => $validated['content'],
            'author_name' => $validated['author_name'] ?: 'Bidang Keswan DKPP Indramayu',
        ]);

        return back()->with('success', 'Artikel edukasi berhasil diperbarui.');
    }

    public function destroyArticle(KeswanArticle $article): RedirectResponse
    {
        if ($article->image_path) {
            Storage::disk('public')->delete($article->image_path);
        }

        $article->delete();

        return back()->with('success', 'Artikel edukasi berhasil dihapus.');
    }

    /**
     * @param  array<int, int>  $medicineIds
     */
    private function syncSymptomMedicines(Symptom $symptom, array $medicineIds): void
    {
        $medicineSync = [];
        foreach ($medicineIds as $idx => $mid) {
            $medicineSync[(int) $mid] = [
                'priority' => $idx + 1,
            ];
        }
        $symptom->medicines()->sync($medicineSync);
    }

    /**
     * @param  array<int, int>  $symptomIds
     * @param  array<int, int>  $medicineIds
     */
    private function syncDiseaseRelations(Disease $disease, array $symptomIds, array $medicineIds): void
    {
        $symptomSync = [];
        foreach ($symptomIds as $idx => $sid) {
            $symptomSync[(int) $sid] = [
                'weight' => $idx === 0 ? 5 : 3,
                'is_primary' => $idx === 0,
            ];
        }
        $disease->symptoms()->sync($symptomSync);

        $medicineSync = [];
        foreach ($medicineIds as $idx => $mid) {
            $medicineSync[(int) $mid] = [
                'priority' => $idx + 1,
            ];
        }
        $disease->medicines()->sync($medicineSync);
    }
}
