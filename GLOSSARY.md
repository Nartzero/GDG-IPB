# Autentikasi Pengguna

Konteks untuk proses pendaftaran, autentikasi, dan identifikasi jenis akun pengguna melalui antarmuka web tanpa penyedia login pihak ketiga.

## Language

**Masuk**:
Proses autentikasi **Akun** yang sudah terdaftar menggunakan email dan kata sandi melalui Firebase Auth.
_Avoid_: Sign in, login (untuk teks antarmuka)

**Daftar**:
Proses pembuatan **Akun** baru dengan mengisi nama lengkap, email, kata sandi, konfirmasi kata sandi, dan memilih **Jenis Akun**. Setelah berhasil, pengguna tidak otomatis masuk dan harus melakukan **Masuk** ulang.
_Avoid_: Sign up, register (untuk teks antarmuka)

**Akun**:
Entitas identitas terdaftar di Firebase Auth yang juga memiliki dokumen profil pada koleksi `users` di Firestore berisi nama lengkap, email unik, dan tepat satu **Jenis Akun**.
_Avoid_: Profile, member

**Jenis Akun**:
Peran yang melekat pada sebuah **Akun**, saat ini terdiri dari `User` (`user`) atau `Super Admin` (`super_admin`).
_Avoid_: Tipe login, portal

**Kode Undangan**:
Kunci verifikasi yang wajib diisi saat melakukan **Daftar** sebagai `Super Admin` untuk mencegah pendaftaran admin tanpa izin.
_Avoid_: Token login, password kedua
