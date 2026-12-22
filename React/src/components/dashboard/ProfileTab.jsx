import { useCallback, useEffect, useRef, useState } from 'react'
import {
  getMyNameRequest,
  requestNameChange,
  updateMyProfile,
} from '../../services/apiService'
import {
  changeAccountPassword,
  getLocalProfilePhoto,
  mapAuthError,
  saveLocalProfilePhoto,
  updateAccountDisplayName,
} from '../../services/authService'
import { getEffectiveRole, getRoleDisplayLabel } from '../../utils/rbac'

const PASSWORD_RULES = [
  { id: 'length', label: 'Minimal 8 karakter', test: (v) => v.length >= 8 },
  { id: 'upper', label: 'Minimal 1 huruf besar', test: (v) => /[A-Z]/.test(v) },
  { id: 'lower', label: 'Minimal 1 huruf kecil', test: (v) => /[a-z]/.test(v) },
  { id: 'digit', label: 'Minimal 1 angka', test: (v) => /\d/.test(v) },
]

function resizeImageToDataUrl(file, size = 240) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => {
      const img = new Image()
      img.onload = () => {
        const canvas = document.createElement('canvas')
        canvas.width = size
        canvas.height = size
        const ctx = canvas.getContext('2d')
        if (!ctx) {
          reject(new Error('Gagal memproses gambar.'))
          return
        }
        const minSide = Math.min(img.width, img.height)
        const sx = (img.width - minSide) / 2
        const sy = (img.height - minSide) / 2
        ctx.drawImage(img, sx, sy, minSide, minSide, 0, 0, size, size)
        resolve(canvas.toDataURL('image/jpeg', 0.84))
      }
      img.onerror = () => reject(new Error('File gambar tidak dapat dibaca.'))
      img.src = String(reader.result || '')
    }
    reader.onerror = () => reject(new Error('Gagal membaca file gambar.'))
    reader.readAsDataURL(file)
  })
}

export default function ProfileTab({ session, onSessionUpdate }) {
  const uid = session.user?.uid || session.profile?.uid || ''
  const isAdmin = getEffectiveRole(session) === 'admin'
  const initialPhoto =
    session.profile?.photo_url || getLocalProfilePhoto(uid) || ''
  const initialName =
    session.profile?.display_name ||
    session.profile?.full_name ||
    session.user?.displayName ||
    ''

  const [displayNameInput, setDisplayNameInput] = useState(initialName)
  const [nameRequest, setNameRequest] = useState(null)
  const [nameBusy, setNameBusy] = useState(false)
  const [nameError, setNameError] = useState('')
  const [nameNotice, setNameNotice] = useState('')

  const [photoPreview, setPhotoPreview] = useState(initialPhoto)
  const [photoBusy, setPhotoBusy] = useState(false)
  const [photoError, setPhotoError] = useState('')
  const [photoNotice, setPhotoNotice] = useState('')
  const fileInputRef = useRef(null)

  const [currentPassword, setCurrentPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [showPasswords, setShowPasswords] = useState(false)
  const [pwBusy, setPwBusy] = useState(false)
  const [pwError, setPwError] = useState('')
  const [pwNotice, setPwNotice] = useState('')

  const displayName = initialName || session.user?.email || 'Pengguna'
  const avatarChar = displayName.trim().charAt(0).toUpperCase() || 'A'
  const roleLabel = getRoleDisplayLabel(session)

  const loadNameRequest = useCallback(async () => {
    if (isAdmin || !session.idToken) return
    const res = await getMyNameRequest(session.idToken)
    if (res.ok && res.data) {
      setNameRequest(res.data)
      if (
        res.data.status === 'approved' &&
        res.data.requested_name &&
        res.data.requested_name !== initialName
      ) {
        await updateAccountDisplayName(res.data.requested_name).catch(() => {})
        onSessionUpdate?.({
          ...session,
          user: session.user
            ? { ...session.user, displayName: res.data.requested_name }
            : session.user,
          profile: {
            ...(session.profile || {}),
            display_name: res.data.requested_name,
            full_name: res.data.requested_name,
          },
          member: session.member
            ? { ...session.member, display_name: res.data.requested_name }
            : session.member,
        })
      }
    }
  }, [isAdmin, session, initialName, onSessionUpdate])

  useEffect(() => {
    const id = window.setTimeout(() => {
      void loadNameRequest()
    }, 0)
    return () => window.clearTimeout(id)
  }, [loadNameRequest])

  async function handleSaveDisplayName(event) {
    event.preventDefault()
    const cleanName = displayNameInput.trim()
    setNameError('')
    setNameNotice('')

    if (cleanName.length < 2 || cleanName.length > 120) {
      setNameError('Nama lengkap harus terdiri dari 2 sampai 120 karakter.')
      return
    }

    setNameBusy(true)
    try {
      if (!isAdmin) {
        const res = await requestNameChange({
          idToken: session.idToken,
          requestedName: cleanName,
        })
        if (!res.ok) {
          setNameError(res.error || 'Gagal mengajukan perubahan nama.')
          setNameBusy(false)
          return
        }
        setNameRequest(res.data)
        setNameNotice(
          `Permintaan ubah nama menjadi "${cleanName}" telah dikirim ke Admin untuk disetujui.`,
        )
        setNameBusy(false)
        return
      }

      if (session.idToken) {
        const res = await updateMyProfile({
          idToken: session.idToken,
          displayName: cleanName,
        })
        if (!res.ok && res.status !== 404 && res.status !== 501 && !res.networkError) {
          setNameError(res.error || 'Gagal memperbarui nama.')
          setNameBusy(false)
          return
        }
      }

      await updateAccountDisplayName(cleanName).catch(() => {})

      onSessionUpdate?.({
        ...session,
        user: session.user
          ? { ...session.user, displayName: cleanName }
          : session.user,
        profile: {
          ...(session.profile || {}),
          display_name: cleanName,
          full_name: cleanName,
        },
        member: session.member
          ? { ...session.member, display_name: cleanName }
          : session.member,
      })

      setNameNotice('Nama berhasil diperbarui.')
    } catch (err) {
      setNameError(mapAuthError(err))
    } finally {
      setNameBusy(false)
    }
  }

  async function handleSelectPhoto(event) {
    const file = event.target.files?.[0]
    if (!file) return
    setPhotoError('')
    setPhotoNotice('')

    if (!file.type.startsWith('image/')) {
      setPhotoError('Pilih file gambar (JPG, PNG, atau WebP).')
      return
    }
    if (file.size > 5 * 1024 * 1024) {
      setPhotoError('Ukuran file maksimal 5 MB.')
      return
    }

    try {
      const dataUrl = await resizeImageToDataUrl(file, 240)
      setPhotoPreview(dataUrl)
    } catch (err) {
      setPhotoError(err?.message || 'Gagal memproses gambar.')
    } finally {
      if (fileInputRef.current) fileInputRef.current.value = ''
    }
  }

  async function persistPhoto(nextPhoto) {
    setPhotoBusy(true)
    setPhotoError('')
    setPhotoNotice('')

    saveLocalProfilePhoto(uid, nextPhoto)

    let savedRemote = false
    if (session.idToken) {
      const res = await updateMyProfile({
        idToken: session.idToken,
        photoUrl: nextPhoto,
      })
      if (res.ok) {
        savedRemote = true
      } else if (res.status !== 404 && res.status !== 501 && !res.networkError) {
        setPhotoBusy(false)
        setPhotoError(res.error || 'Gagal menyimpan foto profil.')
        return
      }
    }

    onSessionUpdate?.({
      ...session,
      profile: {
        ...(session.profile || {}),
        photo_url: nextPhoto,
      },
    })

    setPhotoBusy(false)
    setPhotoNotice(
      nextPhoto
        ? savedRemote
          ? 'Foto profil berhasil diperbarui.'
          : 'Foto profil disimpan di perangkat ini.'
        : 'Foto profil berhasil dihapus.',
    )
  }

  async function handlePasswordSubmit(event) {
    event.preventDefault()
    setPwError('')
    setPwNotice('')

    if (!currentPassword) {
      setPwError('Kata sandi saat ini wajib diisi.')
      return
    }
    const failedRule = PASSWORD_RULES.find((r) => !r.test(newPassword))
    if (failedRule) {
      setPwError(`Kata sandi baru belum memenuhi syarat: ${failedRule.label.toLowerCase()}.`)
      return
    }
    if (newPassword !== confirmPassword) {
      setPwError('Konfirmasi kata sandi baru tidak cocok.')
      return
    }
    if (currentPassword === newPassword) {
      setPwError('Kata sandi baru harus berbeda dari kata sandi saat ini.')
      return
    }

    setPwBusy(true)
    try {
      await changeAccountPassword({ currentPassword, newPassword })
      setCurrentPassword('')
      setNewPassword('')
      setConfirmPassword('')
      setPwNotice('Kata sandi berhasil diperbarui.')
    } catch (err) {
      setPwError(mapAuthError(err))
    } finally {
      setPwBusy(false)
    }
  }

  return (
    <div className="grid-2">
      <section className="dash-card">
        <div className="dash-card-head">
          <div>
            <h2 className="dash-card-title">Profil & Ganti Nama</h2>
          </div>
        </div>

        {!isAdmin && nameRequest?.status === 'rejected' && (
          <div className="alert alert-warning" role="alert" style={{ marginBottom: 0 }}>
            <strong>Peringatan:</strong> Nama tidak dapat diubah. Permintaan ubah nama menjadi{' '}
            <strong>{nameRequest.requested_name}</strong> ditolak oleh Admin
            {nameRequest.reviewer_note ? ` (${nameRequest.reviewer_note})` : '.'}
          </div>
        )}
        {!isAdmin && nameRequest?.status === 'pending' && (
          <div className="alert alert-info" role="status" style={{ marginBottom: 0 }}>
            Permintaan ubah nama menjadi <strong>{nameRequest.requested_name}</strong> sedang menunggu persetujuan Admin.
          </div>
        )}

        {nameError && (
          <div className="alert alert-error" role="alert" style={{ marginBottom: 0 }}>
            {nameError}
          </div>
        )}
        {nameNotice && (
          <div className="alert alert-success" role="status" style={{ marginBottom: 0 }}>
            {nameNotice}
          </div>
        )}

        <form className="dash-inline-form" onSubmit={handleSaveDisplayName}>
          <div className="field">
            <label className="field-label" htmlFor="prof-display-name">
              Nama Lengkap
            </label>
            <input
              id="prof-display-name"
              type="text"
              className="dash-input"
              placeholder="Masukkan nama lengkap"
              value={displayNameInput}
              onChange={(e) => setDisplayNameInput(e.target.value)}
              disabled={nameBusy}
              required
            />
          </div>
          <button
            type="submit"
            className="btn btn-primary"
            disabled={nameBusy || displayNameInput.trim() === initialName.trim()}
          >
            {nameBusy
              ? 'Memproses...'
              : isAdmin
                ? 'Simpan Nama'
                : 'Ajukan Ganti Nama'}
          </button>
        </form>

        {photoError && (
          <div className="alert alert-error" role="alert" style={{ marginBottom: 0 }}>
            {photoError}
          </div>
        )}
        {photoNotice && (
          <div className="alert alert-success" role="status" style={{ marginBottom: 0 }}>
            {photoNotice}
          </div>
        )}

        <div className="profile-photo-row">
          {photoPreview ? (
            <img
              src={photoPreview}
              alt={displayName}
              className="profile-avatar-lg profile-avatar-img"
            />
          ) : (
            <span className="profile-avatar-lg" aria-hidden="true">
              {avatarChar}
            </span>
          )}

          <div className="profile-photo-actions">
            <input
              ref={fileInputRef}
              type="file"
              accept="image/png,image/jpeg,image/webp"
              className="sr-only"
              onChange={handleSelectPhoto}
            />
            <div className="table-actions">
              <button
                type="button"
                className="btn btn-outline btn-sm"
                onClick={() => fileInputRef.current?.click()}
                disabled={photoBusy}
              >
                Pilih Foto
              </button>
              <button
                type="button"
                className="btn btn-primary btn-sm"
                onClick={() => persistPhoto(photoPreview)}
                disabled={photoBusy || photoPreview === initialPhoto}
              >
                {photoBusy ? 'Menyimpan...' : 'Simpan Foto'}
              </button>
              {photoPreview && (
                <button
                  type="button"
                  className="btn btn-danger btn-sm"
                  onClick={() => {
                    setPhotoPreview('')
                    void persistPhoto('')
                  }}
                  disabled={photoBusy}
                >
                  Hapus
                </button>
              )}
            </div>
            <span className="field-hint">Format JPG, PNG, atau WebP (maks. 5 MB).</span>
          </div>
        </div>

        <div className="session-info" style={{ marginBottom: 0 }}>
          <div className="session-row">
            <span className="session-label">Email</span>
            <span className="session-value">{session.user?.email || '-'}</span>
          </div>
          <div className="session-row">
            <span className="session-label">Perusahaan</span>
            <span className="session-value">
              {session.companyName || session.member?.company_id || '-'}
            </span>
          </div>
          <div className="session-row">
            <span className="session-label">Peran</span>
            <span className="session-value">{roleLabel}</span>
          </div>
        </div>
      </section>

      <section className="dash-card">
        <div className="dash-card-head">
          <div>
            <h2 className="dash-card-title">Ubah Kata Sandi</h2>
          </div>
          <button
            type="button"
            className="btn btn-outline btn-sm"
            onClick={() => setShowPasswords((prev) => !prev)}
          >
            {showPasswords ? 'Sembunyikan' : 'Tampilkan'}
          </button>
        </div>

        {pwError && (
          <div className="alert alert-error" role="alert" style={{ marginBottom: 0 }}>
            {pwError}
          </div>
        )}
        {pwNotice && (
          <div className="alert alert-success" role="status" style={{ marginBottom: 0 }}>
            {pwNotice}
          </div>
        )}

        <form className="dash-form" onSubmit={handlePasswordSubmit}>
          <div className="field">
            <label className="field-label" htmlFor="prof-curr-pw">
              Kata Sandi Saat Ini
            </label>
            <input
              id="prof-curr-pw"
              type={showPasswords ? 'text' : 'password'}
              className="dash-input"
              placeholder="Masukkan kata sandi saat ini"
              autoComplete="current-password"
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              disabled={pwBusy}
              required
            />
          </div>

          <div className="field">
            <label className="field-label" htmlFor="prof-new-pw">
              Kata Sandi Baru
            </label>
            <input
              id="prof-new-pw"
              type={showPasswords ? 'text' : 'password'}
              className="dash-input"
              placeholder="Minimal 8 karakter"
              autoComplete="new-password"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              disabled={pwBusy}
              required
            />
            {newPassword.length > 0 && (
              <ul className="password-rules" aria-label="Syarat kata sandi">
                {PASSWORD_RULES.map((rule) => {
                  const passed = rule.test(newPassword)
                  return (
                    <li
                      key={rule.id}
                      className={`password-rule ${passed ? 'passed' : ''}`}
                    >
                      <span aria-hidden="true">{passed ? '✓' : '•'}</span>
                      <span>{rule.label}</span>
                    </li>
                  )
                })}
              </ul>
            )}
          </div>

          <div className="field">
            <label className="field-label" htmlFor="prof-confirm-pw">
              Konfirmasi Kata Sandi Baru
            </label>
            <input
              id="prof-confirm-pw"
              type={showPasswords ? 'text' : 'password'}
              className="dash-input"
              placeholder="Ulangi kata sandi baru"
              autoComplete="new-password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              disabled={pwBusy}
              required
            />
          </div>

          <div>
            <button type="submit" className="btn btn-primary" disabled={pwBusy}>
              {pwBusy ? 'Menyimpan...' : 'Simpan Kata Sandi'}
            </button>
          </div>
        </form>
      </section>
    </div>
  )
}
