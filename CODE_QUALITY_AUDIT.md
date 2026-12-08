> **Status**: Completed historical audit record (2026-09-20). Retained for architectural decision history; line numbers reflect the 2026-09 snapshot. For active standards, see [AGENTS.md](AGENTS.md).

# Audit Klaim Code Quality Plan

Tanggal review: 2026-09-20. Objek audit adalah semua kelompok klaim dan tindakan dalam versi plan sebelum revisi ini, bukan jaminan bahwa setiap baris repository telah diperiksa atau bebas bug. Referensi baris kode menunjuk working tree saat audit; dapat bergeser setelah perubahan lain.

## Metode dan Batas

- Membaca plan, menelusuri sumber, caller/helper dan cleanup terkait, lalu membandingkan solusi yang diusulkan dengan kebutuhan nyata.
- Memeriksa implementasi dependency terpasang untuk Zustand/TypeScript dan sumber resmi untuk MediaRecorder, Tailwind, Next, Vitest, dan ARIA.
- Menjalankan type-check, lint, tes lama, production build, serta probe utilitas sementara dengan storage mock.
- Tidak menjalankan browser, kamera fisik, profiling network/render, atau screen reader. Temuan UI di bawah adalah bukti statis, bukan reproduksi interaksi.
- Tidak memperbaiki source aplikasi. Probe sementara dihapus setelah pemeriksaan. Tidak commit/stash atau membatalkan perubahan pengguna.
- Tidak menganggap komentar yang mendeskripsikan suatu mekanisme sebagai bukti bahwa seluruh akibat buruknya disengaja.

## Hasil Eksekusi

| Pemeriksaan                                                                              | Hasil dan makna                                                                                                                                      |
| ---------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------- |
| `pnpm exec tsc --noEmit --incremental false`                                             | Lolos; tidak membuktikan cast/kontrak runtime benar                                                                                                  |
| `pnpm lint`                                                                              | Lolos; Next memberi peringatan deprecation `next lint`                                                                                               |
| `pnpm test`                                                                              | 12/12 lolos, hanya `utils/fileSystem.test.ts`                                                                                                        |
| `pnpm build`                                                                             | Lolos, Next.js 15.5.6; bukan tes perilaku UI                                                                                                         |
| Probe awal yang mengimpor registry TSX                                                   | Gagal sebelum tes karena Unexpected JSX expression pada `utils/appComponents.tsx`; konfigurasi Vitest sekarang belum cukup untuk import TSX tersebut |
| `pnpm exec vitest run utils/qualityAudit.repro.test.ts` setelah mengecualikan import TSX | 9/9 probe perilaku aktual lolos; file sementara kemudian dihapus                                                                                     |

Versi diperiksa: TypeScript 5.9.3, Next.js 15.5.6, Zustand 5.0.8. Inventaris aset/performance lama tidak diukur ulang sebagai network benchmark.

### Sembilan Probe

Assertions berikut sengaja memeriksa perilaku saat ini, termasuk yang salah. Hasil hijau berarti bukti reproduksi cocok, bukan bug sudah sembuh.

| Probe pada kode asli                                         | Hasil                                                                                     |
| ------------------------------------------------------------ | ----------------------------------------------------------------------------------------- |
| Hapus seluruh root filesystem                                | Delete return true; storage menjadi `items: []`; load berikutnya menciptakan default lagi |
| Tolak setItem ketika update file                             | `updateFileContent` return true tetapi konten tersimpan tetap lama                        |
| Load malformed JSON filesystem                               | Payload asli ditimpa dengan default                                                       |
| Resolver path hilang                                         | Runtime mengembalikan undefined meski return type hanya string/null                       |
| Getter window.localStorage melempar                          | Adapter load/save/clear melempar keluar; getter berada di luar try                        |
| Adapter menerima `{version:1,data:{}}` sebagai array generik | Load menghasilkan object; pemanggilan map gagal                                           |
| Naikkan adapter version dari 1 ke 2                          | Hanya menghasilkan fallback; tidak memigrasikan data versi 1                              |
| Files demo membaca malformed JSON                            | `loadFileSystem` milik Files melempar SyntaxError                                         |
| Reorder melalui store Zustand nyata                          | Dapat diuji memakai getState/setState tanpa merender React                                |

Test harness menggunakan memory storage dan fault injection, bukan data localStorage pengguna atau keadaan browser sesungguhnya. Notes hook tidak dirender; bug Notes dibuktikan secara statis, bukan oleh sembilan probe ini.

## Matriks Data dan Tipe

| ID  | Klaim lama / sumber                                                                       | Putusan dan tindakan minimal                                                                                                                                                                                   |
| --- | ----------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| D01 | Error type-check masih blocker                                                            | Basi. Semua baseline kini lolos. Tidak perlu memperbaiki error yang sudah hilang.                                                                                                                              |
| D02 | Ref Window sudah sepenuhnya fixed; `Window/useWindowDragResize.ts:36`                     | Terlalu kuat. Masih `null as unknown as HTMLDivElement`; gunakan nullable overload. Hardening P2, bukan crash terbukti.                                                                                        |
| D03 | Metadata placeholder/type guard; `stores/apps.ts:11-26`, `utils/appComponents.tsx:80-110` | Literal/type union sudah dibetulkan. Jangan mengulang perubahan ini.                                                                                                                                           |
| D04 | Registry `in` menerima prototype; `utils/appComponents.tsx:99-110`                        | Cacat kontrak statis. Own-property check tepat; caller normal memakai metadata tetap. Bukan prototype pollution atau exploit yang terdemonstrasi. P2.                                                          |
| D05 | Fallback unknown/placeholder sudah konsisten                                              | Tidak penuh. Desktop Window:134-142 menampilkan placeholder; mobile HomeScreenAppContainer:57-59 return null. Tentukan UX, jangan klaim mobile lockup tanpa tes.                                               |
| D06 | Notes perlu loading guard baru; `Notes/hooks/useNotes.ts:33,38-53`                        | Overprescription. Guard mounted sudah ada; masalah utamanya dua pemeriksaan panjang array, bukan ketiadaan hydration guard.                                                                                    |
| D07 | Notes kosong tidak bertahan; `useNotes.ts:45,50,112-115`                                  | Bug statis P1. Load mengganti [] dengan default dan save melewati []. Perbaiki kedua sisi.                                                                                                                     |
| D08 | Filesystem kosong dibuat ulang; `utils/fileSystem.ts:94,102-105`                          | Direproduksi. Empty array valid ditolak lalu default disimpan kembali. P1.                                                                                                                                     |
| D09 | Save sukses palsu; `fileSystem.ts:112-120,318-327`                                        | Direproduksi saat quota rejection. Caller Finder/Terminal juga menutup dialog/mengumumkan sukses. P1.                                                                                                          |
| D10 | Adapter aman untuk restricted browser; `utils/storage.ts:14-15,20-22,33-35`               | Salah. Getter localStorage sebelum try dapat melempar; direproduksi. Lindungi capability access, bukan wajib wrapper global.                                                                                   |
| D11 | Generic load memvalidasi data; `storage.ts:25-27`                                         | Salah. Cast T bukan validasi. Payload wrong-shape diterima pada probe. Decoder diperlukan pada boundary pengguna data.                                                                                         |
| D12 | Invalid storage boleh langsung default                                                    | Berbahaya untuk data. Filesystem menimpa saat load; Notes dapat autosave fallback. Pertahankan payload invalid agar bisa dipulihkan.                                                                           |
| D13 | Resolver merusak navigasi saat ini; `fileSystem.ts:352-373`                               | Return type memang tidak jujur, terbukti probe. Tidak ditemukan caller produksi; Terminal memakai resolver sendiri. P2, boleh hapus jika tidak dibutuhkan.                                                     |
| D14 | Semua persistence harus memakai appStorage                                                | Tidak terbukti perlu. Adapter ini sendiri cacat; raw storage, Zustand persist, dan adapter domain boleh berbeda dengan kontrak yang jelas.                                                                     |
| D15 | Settings persist tidak berversi                                                           | Salah. `stores/settings.ts:12-23` memakai default version 0; dependency `zustand/middleware.js:329-361` menyimpan state dan version.                                                                           |
| D16 | Bump version sama dengan migrasi                                                          | Salah. `storage.ts:26` hanya fallback; dibuktikan probe. Schema berubah memerlukan migrator nyata untuk data yang sudah ada.                                                                                   |
| D17 | Files parse crash; `Apps/Files/utils.ts:6-8`                                              | Direproduksi utilitas. Reachable dari browse effect dan Recents render di Files.tsx:50-75. Tambahkan perlindungan akses/parse dan validasi shape.                                                              |
| D18 | Photos tidak mengecek array; `Photos/hooks/usePhotos.ts:28-39`                            | Salah sebagian. Sudah try/catch dan Array.isArray. Yang kurang validasi item URL/reset policy, bukan semua parsing.                                                                                            |
| D19 | Camera tidak menangani quota; `Camera.tsx:128-143`                                        | Salah. Catch menampilkan Storage full. Masalah: semua error diberi label itu, shape array belum valid, thumbnail diperbarui sebelum save.                                                                      |
| D20 | Camera wajib eviction                                                                     | Keputusan produk, bukan best practice wajib. Menolak write dengan recovery jelas sah; eviction diam-diam justru menghapus data. Jangan klaim jumlah foto tertentu pasti memenuhi kuota.                        |
| D21 | Mail persistence aman karena try/catch; `Mail/utils.ts:91-108`                            | Tidak. Wrong-shape JSON diterima dan kegagalan write hanya dicatat. Mail.tsx:181-183 serta ComposeModal.tsx:29-34 menutup compose tanpa hasil durable. P1 statis.                                              |
| D22 | Semua timestamp ID tabrakan saat batch                                                    | Tidak dibuktikan. Files/Clock timestamp-only layak hardening; Terminal.tsx:58 sudah menambah randomness, Mail.tsx:173 suffix `_inbox`. Tidak ada batch-create normal yang dibuktikan bertabrakan. P2 opsional. |
| D23 | Files hierarchy/count adalah bug tersembunyi                                              | Mock eksplisit pada Files/utils.ts:43-52. Feature-gap: tentukan kebutuhan sebelum menambah hierarchy. Aksi create di subfolder tetap bisa membingungkan; batasi atau implementasikan secara sadar.             |
| D24 | Files/Finder otomatis wajib satu model                                                    | Keputusan fitur/arsitektur. Keys, timestamps, ukuran display, dan parent field berbeda; migrasi perlu mapping/conflict policy jika dipilih. Jangan alias shape tidak kompatibel.                               |
| D25 | Satu storage key/event cukup untuk semua open view                                        | Tidak. Finder/useFinder.ts:36-41 mendengarkan storage; event itu tidak dikirim ke dokumen penulis. Uji Terminal/Finder sinkronisasi same-document sebelum memperluas Files.                                    |
| D26 | Notes lama tetap kompatibel                                                               | Terlewat oleh plan. Diff mengubah key `notes` menjadi `ilmi:notes:v1` tanpa legacy reader. Data lama tidak terhapus tetapi tidak terlihat; migrasi aman perlu bila data lama ada. P1 statis.                   |

Tes empty state, failed write, corruption, legacy migration, dan hasil not-found tetap relevan. Namun tes resolver hanya perlu jika export dipertahankan, dan tes hierarki Files mengikuti keputusan fitur, bukan menjadi syarat semua bug selesai.

## Matriks Interaksi

Semua temuan aplikasi dalam bagian ini bersifat statis. Sumber standar membantu menjelaskan API, tetapi tidak menggantikan reproduksi browser.

| ID  | Klaim / sumber                                                                             | Putusan dan batas                                                                                                                                                                                            |
| --- | ------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| I01 | Drag cancel tidak dibersihkan; HomeScreen.tsx:332-339, useDragHandlers.ts:61-80,192-209    | Benar untuk external activeId/overflow. dnd-kit memanggil cancel, bukan end. Jangan menjanjikan semua launcher pasti terblokir; callback memoized perlu uji.                                                 |
| I02 | Drag unmount tidak cleanup                                                                 | Benar untuk body style milik hook. DragAutoScroller.tsx:28-66 sudah cleanup end/cancel/unmount. Local array dapat kembali dari store setelah activeId dibersihkan; transaksi baru tidak wajib.               |
| I03 | Fokus window hanya lewat drag; useWindowDragResize.ts:63-76                                | Benar. Header maximized/body tidak memenuhi cabang fokus. Pisahkan activation/drag.                                                                                                                          |
| I04 | Double-click content maximize; Window.tsx:118                                              | Benar jalur bubbling, termasuk FinderContent.tsx:47-57. Pindah ke header saja belum cukup: WindowHeader:53-56 hanya menghentikan click, bukan mousedown/dblclick tombol.                                     |
| I05 | MenuBar listener leak; MenuBar.tsx:75-109                                                  | Benar untuk battery/network listeners dan promise terlambat. Interval/outside-click sudah dilepas. StatusBar:73-106 juga perlu guard promise terlambat, bukan pengulangan cleanup yang sudah ada.            |
| I06 | Semua timer tanpa ref harus dibatalkan                                                     | Terlalu mekanis. HomeScreen open/Spotlight focus perlu cleanup lokal; Window close/minimize adalah delayed store command yang mungkin harus selesai sesudah shell unmount. Opening effect sudah clear timer. |
| I07 | Gesture tidak punya cleanup sama sekali                                                    | Salah. useHomeScreenGestures.ts:43-49,70-82 punya cancel/normal completion cleanup. Timer snapback/unmount/touch-cancel belum lengkap; scope-kan per resource.                                               |
| I08 | Gesture hanya soal orphan timer; useHomeScreenGestures.ts:327-339                          | Ada masalah lebih spesifik: setelah rejected swipe, style closed dikosongkan padahal NotificationCenter:80-86 bergantung pada inline style. Reproduksi state-vs-DOM desinkronisasi.                          |
| I09 | Repeated countdown Camera; Camera.tsx:148-170,260-264                                      | Guard/ref/unmount cleanup tidak ada; tombol masih aktif. Interval self-clears setelah selesai. Setelah unmount null refs menghalangi capture body; jangan klaim pasti menyimpan foto sesudah unmount.        |
| I10 | Recording tidak difinalisasi saat track berakhir                                           | Salah sebagian. Stream hook:68-81 stop track; Camera:186-194 sudah onstop export. Masalah UI/ref tidak direkonsiliasi untuk stop otomatis.                                                                   |
| I11 | Inactive MediaRecorder.stop pasti InvalidStateError                                        | Salah menurut W3C stop algorithm: inactive => abort steps/no-op. Hapus diagnosis exception ini; start/constructor memiliki jalur gagal berbeda.                                                              |
| I12 | Clock drift; Clock.tsx:66-92                                                               | Benar secara algoritme callback count, bukan bukti interval bocor. Timestamp/deadline memperbaiki accuracy; pertahankan pause/resume. P2.                                                                    |
| I13 | Setiap tablet rotate kehilangan seluruh data; deviceDetection.ts:26-44, app/page.tsx:28-52 | Overclaim. Hanya crossing breakpoint mengganti shell; state lokal reset, store global/persisted data tidak otomatis hilang. Pilih state yang perlu dipertahankan.                                            |
| I14 | Semua cadence battery/clock perlu diseragamkan                                             | Tidak. Widget:13-27 sengaja 5 menit, MobileClock:14-44 sengaja minute-aligned; ControlCenter sekali saat mount. Shared hook boleh bila bermanfaat, jangan hapus kebijakan berbeda.                           |
| I15 | Minimize timeout saja masalahnya; Window.tsx:18,60,72-81                                   | Temuan tambahan: isMinimizing tidak reset; restore Show All di MenuBar:143 hanya mengubah store. Dengan target Dock, window dapat tetap opacity 0. Reproduksi browser diperlukan.                            |

## Matriks Accessibility

| ID  | Klaim / sumber                                                                              | Putusan dan tindakan                                                                                                                                                                                                              |
| --- | ------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| A01 | Semua panel mounted tersembunyi tetap tabbable                                              | Salah sebagai generalisasi. NotificationCenter hanya transform/opacity/pointerEvents; Spotlight memakai invisible, MobileControlCenter visibility hidden, ContextMenu conditional mount. Uji closed dan exit transition terpisah. |
| A02 | Desktop Control Center closed state; ControlCenter.tsx:188-194                              | Panel memakai custom open/closed class tanpa definisi ditemukan pada source CSS dan pencarian CSS hasil build. Backdrop punya visibility sendiri. Reproduksi visible/focus behavior.                                              |
| A03 | Initial focus tidak ada di semua dialog                                                     | Salah. Spotlight/useEffect dan beberapa input dialog sudah autoFocus. Return focus dan initial focus delete dialog belum lengkap. Tujuan fokus mengikuti workflow, bukan selalu trigger lama.                                     |
| A04 | Tambahkan aria-modal ke semua overlay                                                       | Salah dan berisiko bagi AT. Hanya modalitas nyata boleh aria-modal/focus containment. Window-local dialog dan disclosure perlu keputusan berbeda.                                                                                 |
| A05 | Semua icon button tidak punya label                                                         | Salah. Banyak launcher/window controls sudah berlabel. Apple menu SVG-only dan sebagian icon compose masih perlu nama; WindowHeader outline-none/resize opacity-0 perlu fokus terlihat.                                           |
| A06 | StatusBar tidak punya role                                                                  | Salah. StatusBar.tsx:123-142 sudah role button/tabIndex/label; Enter/Space belum ditangani. Native button adalah perbaikan minimal.                                                                                               |
| A07 | Keyboard launcher/drag tidak ada                                                            | Salah sebagian. Dock/mobile launcher native button dan KeyboardSensor ada. DesktopIcons:53-71, home indicator, notification-open div, resize button perlu alur keyboard nyata.                                                    |
| A08 | Escape tidak pernah ditangani                                                               | Salah. Spotlight dan PhotoViewer sudah menangani; dnd-kit sensor juga. Tambahkan hanya gap dan jaga event ownership ketika beberapa overlay aktif.                                                                                |
| A09 | Slider butuh role/value/keyboard; ControlCenter.tsx:105-135, MobileControlCenter.tsx:67-127 | Valid. Native range atau custom lengkap cukup. Tidak wajib satu shared slider. PageUp/PageDown optional menurut APG, orientasi vertikal relevan.                                                                                  |
| A10 | ContextMenu/Spotlight wajib menu/listbox                                                    | Terlalu spesifik. Action button list bisa sah; Spotlight Top Hit sekarang mock statis, bukan listbox yang sudah bekerja. Jangan menambah role tanpa behavior.                                                                     |
| A11 | BootScreen tidak mengumumkan status/reduced motion                                          | Valid enhancement P2. SVG dekoratif, pulse, tanpa status bermakna. Jangan menambah durasi boot untuk memperbaiki ini.                                                                                                             |

Tidak adanya string role dalam grep tidak membuktikan kontrol native tidak aksesibel. Role yang ada juga tidak otomatis memberikan keyboard behavior.

## Matriks Tooling dan Style

| ID  | Klaim / sumber                                    | Putusan dan tindakan                                                                                                                                                                                         |
| --- | ------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| T01 | Perlu typecheck script/CI/smoke test              | Peningkatan proses yang layak, bukan bug runtime. Script belum ada; workflow repo tidak ditemukan tetapi CI eksternal tidak bisa disimpulkan tidak ada.                                                      |
| T02 | next lint sekarang rusak                          | Tidak; lolos. Migrasi CLI untuk pemeliharaan sebelum upgrade yang menghapusnya.                                                                                                                              |
| T03 | Tailwind JS config autodetected di v4             | Salah. postcss.config.js memakai plugin v4 tanpa @config; utility custom dan class dark variant perlu integrasi eksplisit atau CSS-first setara.                                                             |
| T04 | Semua style iOS/macOS hilang                      | Salah. styles/ios.css:4-18 dan macos.css:4-14 tetap menyediakan CSS manual. Fokus pada utility/token yang hilang; grep hasil build tidak menemukan bg-ios-gray6/text-ios-blue.                               |
| T05 | Dark toggle otomatis sesuai config lama           | Risiko nyata: app/page.tsx:17-26 toggle html.dark, tetapi JS darkMode:'class' tidak dimuat. Verifikasi preference OS berlawanan; audit belum menguji computed style browser.                                 |
| T06 | Tiga import Tailwind pasti tiga payload           | Belum terbukti. Source import ganda benar; bundler/minifier dapat mengubah hasil. Tidak ada pengukuran duplikasi bytes/transfer dalam audit ini.                                                             |
| T07 | Universal cursor menimpa semua button             | Salah alasan specificity. app/globals.css:162-164 universal lebih lemah daripada button:120-124 pada layer yang sama. Jangan hapus otomatis.                                                                 |
| T08 | Universal font tidak bermasalah/sekadar duplikasi | Masalah inheritance spesifik: globals.css:112-117 memberi font langsung ke keturunan Terminal walau parent font-mono pada Terminal.tsx:253. Verifikasi visual, bukan klaim universal selector selalu lambat. |
| T09 | ios-tap-animation dan safe-area duplikat          | Tidak setara. Transition vs animation saling melengkapi; empat sisi safe-area vs top minimum 32px vs bottom-only berbeda. `pb-safe` di Files/TabBar:21 tidak ditemukan definisinya.                          |
| T10 | Tambahkan forceConsistentCasingInFile             | Salah nama; compiler tidak mengenalnya. Benar: forceConsistentCasingInFileNames. Default compiler terpasang sudah true.                                                                                      |
| T11 | Strict TS belum ada/semua flags wajib             | strict sudah true. Indexed-access/unused adalah pilihan tambahan dengan biaya migrasi; lint underscore exemptions perlu diperhatikan agar gate tidak bertentangan.                                           |
| T12 | NodeJS.Timeout memasukkan Node ke client          | Salah. Annotation dihapus saat compile. ReturnType bisa jadi konvensi, bukan lifecycle fix; dengan ambient Node hasilnya bisa tetap Node-shaped.                                                             |
| T13 | Semua navigator tanpa guard adalah SSR bug        | Salah. Effects/handlers browser tidak setara akses module/render SSR. Periksa capability dan rejection spesifik; wrapper isBrowser tidak membuat API tersedia.                                               |
| T14 | Vitest Node harus diganti global                  | Salah. Vitest mendukung DOM environment per file/project; utilitas/store cocok di Node. Kebutuhan nyata tambahan: transform TSX, terbukti oleh import probe yang gagal.                                      |
| T15 | Coverage gate wajib                               | Tidak dibenarkan tanpa batas risiko. Reporting untuk melihat gap boleh; bukan KPI persentase universal.                                                                                                      |
| T16 | Logger + removeConsole produksi wajib             | Tidak. console.warn/error saat ini membawa diagnostics dan diizinkan lint. Blanket stripping dapat menghilangkan bukti kegagalan; wrapper hanya jika ada kebijakan nyata.                                    |

## Matriks Clean Code

| ID  | Klaim lama                                                     | Putusan                                                                                                                                                                                      |
| --- | -------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| C01 | File panjang berarti harus dipecah <200 baris                  | Preferensi, bukan standar correctness. Ekstraksi perlu seam/ownership/testing/reuse yang nyata. Jumlah baris terdahulu sebagian menghitung hanya baris nonkosong, bukan ukuran kompleksitas. |
| C02 | Semua logic harus jadi useMail/useFiles/useTerminalInterpreter | Tidak. Hook bisa hanya memindahkan kompleksitas. Pure command function mungkin lebih mudah dites; function lokal yang jelas juga sah.                                                        |
| C03 | useFinder/useNotes adalah pola yang otomatis benar             | Tidak. useNotes sendiri memiliki bug empty-state; pemisahan file tidak membuktikan kualitas behavior.                                                                                        |
| C04 | Semua app harus memakai useTheme                               | Tidak. useTheme.ts:85-86,113-115 memiliki palette/accent yang tidak sama dengan Settings atau Files/TabBar. Brand/platform differences bukan otomatis drift.                                 |
| C05 | Semua angka literal pindah constants global                    | Tidak. Aturan page24/dock100 yang dibagi memang kandidat; default lokal/typography/threshold berbeda boleh lokal. Samakan semantik, bukan angka.                                             |
| C06 | Semua store harus sama create/export/persist/selector          | Tidak. Curried/direct create didukung; private types dan transient stores valid. Jangan membuat wrapper framework internal demi keseragaman.                                                 |
| C07 | updateWindowPosition/Size harus diganti generic Partial        | Tidak otomatis lebih baik. Narrow actions dapat menjaga invariant. Karena caller tidak ditemukan, penghapusan dead API opsional setelah validasi; broad Partial bukan tujuan.                |
| C08 | Store tidak bisa dites tanpa extract pure functions            | Salah, dibantah probe store asli. getState/setState tersedia tanpa mount. Pure extraction opsional untuk aturan kompleks/reusable.                                                           |
| C09 | BatteryInfo/NetworkInfo duplikat raw navigator type            | Salah ekuivalensi. deviceInfo.ts:1-14,20-25,42-49 adalah snapshot plain/defaulted; types/navigator.ts:5-19 adalah EventTarget. Hapus any jika mungkin, bukan kontrak snapshot.               |
| C10 | FileItem/FileSystemItem cukup alias/deprecate                  | Bentuk berbeda; FileSystemItem tidak ditemukan consumer. Hapus unused type bila tepat; jangan alias data incompatible atau menambah compatibility tanpa consumer.                            |
| C11 | State yang mirip harus diturunkan semua                        | Tidak. HomeScreen.tsx:86-109 menyimpan preview drag terpisah secara sengaja. Draft/snapshot bukan otomatis sumber kebenaran ganda yang salah.                                                |
| C12 | Semua mock/expression harus ke fixtures                        | Opsional. Seed besar mungkin layak; ekspresi font Calculator dan dua kartu Maps tidak otomatis butuh file konfigurasi. Memindah mock tidak menjadikannya data nyata.                         |

## Matriks Font dan Image

| ID  | Klaim lama                                                      | Koreksi                                                                                                                                                                                                       |
| --- | --------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| P01 | 9 font berarti semuanya diunduh awal; total repo adalah payload | Salah. @font-face tidak otomatis fetch semua weight. Inventaris sebelumnya bahkan memasukkan README pada total font; belum ada network measurement.                                                           |
| P02 | Font belum self-hosted/display swap                             | Salah. Semua sembilan deklarasi app/globals.css:4-74 memakai file lokal dan swap. next/font/local opsional, bukan satu-satunya best practice yang sah.                                                        |
| P03 | next/font menjamin CLS nol di aplikasi ini                      | Tidak diukur. Metric fallback dapat membantu; tetap uji layout. Jangan preload semua weight secara otomatis.                                                                                                  |
| P04 | unicode-range Latin mengecilkan file                            | Tidak dengan sendirinya. Perlu subsetting nyata dan evaluasi lisensi/karakter konten pengguna; subsets bukan opsi next/font/local seperti pada Google loader.                                                 |
| P05 | Semua unoptimized salah                                         | Tidak. Next sengaja bypass SVG dan data/blob; static deployment mungkin membutuhkan bypass. Raster wallpaper bisa kandidat optimasi setelah pengukuran.                                                       |
| P06 | SVG tidak perlu audit aset                                      | Salah generalisasi. Gallery.svg:7 dan Maps.svg:7 membungkus PNG base64 256x256. Optimizer bypass benar, tetapi payload masih kandidat peninjauan.                                                             |
| P07 | Semua wallpaper 509-905 KB kandidat LCP awal                    | Ukuran bukan bukti LCP; Maps asset bukan shell wallpaper awal. Pemakaian aktual bergantung fitur yang dibuka.                                                                                                 |
| P08 | WebP/deviceSizes/imageSizes/TTL harus ditulis eksplisit         | Next sudah menyediakan default. Config eksplisit hanya jika kebutuhan menyimpang, bukan bukti optimasi.                                                                                                       |
| P09 | AVIF selalu 3-5x lebih lama/cache dua kali                      | Bukan hasil proyek. Dokumen Next15 memberi perkiraan umum berbeda (sekitar 50% encode lebih lama, 20% lebih kecil), juga bukan jaminan. Jumlah variant tergantung request/config.                             |
| P10 | sizes/priority/blur wajib untuk semua gambar                    | sizes berguna untuk responsive variants; sendiri tidak membuat variant pada unoptimized. Priority panel tertutup perlu dinilai ulang. Blur untuk string dinamis butuh blurDataURL dan tidak menjamin LCP/CLS. |
| P11 | img biasa harus selalu menjadi Image                            | Tidak universal. Nilai ukuran, loading, source, deployment, dan manfaat aktual. Jangan refactor untuk menghapus lint suppression saja.                                                                        |

Kesimpulan aset: pertahankan investigasi P2, jangan membuat implementasi tertentu wajib sebelum profiling dan keputusan deployment.

## Koreksi Scope dan Proses

- Tidak perlu commit/stash atau tree bersih untuk audit/perbaikan. Catat state/diff yang diuji dan koordinasikan perubahan; commit/stash hanya atas izin.
- Tidak ada bukti semua tahap adalah P0 darurat. Data/interaksi utama dijadwalkan P1, hardening dan pemeliharaan P2; fitur baru memerlukan keputusan produk.
- Tidak ada konsensus universal bahwa Zustand harus diganti pada tim 30+, atau bahwa Redux/Jotai hanya layak pada skenario tersebut. Bukti lokal belum menunjukkan kebutuhan migrasi.
- SOLID bukan sinonim fungsi murni, bukan pula kewajiban class hierarchy. Error boundary berbasis class tidak membuktikan arsitektur lain perlu atau tidak perlu class.
- Tidak adanya backend di scope sekarang bukan bukti bahwa semua data di seluruh aplikasi berasal dari localStorage. Banyak state justru hanya memori; kebutuhan backend/auth tetap keputusan fitur.
- Backend masa depan tidak otomatis memerlukan TanStack Query/RTK Query. Pilih mekanisme fetching/cache sesuai kebutuhan nyata.
- Ukuran aset di disk bukan pengecualian terhadap prinsip optimasi berbasis pengukuran.
- Coverage trophy/pyramid bukan rasio wajib semua proyek. Pilih level tes paling sederhana yang menangkap risiko, dengan assertion yang bermakna.
- DoD tidak boleh mewajibkan perluasan demo atau seluruh refactor opsional agar bug nyata dapat ditutup.
- Pernyataan audit terdahulu bahwa seluruh kode sudah dibaca tidak didukung inventaris cakupan lengkap dalam percakapan. Audit ini secara eksplisit membatasi klaim pada seluruh isi plan dan source yang relevan.

## Sumber Teknis

- [W3C MediaStream Recording, stop algorithm](https://www.w3.org/TR/mediastream-recording/#dom-mediarecorder-stop): inactive mengakhiri langkah tanpa exception; semua track ended memicu final data/stop. Ini spesifikasi, bukan pengujian browser lokal.
- [Tailwind v4 upgrade, JavaScript config](https://tailwindcss.com/docs/upgrade-guide#using-a-javascript-config-file): config JS tidak autodetected; butuh @config jika masih dipakai.
- [Next.js 15 Image](https://nextjs.org/docs/15/app/api-reference/components/image): WebP/defaults, SVG bypass, sizes, priority, blurDataURL, tradeoff format. Cocokkan detail minor dengan versi terpasang bila mengubah config.
- [Next.js 15 Font](https://nextjs.org/docs/15/app/api-reference/components/font): localFont, preload, fallback, display, subsets khusus Google.
- [Vitest environments](https://vitest.dev/guide/environment.html): environment Node default, per-file DOM environment didukung.
- [TypeScript casing option](https://www.typescriptlang.org/tsconfig/forceConsistentCasingInFileNames.html): ejaan opsi yang benar. Default dicek pada compiler 5.9.3 terpasang.
- [WAI-ARIA slider](https://www.w3.org/WAI/ARIA/apg/patterns/slider/): semantik/value/orientation dan keyboard; PageUp/PageDown opsional.
- [WAI-ARIA modal dialog](https://www.w3.org/WAI/ARIA/apg/patterns/dialog-modal/): aria-modal hanya jika perilaku modal benar dan fokus ditangani.
- Implementasi lokal Zustand 5.0.8: `node_modules/zustand/middleware.js:329-405` untuk default version/migrate; vanilla API juga terbukti lewat probe store asli. Endpoint web Zustand yang dicoba tidak tersedia, jadi tidak dipakai sebagai bukti.

Sumber pihak ketiga berlabel "2026" atau kata "konsensus" tidak dipakai sebagai pengganti dokumentasi resmi, implementasi terpasang, atau pengukuran.
