function BuildingIcon() {
  return (
    <svg
      width="22"
      height="22"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <rect x="4" y="2" width="16" height="20" rx="2" ry="2" />
      <path d="M9 22v-4h6v4" />
      <path d="M8 6h.01" />
      <path d="M16 6h.01" />
      <path d="M12 6h.01" />
      <path d="M12 10h.01" />
      <path d="M12 14h.01" />
      <path d="M16 10h.01" />
      <path d="M16 14h.01" />
      <path d="M8 10h.01" />
      <path d="M8 14h.01" />
    </svg>
  )
}

function UserIcon() {
  return (
    <svg
      width="22"
      height="22"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
      <circle cx="9" cy="7" r="4" />
      <path d="M22 21v-2a4 4 0 0 0-3-3.87" />
      <path d="M16 3.13a4 4 0 0 1 0 7.75" />
    </svg>
  )
}

function ChevronRightIcon() {
  return (
    <svg
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="m9 18 6-6-6-6" />
    </svg>
  )
}

export default function RoleSelector({ onSelect, notice = '' }) {
  return (
    <main className="page">
      <section className="auth-card role-card" aria-labelledby="role-title">
        <div className="brand-header">
          <span className="brand-mark" aria-hidden="true">
            <img className="brand-logo" src="/aruna-logo.png" alt="" />
            aruna
          </span>
          <h1 id="role-title" className="auth-title role-title">
            Pilih Akses Masuk
          </h1>
          <p className="auth-subtitle">
            Tentukan peran kamu sebelum melanjutkan ke halaman autentikasi.
          </p>
        </div>

        {notice && (
          <p className="alert alert-success" role="status">
            {notice}
          </p>
        )}

        <div className="role-options" role="list">
          <button
            type="button"
            className="role-option"
            onClick={() => onSelect('operator')}
          >
            <span className="role-icon role-icon-operator">
              <BuildingIcon />
            </span>
            <span className="role-content">
              <span className="role-label">Operator</span>
              <span className="role-desc">
                Masukkan nama perusahaan dan kode perusahaan yang dibuat oleh
                server, atau daftarkan perusahaan baru.
              </span>
            </span>
            <span className="role-arrow">
              <ChevronRightIcon />
            </span>
          </button>

          <button
            type="button"
            className="role-option"
            onClick={() => onSelect('pengguna')}
          >
            <span className="role-icon role-icon-user">
              <UserIcon />
            </span>
            <span className="role-content">
              <span className="role-label">Pengguna</span>
              <span className="role-desc">
                Masuk atau ajukan bergabung ke perusahaan cukup menggunakan kode
                perusahaan aktif.
              </span>
            </span>
            <span className="role-arrow">
              <ChevronRightIcon />
            </span>
          </button>
        </div>
      </section>
    </main>
  )
}
