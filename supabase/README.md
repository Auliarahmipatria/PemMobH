# Lelang bersama Bidly

Kode aplikasi membaca tabel `bidly_auctions` dan mencatat bid melalui fungsi `place_bidly_bid`. Perubahan harga diterima melalui Supabase Realtime.

## Persiapan project uji

1. Gunakan project Supabase uji yang dituju aplikasi melalui `.env.local`.
2. Buka `bidly_auctions.sql` di folder ini. Pengelola project perlu meninjau dan menerapkan skrip melalui SQL Editor pada project tujuan. Skrip menambahkan tabel, fungsi, tiga contoh produk, dan publikasi Realtime.
3. Siapkan penyimpanan foto bernama `bidly-listings` agar foto listing baru dapat ditampilkan lewat URL pada semua perangkat. Produk contoh memakai URL gambar yang sudah ada.
4. Mulai ulang Expo dan masuk dari dua HP dengan project Supabase yang sama. Ajukan bid dari satu HP dan amati harga di HP lain.

Skrip ini belum diterapkan ke dashboard Supabase. Untuk project produksi, pengelola perlu meninjau konfigurasi dan penerapannya terlebih dahulu.

Lelang baru diberi batas waktu tujuh hari sejak dibuat. Bid lama yang tersimpan di perangkat tidak dipindahkan otomatis ke database bersama.
