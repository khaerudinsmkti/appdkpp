<?php

namespace Database\Seeders;

use App\Models\AnimalType;
use App\Models\Disease;
use App\Models\KeswanArticle;
use App\Models\Medicine;
use App\Models\Symptom;
use Illuminate\Database\Seeder;

class KeswanSeeder extends Seeder
{
    public function run(): void
    {
        $animals = [
            [
                'slug' => 'sapi',
                'name' => 'Sapi & Kerbau',
                'category' => 'ternak',
                'description' => 'Ternak ruminansia besar (sapi potong, sapi perah, kerbau)',
                'icon' => 'beef',
                'sort_order' => 1,
            ],
            [
                'slug' => 'kambing',
                'name' => 'Kambing & Domba',
                'category' => 'ternak',
                'description' => 'Ternak ruminansia kecil (kambing lokal, etawa, domba)',
                'icon' => 'shield',
                'sort_order' => 2,
            ],
            [
                'slug' => 'unggas',
                'name' => 'Ayam & Unggas',
                'category' => 'unggas',
                'description' => 'Ayam kampung, broiler, petelur, itik, dan bebek',
                'icon' => 'bird',
                'sort_order' => 3,
            ],
            [
                'slug' => 'kucing',
                'name' => 'Kucing & Anjing',
                'category' => 'kesayangan',
                'description' => 'Hewan kesayangan rumahan (kucing dan anjing peliharaan)',
                'icon' => 'cat',
                'sort_order' => 4,
            ],
        ];

        $animalMap = [];
        foreach ($animals as $data) {
            $animal = AnimalType::updateOrCreate(
                ['slug' => $data['slug']],
                $data + ['is_active' => true],
            );
            $animalMap[$data['slug']] = $animal;
        }

        $symptoms = [
            // Fisik & Perilaku & Nafsu Makan
            ['code' => 'demam_tinggi', 'name' => 'Demam / Tubuh Terasa Panas', 'category' => 'fisik', 'description' => 'Suhu tubuh meningkat, telinga atau tubuh terasa panas saat diraba.'],
            ['code' => 'lemas_lesu', 'name' => 'Lemas, Lesu & Menyendiri', 'category' => 'perilaku', 'description' => 'Hewan tampak tidak aktif, lebih sering berbaring atau menyendiri.'],
            ['code' => 'nafsu_makan_turun', 'name' => 'Nafsu Makan Menurun / Tidak Mau Makan', 'category' => 'nafsu_makan', 'description' => 'Pakan tidak dihabiskan atau hewan menolak makan sama sekali.'],
            ['code' => 'luka_mulut_kuku', 'name' => 'Luka / Lepuh di Mulut, Lidah, atau Kuku', 'category' => 'fisik', 'description' => 'Terdapat lepuh atau luka kemerahan di sekitar mulut, gusi, atau celah kuku.'],
            ['code' => 'air_liur_berlebih', 'name' => 'Air Liur Keluar Berlebihan (Hipersalivasi)', 'category' => 'fisik', 'description' => 'Air liur menetes terus-menerus atau berbusa dari mulut.'],
            ['code' => 'perut_kembung', 'name' => 'Perut Kembung / Membesar di Sisi Kiri', 'category' => 'fisik', 'description' => 'Perut tampak tegang membesar, berbunyi seperti gendang saat ditepuk.'],
            ['code' => 'batuk_sesak', 'name' => 'Batuk, Bersin, atau Napas Sesak / Ngorok', 'category' => 'fisik', 'description' => 'Hewan terlihat kesulitan bernapas, keluar lendir dari hidung, atau ngorok.'],
            ['code' => 'bulu_kusam_rontok', 'name' => 'Bulu Kusam, Berdiri, atau Rontok', 'category' => 'fisik', 'description' => 'Bulu tampak kering, kusam, berdiri tidak rapi, atau mudah rontok.'],
            ['code' => 'muntah_berulang', 'name' => 'Muntah Berulang', 'category' => 'fisik', 'description' => 'Hewan memuntahkan pakan, cairan kuning, atau busa lebih dari sekali.'],
            ['code' => 'mata_cekung_dehidrasi', 'name' => 'Mata Cekung / Tanda Dehidrasi', 'category' => 'fisik', 'description' => 'Mata terlihat sayu cekung, kulit lambat kembali saat dicubit.'],
            ['code' => 'jengger_kebiruan', 'name' => 'Jengger / Pial Pucat atau Kebiruan', 'category' => 'fisik', 'description' => 'Warna jengger atau pial unggas berubah pucat, gelap, atau kebiruan.'],
            ['code' => 'leher_terputar', 'name' => 'Leher Terputar (Tortikolis) / Sempoyongan', 'category' => 'perilaku', 'description' => 'Gangguan saraf pada unggas berupa leher berputar atau jalan sempoyongan.'],

            // Kondisi Kotoran (Visual Stool Picker)
            [
                'code' => 'feses_cair_kuning',
                'name' => 'Kotoran Cair Kekuningan / Kecokelatan',
                'category' => 'kotoran',
                'description' => 'Feses sangat encer berwarna kuning atau cokelat muda dengan bau menyengat.',
                'visual_color' => '#D97706',
                'visual_hint' => 'Encer / cair kekuningan hingga cokelat muda, bau tajam',
            ],
            [
                'code' => 'feses_berdarah',
                'name' => 'Kotoran Bercampur Darah',
                'category' => 'kotoran',
                'description' => 'Terdapat bercak darah merah segar atau cokelat gelap kemerahan pada kotoran.',
                'visual_color' => '#DC2626',
                'visual_hint' => 'Lembek/cair disertai garis atau bercak darah merah gelap',
            ],
            [
                'code' => 'feses_hijau_encer',
                'name' => 'Kotoran Encer Kehijauan / Bercak Kapur',
                'category' => 'kotoran',
                'description' => 'Kotoran cair berwarna hijau tua atau putih seperti kapur (umum pada unggas).',
                'visual_color' => '#15803D',
                'visual_hint' => 'Encer hijau tua atau hijau bercampur putih seperti kapur',
            ],
            [
                'code' => 'feses_berlendir',
                'name' => 'Kotoran Berlendir',
                'category' => 'kotoran',
                'description' => 'Kotoran lembek atau cair yang diselimuti lendir bening/kekuningan.',
                'visual_color' => '#CA8A04',
                'visual_hint' => 'Lembek bertekstur licin dengan lendir bening/kuning',
            ],
            [
                'code' => 'feses_bercacing',
                'name' => 'Terlihat Cacing / Parasit di Kotoran',
                'category' => 'kotoran',
                'description' => 'Tampak helai cacing putih, pipih, atau segmen parasit bergerak pada kotoran.',
                'visual_color' => '#B45309',
                'visual_hint' => 'Tampak helai putih panjang atau butiran seperti beras',
            ],
            [
                'code' => 'feses_berbusa',
                'name' => 'Kotoran Berbusa & Berbau Asam',
                'category' => 'kotoran',
                'description' => 'Kotoran cair disertai gelembung busa dan aroma asam fermentasi.',
                'visual_color' => '#EAB308',
                'visual_hint' => 'Encer berbuih/berbusa dengan bau asam menyengat',
            ],
            [
                'code' => 'feses_hitam_pekat',
                'name' => 'Kotoran Hitam Pekat & Lengket',
                'category' => 'kotoran',
                'description' => 'Kotoran berwarna sangat gelap kehitaman (indikasi perdarahan saluran cerna atas).',
                'visual_color' => '#334155',
                'visual_hint' => 'Hitam pekat mengilap dan lengket seperti aspal',
            ],
            [
                'code' => 'feses_keras_sembelit',
                'name' => 'Kotoran Kering / Keras / Sulit BAB',
                'category' => 'kotoran',
                'description' => 'Kotoran sangat kering, sedikit, atau hewan mengejan kesulitan mengeluarkan kotoran.',
                'visual_color' => '#78350F',
                'visual_hint' => 'Gumpalan sangat kering, keras, atau volume sangat sedikit',
            ],
        ];

        $symptomMap = [];
        foreach ($symptoms as $data) {
            $symptom = Symptom::updateOrCreate(
                ['code' => $data['code']],
                $data + ['is_active' => true],
            );
            $symptomMap[$data['code']] = $symptom;
        }

        $medicines = [
            'elektrolit' => [
                'name' => 'Oralit Veteriner / Elektrolit & Glukosa',
                'active_ingredient' => 'Natrium Klorida, Kalium Klorida, Dekstrosa',
                'category' => 'elektrolit',
                'dosage_note' => 'Larutkan sesuai takaran kemasan pada air minum bersih untuk mencegah dehidrasi.',
                'requires_vet_prescription' => false,
            ],
            'vitamin_b' => [
                'name' => 'Vitamin B-Kompleks & Multivitamin Ternak',
                'active_ingredient' => 'Vitamin B1, B6, B12, A, D3, E',
                'category' => 'vitamin',
                'dosage_note' => 'Diberikan secara oral atau melalui pakan/air minum untuk meningkatkan daya tahan tubuh & nafsu makan.',
                'requires_vet_prescription' => false,
            ],
            'albendazole' => [
                'name' => 'Obat Cacing Spektrum Luas (Albendazole / Ivermectin)',
                'active_ingredient' => 'Albendazole / Levamisole',
                'category' => 'antiparasit',
                'dosage_note' => 'Sesuaikan dosis dengan bobot badan hewan. Hindari pemberian Albendazole pada ternak bunting muda.',
                'requires_vet_prescription' => false,
            ],
            'kaolin_pektin' => [
                'name' => 'Antidiare Adsorben (Kaolin-Pektin / Attapulgite)',
                'active_ingredient' => 'Kaolin, Pektin',
                'category' => 'suportif',
                'dosage_note' => 'Membantu memadatkan feses dan menyerap racun bakteri di saluran pencernaan.',
                'requires_vet_prescription' => false,
            ],
            'timpani_bloat' => [
                'name' => 'Antikembung (Dimethicone / Poloxalene / Minyak Nabati)',
                'active_ingredient' => 'Simethicone / Dimethicone',
                'category' => 'suportif',
                'dosage_note' => 'Diberikan secara oral (dicekok perlahan) untuk memecah busa gas di rumen. Segera panggil mantri hewan bila perut sangat tegang.',
                'requires_vet_prescription' => false,
            ],
            'antiseptik_mulut' => [
                'name' => 'Antiseptik Luka & Semprot Kuku (Povidone Iodine / Gusanex)',
                'active_ingredient' => 'Povidone Iodine 1% / Oxytetracycline Spray',
                'category' => 'antiseptik',
                'dosage_note' => 'Bersihkan luka mulut dengan larutan antiseptik ringan dan semprot celah kuku untuk mencegah infeksi sekunder.',
                'requires_vet_prescription' => false,
            ],
            'antipiretik_vet' => [
                'name' => 'Penurun Panas & Antiradang Veteriner (Dipyrone / Flunixin)',
                'active_ingredient' => 'Metamizole / Flunixin Meglumine',
                'category' => 'suportif',
                'dosage_note' => 'Harus diberikan dengan dosis tepat sesuai berat badan oleh petugas medis veteriner.',
                'requires_vet_prescription' => true,
            ],
            'antibiotik_vet' => [
                'name' => 'Antibiotik Spektrum Luas (Oxytetracycline / Enrofloxacin)',
                'active_ingredient' => 'Oxytetracycline / Enrofloxacin',
                'category' => 'antibiotik',
                'dosage_note' => 'Hanya diberikan bila ada infeksi bakteri sekunder dengan resep & pengawasan dokter hewan Puskeswan.',
                'requires_vet_prescription' => true,
            ],
            'antikoksidia' => [
                'name' => 'Antikoksidia Unggas (Amprolium / Toltrazuril / Sulfa)',
                'active_ingredient' => 'Amprolium / Toltrazuril',
                'category' => 'antiparasit',
                'dosage_note' => 'Campurkan pada air minum unggas selama 3–5 hari berturut-turut, disertai vitamin K & A.',
                'requires_vet_prescription' => true,
            ],
            'probiotik_hewan' => [
                'name' => 'Probiotik Saluran Cerna Hewan',
                'active_ingredient' => 'Lactobacillus sp., Bifidobacterium',
                'category' => 'suportif',
                'dosage_note' => 'Membantu memulihkan flora normal usus pasca diare atau gangguan pencernaan.',
                'requires_vet_prescription' => false,
            ],
        ];

        $medicineMap = [];
        foreach ($medicines as $key => $data) {
            $medicine = Medicine::updateOrCreate(
                ['name' => $data['name']],
                $data + ['is_active' => true],
            );
            $medicineMap[$key] = $medicine;
        }

        $diseases = [
            // SAPI
            [
                'animal' => 'sapi',
                'slug' => 'pmk-sapi',
                'name' => 'Penyakit Mulut dan Kuku (PMK / FMD)',
                'severity' => 'darurat',
                'is_contagious' => true,
                'description' => 'Infeksi virus sangat menular pada ternak berkuku belah yang ditandai lepuh pada mulut, lidah, dan celah kuku disertai air liur berlebih.',
                'first_aid' => 'Segera pisahkan ternak sakit dari kawanan, berikan pakan hijauan lembut/bubur dedak, bersihkan luka mulut dan kuku, serta laporkan segera ke Puskeswan DKPP Kab. Indramayu.',
                'prevention' => 'Vaksinasi PMK rutin, biosekuriti kandang ketat, desinfeksi alas kaki dan kendaraan pengangkut ternak.',
                'symptoms' => [
                    'luka_mulut_kuku' => ['weight' => 5, 'is_primary' => true],
                    'air_liur_berlebih' => ['weight' => 5, 'is_primary' => true],
                    'demam_tinggi' => ['weight' => 4, 'is_primary' => false],
                    'nafsu_makan_turun' => ['weight' => 3, 'is_primary' => false],
                    'lemas_lesu' => ['weight' => 2, 'is_primary' => false],
                ],
                'medicines' => [
                    'antiseptik_mulut' => ['priority' => 1, 'note' => 'Untuk merawat luka lepuh mulut dan celah kuku'],
                    'vitamin_b' => ['priority' => 2, 'note' => 'Meningkatkan imunitas dan mempercepat pemulihan'],
                    'antipiretik_vet' => ['priority' => 3, 'note' => 'Menurunkan demam dan nyeri (oleh petugas Puskeswan)'],
                    'antibiotik_vet' => ['priority' => 4, 'note' => 'Mencegah infeksi bakteri sekunder pada luka'],
                ],
            ],
            [
                'animal' => 'sapi',
                'slug' => 'bloat-kembung-sapi',
                'name' => 'Kembung Rumen (Timpani / Bloat)',
                'severity' => 'darurat',
                'is_contagious' => false,
                'description' => 'Penumpukan gas berlebih di dalam lambung (rumen) akibat konsumsi hijauan muda berlebih atau pakan fermentasi yang cepat membentuk busa.',
                'first_aid' => 'Posisikan kaki depan sapi lebih tinggi dari kaki belakang, hentikan pemberian pakan hijauan basah, berikan obat antikembung oral, dan segera hubungi petugas keswan bila sapi mulai sesak.',
                'prevention' => 'Layukan rumput muda sebelum diberikan, berikan pakan berserat kering (jerami) sebelum hijauan segar.',
                'symptoms' => [
                    'perut_kembung' => ['weight' => 5, 'is_primary' => true],
                    'batuk_sesak' => ['weight' => 4, 'is_primary' => false],
                    'nafsu_makan_turun' => ['weight' => 3, 'is_primary' => false],
                    'feses_berbusa' => ['weight' => 4, 'is_primary' => false],
                    'feses_keras_sembelit' => ['weight' => 2, 'is_primary' => false],
                ],
                'medicines' => [
                    'timpani_bloat' => ['priority' => 1, 'note' => 'Memecah busa gas di dalam rumen'],
                    'probiotik_hewan' => ['priority' => 2, 'note' => 'Menstabilkan mikroba rumen setelah kembung reda'],
                ],
            ],
            [
                'animal' => 'sapi',
                'slug' => 'helminthiasis-diare-sapi',
                'name' => 'Cacingan & Enteritis (Diare Ruminansia)',
                'severity' => 'sedang',
                'is_contagious' => false,
                'description' => 'Infeksi parasit cacing saluran cerna atau bakteri enterik yang menyebabkan diare encer, penurunan bobot badan, dan bulu kusam.',
                'first_aid' => 'Berikan cairan elektrolit/oralit untuk mencegah dehidrasi, pisahkan pakan bersih, dan jaga kebersihan lantai kandang.',
                'prevention' => 'Pemberian obat cacing rutin setiap 3–4 bulan dan sanitasi kandang serta tempat minum.',
                'symptoms' => [
                    'feses_cair_kuning' => ['weight' => 4, 'is_primary' => true],
                    'feses_bercacing' => ['weight' => 5, 'is_primary' => true],
                    'feses_berlendir' => ['weight' => 3, 'is_primary' => false],
                    'bulu_kusam_rontok' => ['weight' => 3, 'is_primary' => false],
                    'mata_cekung_dehidrasi' => ['weight' => 3, 'is_primary' => false],
                    'nafsu_makan_turun' => ['weight' => 2, 'is_primary' => false],
                ],
                'medicines' => [
                    'albendazole' => ['priority' => 1, 'note' => 'Membasmi cacing saluran pencernaan'],
                    'elektrolit' => ['priority' => 2, 'note' => 'Mengganti cairan tubuh akibat diare'],
                    'vitamin_b' => ['priority' => 3, 'note' => 'Memulihkan nafsu makan dan kondisi tubuh'],
                ],
            ],

            // KAMBING & DOMBA
            [
                'animal' => 'kambing',
                'slug' => 'enteritis-diare-kambing',
                'name' => 'Enteritis / Diare Infeksius Kambing & Domba',
                'severity' => 'sedang',
                'is_contagious' => true,
                'description' => 'Peradangan usus pada kambing/domba akibat bakteri, perubahan pakan mendadak, atau parasit koksidia yang ditandai diare cair hingga berdarah.',
                'first_aid' => 'Segera berikan larutan elektrolit, hentikan pakan konsentrat sementara, berikan hijauan kering bersih, dan jaga kehangatan kandang.',
                'prevention' => 'Hindari perubahan pakan secara mendadak, bersihkan kandang panggung secara rutin.',
                'symptoms' => [
                    'feses_cair_kuning' => ['weight' => 5, 'is_primary' => true],
                    'feses_berlendir' => ['weight' => 4, 'is_primary' => true],
                    'feses_berdarah' => ['weight' => 4, 'is_primary' => false],
                    'mata_cekung_dehidrasi' => ['weight' => 4, 'is_primary' => false],
                    'lemas_lesu' => ['weight' => 3, 'is_primary' => false],
                    'nafsu_makan_turun' => ['weight' => 2, 'is_primary' => false],
                ],
                'medicines' => [
                    'elektrolit' => ['priority' => 1, 'note' => 'Prioritas utama mencegah dehidrasi'],
                    'kaolin_pektin' => ['priority' => 2, 'note' => 'Membantu memadatkan feses'],
                    'antibiotik_vet' => ['priority' => 3, 'note' => 'Bila diare disertai darah/demam (resep dokter hewan)'],
                ],
            ],
            [
                'animal' => 'kambing',
                'slug' => 'cacingan-kambing',
                'name' => 'Haemonchosis / Cacingan Kambing & Domba',
                'severity' => 'sedang',
                'is_contagious' => false,
                'description' => 'Infestasi cacing lambung/usus pada kambing dan domba yang menyebabkan anemia, bulu kusam, kotoran lembek/bercacing, dan pertumbuhan terhambat.',
                'first_aid' => 'Berikan obat cacing sesuai bobot badan dan suplemen vitamin penambah darah/B-kompleks.',
                'prevention' => 'Hindari menggembala pagi hari saat rumput masih berembun, berikan obat cacing berkala.',
                'symptoms' => [
                    'feses_bercacing' => ['weight' => 5, 'is_primary' => true],
                    'bulu_kusam_rontok' => ['weight' => 4, 'is_primary' => true],
                    'lemas_lesu' => ['weight' => 3, 'is_primary' => false],
                    'feses_cair_kuning' => ['weight' => 3, 'is_primary' => false],
                    'nafsu_makan_turun' => ['weight' => 2, 'is_primary' => false],
                ],
                'medicines' => [
                    'albendazole' => ['priority' => 1, 'note' => 'Diberikan sesuai bobot badan'],
                    'vitamin_b' => ['priority' => 2, 'note' => 'Membantu pemulihan anemia & stamina'],
                ],
            ],
            [
                'animal' => 'kambing',
                'slug' => 'kembung-kambing',
                'name' => 'Kembung (Timpani) Kambing & Domba',
                'severity' => 'darurat',
                'is_contagious' => false,
                'description' => 'Akumulasi gas di rumen kambing akibat konsumsi daun muda/leguminosa basah berlebih.',
                'first_aid' => 'Berikan obat antikembung oral, pijat perlahan sisi perut kiri, dan posisikan tubuh bagian depan lebih tinggi.',
                'prevention' => 'Pelayuan pakan hijauan minimal 3–4 jam sebelum diberikan ke ternak.',
                'symptoms' => [
                    'perut_kembung' => ['weight' => 5, 'is_primary' => true],
                    'feses_berbusa' => ['weight' => 4, 'is_primary' => false],
                    'batuk_sesak' => ['weight' => 3, 'is_primary' => false],
                    'nafsu_makan_turun' => ['weight' => 3, 'is_primary' => false],
                ],
                'medicines' => [
                    'timpani_bloat' => ['priority' => 1, 'note' => 'Mengurai gas dan busa di rumen'],
                    'probiotik_hewan' => ['priority' => 2, 'note' => 'Pemulihan pencernaan pasca kembung'],
                ],
            ],

            // UNGGAS / AYAM
            [
                'animal' => 'unggas',
                'slug' => 'koksidiosis-unggas',
                'name' => 'Koksidiosis (Berak Darah Unggas)',
                'severity' => 'darurat',
                'is_contagious' => true,
                'description' => 'Infeksi protozoa Eimeria sp. yang merusak dinding usus unggas sehingga menimbulkan kotoran bercampur darah, bulu kusam, dan ayam bergerombol lesu.',
                'first_aid' => 'Segera pisahkan ayam sakit, ganti sekam/alas kandang yang lembap dengan yang kering, dan berikan antikoksidia serta elektrolit melalui air minum.',
                'prevention' => 'Jaga litter/alas kandang tetap kering, hindari kepadatan kandang berlebih, bersihkan tempat minum setiap hari.',
                'symptoms' => [
                    'feses_berdarah' => ['weight' => 5, 'is_primary' => true],
                    'lemas_lesu' => ['weight' => 3, 'is_primary' => false],
                    'bulu_kusam_rontok' => ['weight' => 3, 'is_primary' => false],
                    'nafsu_makan_turun' => ['weight' => 3, 'is_primary' => false],
                    'feses_berlendir' => ['weight' => 3, 'is_primary' => false],
                ],
                'medicines' => [
                    'antikoksidia' => ['priority' => 1, 'note' => 'Terapi utama membasmi protozoa koksidia'],
                    'elektrolit' => ['priority' => 2, 'note' => 'Mencegah dehidrasi dan stres'],
                    'vitamin_b' => ['priority' => 3, 'note' => 'Membantu regenerasi jaringan usus'],
                ],
            ],
            [
                'animal' => 'unggas',
                'slug' => 'nd-tetelo-unggas',
                'name' => 'Newcastle Disease (ND / Tetelo)',
                'severity' => 'darurat',
                'is_contagious' => true,
                'description' => 'Penyakit virus sangat menular pada unggas yang ditandai kotoran hijau encer, gangguan pernapasan (ngorok), jengger kebiruan, hingga leher terputar.',
                'first_aid' => 'Isolasi ketat unggas sakit, semprot desinfektan seluruh kandang, berikan multivitamin & elektrolit pada unggas yang masih sehat, dan laporkan ke petugas Keswan.',
                'prevention' => 'Vaksinasi ND secara terjadwal sejak DOC dan terapkan biosekuriti kandang.',
                'symptoms' => [
                    'feses_hijau_encer' => ['weight' => 5, 'is_primary' => true],
                    'leher_terputar' => ['weight' => 5, 'is_primary' => true],
                    'jengger_kebiruan' => ['weight' => 4, 'is_primary' => false],
                    'batuk_sesak' => ['weight' => 4, 'is_primary' => false],
                    'lemas_lesu' => ['weight' => 3, 'is_primary' => false],
                    'nafsu_makan_turun' => ['weight' => 2, 'is_primary' => false],
                ],
                'medicines' => [
                    'vitamin_b' => ['priority' => 1, 'note' => 'Suportif imunitas (penyakit virus tidak sembuh dengan antibiotik)'],
                    'elektrolit' => ['priority' => 2, 'note' => 'Menjaga hidrasi dan energi unggas'],
                    'antibiotik_vet' => ['priority' => 3, 'note' => 'Opsional hanya untuk mencegah infeksi bakteri sekunder'],
                ],
            ],

            // KUCING & ANJING
            [
                'animal' => 'kucing',
                'slug' => 'gastroenteritis-panleukopenia-kucing',
                'name' => 'Gastroenteritis Akut / Suspek Panleukopenia',
                'severity' => 'darurat',
                'is_contagious' => true,
                'description' => 'Radang saluran cerna berat pada kucing/anjing akibat infeksi virus atau bakteri yang ditandai muntah berulang, diare cair/berdarah, demam, dan dehidrasi cepat.',
                'first_aid' => 'Isolasi dari hewan peliharaan lain, berikan cairan elektrolit sedikit demi sedikit bila tidak muntah, dan segera bawa ke dokter hewan/Puskeswan untuk terapi cairan infus.',
                'prevention' => 'Vaksinasi inti (F3/F4 pada kucing, DHPPi pada anjing) serta desinfeksi kotak pasir secara rutin.',
                'symptoms' => [
                    'muntah_berulang' => ['weight' => 5, 'is_primary' => true],
                    'feses_berdarah' => ['weight' => 5, 'is_primary' => true],
                    'feses_cair_kuning' => ['weight' => 4, 'is_primary' => false],
                    'demam_tinggi' => ['weight' => 4, 'is_primary' => false],
                    'mata_cekung_dehidrasi' => ['weight' => 4, 'is_primary' => false],
                    'lemas_lesu' => ['weight' => 3, 'is_primary' => false],
                    'nafsu_makan_turun' => ['weight' => 3, 'is_primary' => false],
                ],
                'medicines' => [
                    'elektrolit' => ['priority' => 1, 'note' => 'Pertolongan pertama cegah dehidrasi sebelum ke dokter hewan'],
                    'probiotik_hewan' => ['priority' => 2, 'note' => 'Mendukung pemulihan mukosa saluran cerna'],
                    'antibiotik_vet' => ['priority' => 3, 'note' => 'Wajib melalui pemeriksaan & resep dokter hewan'],
                ],
            ],
            [
                'animal' => 'kucing',
                'slug' => 'cacingan-kucing',
                'name' => 'Infestasi Cacing Saluran Cerna (Helminthiasis)',
                'severity' => 'ringan',
                'is_contagious' => false,
                'description' => 'Infeksi cacing gelang/pita pada kucing atau anjing yang tampak dari adanya cacing di kotoran, feses berlendir/lembek, perut buncit, dan bulu kusam.',
                'first_aid' => 'Berikan obat cacing khusus hewan kesayangan sesuai berat badan dan bersihkan kotak pasir/litter box dengan air panas.',
                'prevention' => 'Pemberian obat cacing rutin setiap 3 bulan dan pengendalian kutu.',
                'symptoms' => [
                    'feses_bercacing' => ['weight' => 5, 'is_primary' => true],
                    'feses_berlendir' => ['weight' => 3, 'is_primary' => false],
                    'bulu_kusam_rontok' => ['weight' => 3, 'is_primary' => false],
                    'perut_kembung' => ['weight' => 3, 'is_primary' => false],
                    'muntah_berulang' => ['weight' => 2, 'is_primary' => false],
                ],
                'medicines' => [
                    'albendazole' => ['priority' => 1, 'note' => 'Gunakan obat cacing khusus kucing/anjing sesuai bobot badan'],
                    'probiotik_hewan' => ['priority' => 2, 'note' => 'Menjaga kesehatan pencernaan'],
                    'vitamin_b' => ['priority' => 3, 'note' => 'Membantu memperbaiki kondisi bulu dan nafsu makan'],
                ],
            ],
        ];

        foreach ($diseases as $d) {
            $disease = Disease::updateOrCreate(
                ['slug' => $d['slug']],
                [
                    'animal_type_id' => $animalMap[$d['animal']]->id,
                    'name' => $d['name'],
                    'severity' => $d['severity'],
                    'is_contagious' => $d['is_contagious'],
                    'description' => $d['description'],
                    'first_aid' => $d['first_aid'],
                    'prevention' => $d['prevention'],
                    'is_active' => true,
                ],
            );

            $symptomSync = [];
            foreach ($d['symptoms'] as $code => $pivot) {
                if (isset($symptomMap[$code])) {
                    $symptomSync[$symptomMap[$code]->id] = $pivot;
                }
            }
            $disease->symptoms()->sync($symptomSync);

            $medicineSync = [];
            foreach ($d['medicines'] as $key => $pivot) {
                if (isset($medicineMap[$key])) {
                    $medicineSync[$medicineMap[$key]->id] = $pivot;
                }
            }
            $disease->medicines()->sync($medicineSync);
        }

        $articles = [
            [
                'slug' => 'mengenali-tanda-awal-pmk-pada-ternak-sapi-dan-kambing',
                'title' => 'Mengenali Tanda Awal PMK pada Ternak Sapi & Kambing Serta Langkah Biosekuriti',
                'category' => 'wabah',
                'excerpt' => 'Kenali gejala awal Penyakit Mulut dan Kuku (PMK) mulai dari demam, air liur berlebih, hingga lepuh pada kuku agar penanganan dapat dilakukan lebih cepat.',
                'content' => "Penyakit Mulut dan Kuku (PMK) merupakan penyakit viral yang sangat menular pada hewan berkuku belah seperti sapi, kerbau, kambing, dan domba. Meski tingkat kematian pada ternak dewasa relatif rendah, dampaknya terhadap produktivitas sangat signifikan.\n\nTanda awal yang perlu diwaspadai peternak antara lain demam tinggi (hingga 41°C), hewan mendadak tidak mau makan, air liur menetes terus-menerus, serta munculnya lepuh atau luka pada lidah, gusi, dan celah kuku yang membuat ternak pincang.\n\nLangkah pertama jika menemukan gejala tersebut adalah segera memisahkan ternak sakit dari kawanan, membatasi lalu lintas orang maupun kendaraan keluar-masuk kandang, melakukan penyemprotan desinfektan, serta segera melaporkan ke petugas Puskeswan atau Bidang Peternakan dan Kesehatan Hewan DKPP Kabupaten Indramayu.",
                'author_name' => 'Tim Medis Veteriner DKPP Indramayu',
                'published_at' => now()->subDays(2),
            ],
            [
                'slug' => 'membaca-kondisi-kesehatan-hewan-dari-warna-dan-tekstur-kotoran',
                'title' => 'Panduan Praktis Membaca Kesehatan Hewan dari Warna & Tekstur Kotoran',
                'category' => 'edukasi',
                'excerpt' => 'Perubahan warna, bau, dan tekstur feses sering menjadi indikator paling awal gangguan pencernaan, infeksi parasit cacing, maupun penyakit menular.',
                'content' => "Kotoran (feses) merupakan salah satu cerminan paling mudah diamati untuk menilai kesehatan saluran pencernaan hewan ternak maupun hewan kesayangan.\n\n1. Kotoran cair kekuningan/kecokelatan berbau menyengat umumnya menandakan diare akibat infeksi bakteri, perubahan pakan mendadak, atau gangguan pencernaan.\n2. Kotoran bercampur darah segar pada unggas patut dicurigai sebagai Koksidiosis (berak darah), sedangkan pada kucing/anjing perlu diwaspadai radang usus akut.\n3. Kotoran encer berwarna kehijauan dengan bercak putih seperti kapur pada ayam sering berkaitan dengan penyakit viral seperti ND (Tetelo).\n4. Terlihatnya helai putih atau butiran bergerak menandakan infestasi cacing yang perlu segera ditangani dengan obat cacing sesuai bobot badan.\n\nSelalu perhatikan kecukupan cairan (elektrolit) saat hewan mengalami diare dan konsultasikan ke Puskeswan terdekat apabila kondisi tidak membaik dalam 24 jam.",
                'author_name' => 'Bidang Keswan DKPP Indramayu',
                'published_at' => now()->subDays(5),
            ],
            [
                'slug' => 'jadwal-pemberian-obat-cacing-dan-vaksinasi-rutin-ternak',
                'title' => 'Jadwal Ideal Pemberian Obat Cacing & Vaksinasi Rutin untuk Ternak Sehat',
                'category' => 'pencegahan',
                'excerpt' => 'Program pencegahan melalui deworming berkala setiap 3–4 bulan dan vaksinasi terjadwal terbukti menekan angka kesakitan ternak secara drastis.',
                'content' => "Pencegahan selalu jauh lebih hemat dibandingkan pengobatan. Dua pilar utama menjaga kesehatan ternak rakyat di Kabupaten Indramayu adalah pemberian obat cacing berkala (deworming) dan vaksinasi rutin.\n\nPada sapi, kerbau, kambing, dan domba, pemberian obat cacing dianjurkan setiap 3 hingga 4 bulan sekali, terutama menjelang dan sesudah musim penghujan ketika larva cacing banyak berkembang di rumput.\n\nSementara untuk vaksinasi (seperti PMK, Septicaemia Epizootica/Ngorok, dan ND pada unggas), peternak dapat berkoordinasi dengan petugas Puskeswan kecamatan setempat untuk mendapatkan jadwal layanan vaksinasi terpadu dari DKPP Kabupaten Indramayu.",
                'author_name' => 'Puskeswan Kab. Indramayu',
                'published_at' => now()->subDays(9),
            ],
            [
                'slug' => 'bijak-menggunakan-antibiotik-pada-hewan-cegah-resistensi',
                'title' => 'Bijak Menggunakan Obat & Antibiotik pada Hewan untuk Mencegah Resistensi',
                'category' => 'nutrisi',
                'excerpt' => 'Tidak semua penyakit hewan membutuhkan antibiotik. Pahami perbedaan vitamin, elektrolit, antiparasit, dan antibiotik yang wajib menggunakan resep dokter hewan.',
                'content' => "Penggunaan antibiotik yang tidak tepat dosis atau tidak sesuai indikasi pada hewan ternak maupun peliharaan dapat memicu resistensi antimikroba (AMR), yang berbahaya bagi kesehatan hewan sekaligus manusia.\n\nPenyakit yang disebabkan oleh virus (seperti PMK dan ND/Tetelo) tidak dapat disembuhkan dengan antibiotik; fokus utama penanganannya adalah isolasi, peningkatan daya tahan tubuh dengan vitamin, kecukupan cairan/elektrolit, serta perawatan luka.\n\nGunakan obat keras dan antibiotik hanya berdasarkan hasil pemeriksaan dan resep dokter hewan atau petugas medik veteriner resmi di Puskeswan.",
                'author_name' => 'Tim Medis Veteriner DKPP Indramayu',
                'published_at' => now()->subDays(14),
            ],
        ];

        foreach ($articles as $article) {
            KeswanArticle::updateOrCreate(
                ['slug' => $article['slug']],
                $article + ['is_published' => true],
            );
        }
    }
}
