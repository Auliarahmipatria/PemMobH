# Menyiapkan Supabase Auth Bidly

## Konfigurasi lokal

1. Buat project Supabase, lalu salin Project URL dan publishable key dari menu **Connect**.
2. Jika `.env.local` sudah ada untuk server push, tambahkan `EXPO_PUBLIC_SUPABASE_URL` dan `EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY` tanpa menghapus `EXPO_PUBLIC_PUSH_API_URL`. Jika belum ada, salin `.env.example` menjadi `.env.local`. File tersebut sudah diabaikan Git.
3. Jangan masukkan `service_role` key ke aplikasi. Aplikasi hanya memakai publishable key; aturan akses tabel tetap perlu dilindungi dengan RLS.
4. Mulai ulang Expo setelah mengubah `.env.local`, misalnya dengan `npx expo start --clear`.
5. Daftar dengan email dan password. Jika konfirmasi email Supabase aktif, buka tautan konfirmasi dari email lalu masuk dengan akun tersebut.

Project memakai penyimpanan sesi terenkripsi pada iOS/Android: isi sesi dienkripsi ke AsyncStorage dan kunci AES disimpan di Expo SecureStore. Di web, AsyncStorage menjadi fallback karena SecureStore hanya tersedia pada platform native.

## Alur aplikasi

- `AuthContext` memuat sesi awal dan berlangganan perubahan melalui `onAuthStateChange`.
- Login, daftar, dan logout memakai Supabase Auth serta menampilkan status proses dan error.
- Dashboard hanya dirender ketika ada sesi. Route Explore dan detail produk memakai `Stack.Protected` dan kembali ke halaman login jika sesi tidak ada.
- Jika pengguna mengaktifkan biometrik, sesi yang dipulihkan setelah aplikasi dibuka kembali meminta verifikasi biometrik. Keluar ke halaman login tetap tersedia sebagai jalur pemulihan.

Route guard berjalan pada sisi aplikasi. Endpoint atau tabel database tetap harus memakai kebijakan akses server/database yang sesuai; route guard bukan pengganti RLS.
