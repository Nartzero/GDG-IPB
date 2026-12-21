# Batasi pendaftaran Super Admin dengan Kode Undangan

Karena form **Daftar** berada di halaman publik dan menyediakan pilihan **Jenis Akun** `Super Admin`, siapa pun berpotensi mendaftarkan diri sebagai admin bila dibiarkan terbuka. Oleh karena itu, pendaftaran `Super Admin` wajib menyertakan **Kode Undangan** yang tidak boleh di-hardcode di kode frontend React.

## Considered Options

- **Terbuka tanpa verifikasi**: ditolak karena membuka celah eskalasi hak akses.
- **Hardcode di client React**: ditolak karena nilai dapat dibaca langsung dari bundle/DevTools browser.
- **Verifikasi di luar client (Firestore Security Rules / backend)**: dipilih agar kerahasiaan kode tetap terjaga.
