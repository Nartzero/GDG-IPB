# Gunakan Firebase Auth + Firestore untuk halaman Masuk & Daftar

Halaman ini dibangun sebagai React + Vite yang langsung terhubung ke Firebase Auth dan koleksi `users` di Firestore untuk menghasilkan Firebase ID Token (`Authorization: Bearer <FirebaseIDToken>`). Komponen pasca-login (Backend Golang API & Worker, Resend Mailer, Supabase PostgreSQL, dan AI Pipeline) sengaja berada di luar cakupan tugas ini dan hanya disiapkan kontrak integrasinya.

## Consequences

- Setelah **Daftar** berhasil, klien memanggil `signOut` agar pengguna harus melakukan **Masuk** ulang (tanpa auto-login).
- Validasi dan tampilan pengujian pasca-login hanya bersifat sementara selama verifikasi dan tidak dipertahankan sebagai fitur produk.
