<?php

namespace App\Http\Controllers\Settings;

use App\Http\Controllers\Controller;
use App\Models\SiteSetting;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;
use Inertia\Inertia;
use Inertia\Response;

class BrandingController extends Controller
{
    public function edit(): Response
    {
        return Inertia::render('settings/branding', [
            'branding' => SiteSetting::getBranding(),
        ]);
    }

    public function update(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'site_name' => ['required', 'string', 'max:80'],
            'site_tagline' => ['required', 'string', 'max:160'],
            'logo' => ['nullable', 'file', 'mimes:png,jpg,jpeg,webp,svg', 'max:2048'],
            'favicon' => ['nullable', 'file', 'mimes:png,ico,svg,jpg,jpeg,webp', 'max:1024'],
        ]);

        SiteSetting::setValue('site_name', trim($validated['site_name']));
        SiteSetting::setValue('site_tagline', trim($validated['site_tagline']));

        if ($request->hasFile('logo')) {
            $oldLogo = SiteSetting::query()->where('key', 'logo_path')->value('value');
            if (is_string($oldLogo) && $oldLogo !== '') {
                Storage::disk('public')->delete($oldLogo);
            }
            $ext = $request->file('logo')->getClientOriginalExtension() ?: 'png';
            $path = $request->file('logo')->storeAs(
                'branding',
                'logo-'.time().'.'.$ext,
                'public',
            );
            SiteSetting::setValue('logo_path', $path);
        }

        if ($request->hasFile('favicon')) {
            $oldFavicon = SiteSetting::query()->where('key', 'favicon_path')->value('value');
            if (is_string($oldFavicon) && $oldFavicon !== '') {
                Storage::disk('public')->delete($oldFavicon);
            }
            $ext = $request->file('favicon')->getClientOriginalExtension() ?: 'png';
            $path = $request->file('favicon')->storeAs(
                'branding',
                'favicon-'.time().'.'.$ext,
                'public',
            );
            SiteSetting::setValue('favicon_path', $path);
        }

        return back()->with('status', 'Logo, favicon, dan identitas aplikasi berhasil diperbarui.');
    }

    public function reset(Request $request): RedirectResponse
    {
        $target = (string) $request->input('target', 'all');

        if (in_array($target, ['logo', 'all'], true)) {
            $oldLogo = SiteSetting::query()->where('key', 'logo_path')->value('value');
            if (is_string($oldLogo) && $oldLogo !== '') {
                Storage::disk('public')->delete($oldLogo);
            }
            SiteSetting::setValue('logo_path', null);
        }

        if (in_array($target, ['favicon', 'all'], true)) {
            $oldFavicon = SiteSetting::query()->where('key', 'favicon_path')->value('value');
            if (is_string($oldFavicon) && $oldFavicon !== '') {
                Storage::disk('public')->delete($oldFavicon);
            }
            SiteSetting::setValue('favicon_path', null);
        }

        if ($target === 'all') {
            SiteSetting::setValue('site_name', null);
            SiteSetting::setValue('site_tagline', null);
        }

        return back()->with('status', 'Tampilan logo & favicon berhasil dikembalikan ke bawaan.');
    }
}
