import {
  EmailAuthProvider,
  GoogleAuthProvider,
  createUserWithEmailAndPassword,
  deleteUser,
  reauthenticateWithCredential,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updatePassword,
  updateProfile,
} from 'firebase/auth'
import { doc, getDoc } from 'firebase/firestore'
import { auth, db, isFirebaseConfigured } from '../lib/firebase'

function ensureFirebaseReady() {
  if (!isFirebaseConfigured || !auth) {
    throw new Error(
      'Konfigurasi Firebase belum diisi. Lengkapi file .env sesuai kebutuhan project.',
    )
  }
}

export function mapAuthError(error) {
  const code = error?.code ?? ''

  switch (code) {
    case 'auth/email-already-in-use':
      return 'Email sudah terdaftar dan tidak dapat digunakan lagi.'
    case 'auth/invalid-email':
      return 'Format email tidak valid.'
    case 'auth/weak-password':
      return 'Kata sandi minimal 6 karakter.'
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return 'Email atau kata sandi salah.'
    case 'auth/requires-recent-login':
      return 'Sesi terlalu lama. Silakan keluar dan masuk kembali sebelum mengubah kata sandi.'
    case 'auth/popup-closed-by-user':
      return 'Jendela masuk Google ditutup sebelum selesai.'
    case 'auth/popup-blocked':
      return 'Pop-up diblokir oleh browser. Izinkan pop-up lalu coba lagi.'
    case 'auth/too-many-requests':
      return 'Terlalu banyak percobaan. Silakan coba beberapa saat lagi.'
    case 'auth/network-request-failed':
      return 'Koneksi bermasalah. Periksa jaringan kamu.'
    case 'permission-denied':
      return 'Akses profil Firestore ditolak oleh aturan keamanan.'
    default:
      return error?.message || 'Terjadi kesalahan. Silakan coba lagi.'
  }
}

/**
 * Membuat akun Firebase Auth saja; dokumen users/{uid} (role: admin/user)
 * ditulis secara ketat oleh backend Golang agar RBAC tidak dapat dimanipulasi klien.
 */
export async function registerFirebaseAccount({ fullName, email, password }) {
  ensureFirebaseReady()

  const normalizedName = fullName.trim()
  const normalizedEmail = email.trim().toLowerCase()

  const credential = await createUserWithEmailAndPassword(
    auth,
    normalizedEmail,
    password,
  )
  const user = credential.user

  if (normalizedName) {
    await updateProfile(user, { displayName: normalizedName }).catch(() => {})
  }

  const idToken = await user.getIdToken()
  return { user, idToken }
}

/**
 * Menghapus akun Firebase Auth yang baru dibuat jika validasi backend gagal
 * (mis. duplikat email/nama/perusahaan atau kode perusahaan tidak valid).
 */
export async function cleanupFirebaseUser(user) {
  if (user) {
    try {
      await deleteUser(user)
      return
    } catch {
      // Fallback signOut jika deleteUser ditolak.
    }
  }
  await logoutAccount().catch(() => {})
}

export async function loginAccount({ email, password }) {
  ensureFirebaseReady()

  const normalizedEmail = email.trim().toLowerCase()
  const credential = await signInWithEmailAndPassword(
    auth,
    normalizedEmail,
    password,
  )
  const user = credential.user
  const idToken = await user.getIdToken()
  const profile = await getUserProfile(user.uid)

  return { user, profile, idToken }
}

export async function loginWithGoogle() {
  ensureFirebaseReady()

  const provider = new GoogleAuthProvider()
  provider.setCustomParameters({ prompt: 'select_account' })
  const credential = await signInWithPopup(auth, provider)
  const user = credential.user
  const idToken = await user.getIdToken()
  const profile = await getUserProfile(user.uid)

  return { user, profile, idToken }
}

export async function getUserProfile(uid) {
  if (!isFirebaseConfigured || !db || !uid) return null
  try {
    const snapshot = await getDoc(doc(db, 'users', uid))
    return snapshot.exists() ? snapshot.data() : null
  } catch {
    return null
  }
}

export async function refreshCurrentIdToken() {
  ensureFirebaseReady()
  const user = auth.currentUser
  if (!user) {
    throw new Error('Sesi autentikasi tidak ditemukan. Silakan masuk kembali.')
  }
  const idToken = await user.getIdToken(true)
  const profile = await getUserProfile(user.uid)
  return { user, profile, idToken }
}

export async function logoutAccount() {
  if (!auth) return
  await signOut(auth)
}

export async function changeAccountPassword({ currentPassword, newPassword }) {
  ensureFirebaseReady()
  const user = auth.currentUser
  if (!user || !user.email) {
    throw new Error('Sesi autentikasi tidak ditemukan. Silakan masuk kembali.')
  }

  const hasPasswordProvider = (user.providerData || []).some(
    (p) => p.providerId === 'password',
  )
  if (!hasPasswordProvider) {
    throw new Error(
      'Akun ini masuk menggunakan Google. Ubah kata sandi melalui pengaturan akun Google Anda.',
    )
  }

  const credential = EmailAuthProvider.credential(user.email, currentPassword)
  await reauthenticateWithCredential(user, credential)
  await updatePassword(user, newPassword)
}

export async function updateAccountDisplayName(displayName) {
  ensureFirebaseReady()
  const user = auth.currentUser
  if (!user) return
  await updateProfile(user, { displayName: displayName.trim() })
}

const PHOTO_STORAGE_PREFIX = 'aruna_profile_photo_'

export function getLocalProfilePhoto(uid) {
  if (!uid) return ''
  try {
    return window.localStorage.getItem(`${PHOTO_STORAGE_PREFIX}${uid}`) || ''
  } catch {
    return ''
  }
}

export function saveLocalProfilePhoto(uid, photoUrl) {
  if (!uid) return
  try {
    if (photoUrl) {
      window.localStorage.setItem(`${PHOTO_STORAGE_PREFIX}${uid}`, photoUrl)
    } else {
      window.localStorage.removeItem(`${PHOTO_STORAGE_PREFIX}${uid}`)
    }
  } catch {
    // Abaikan jika storage penuh atau diblokir.
  }
}
