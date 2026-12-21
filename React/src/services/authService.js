import {
  createUserWithEmailAndPassword,
  deleteUser,
  signInWithEmailAndPassword,
  signOut,
} from 'firebase/auth'
import { doc, getDoc, serverTimestamp, setDoc } from 'firebase/firestore'
import { auth, db, isFirebaseConfigured } from '../lib/firebase'

function ensureFirebaseReady() {
  if (!isFirebaseConfigured || !auth || !db) {
    throw new Error(
      'Konfigurasi Firebase belum diisi. Lengkapi file .env sesuai .env.example.',
    )
  }
}

export function mapAuthError(error, { role } = {}) {
  const code = error?.code ?? ''

  switch (code) {
    case 'auth/email-already-in-use':
      return 'Email sudah terdaftar.'
    case 'auth/invalid-email':
      return 'Format email tidak valid.'
    case 'auth/weak-password':
      return 'Kata sandi minimal 6 karakter.'
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return 'Email atau kata sandi salah.'
    case 'auth/too-many-requests':
      return 'Terlalu banyak percobaan. Silakan coba beberapa saat lagi.'
    case 'auth/network-request-failed':
      return 'Koneksi bermasalah. Periksa jaringan kamu.'
    case 'permission-denied':
      if (role === 'super_admin') {
        return 'Kode undangan Super Admin tidak valid.'
      }
      return 'Akses ditolak oleh aturan keamanan Firestore.'
    default:
      return error?.message || 'Terjadi kesalahan. Silakan coba lagi.'
  }
}

export async function registerAccount({
  fullName,
  email,
  password,
  role,
  inviteCode,
}) {
  ensureFirebaseReady()

  const normalizedName = fullName.trim()
  const normalizedEmail = email.trim().toLowerCase()
  const normalizedInviteCode = inviteCode?.trim() ?? ''

  const credential = await createUserWithEmailAndPassword(
    auth,
    normalizedEmail,
    password,
  )

  const user = credential.user
  const userPayload = {
    uid: user.uid,
    full_name: normalizedName,
    email: normalizedEmail,
    role,
    created_at: serverTimestamp(),
  }

  if (role === 'super_admin') {
    userPayload.invite_code = normalizedInviteCode
  }

  try {
    await setDoc(doc(db, 'users', user.uid), userPayload)
  } catch (error) {
    try {
      await deleteUser(user)
    } catch {
      await signOut(auth).catch(() => {})
    }
    throw error
  }

  // Sesuai aturan produk: tidak auto-login setelah Daftar berhasil.
  await signOut(auth)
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

  let profile = null
  try {
    const snapshot = await getDoc(doc(db, 'users', user.uid))
    if (snapshot.exists()) {
      profile = snapshot.data()
    }
  } catch {
    profile = null
  }

  return { user, profile, idToken }
}

export async function getUserProfile(uid) {
  ensureFirebaseReady()
  const snapshot = await getDoc(doc(db, 'users', uid))
  return snapshot.exists() ? snapshot.data() : null
}

export async function logoutAccount() {
  if (!auth) return
  await signOut(auth)
}
