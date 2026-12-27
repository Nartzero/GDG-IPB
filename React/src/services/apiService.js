const DEFAULT_API_BASE_URL = 'http://localhost:8080'

export const API_BASE_URL = (
  import.meta.env.VITE_API_BASE_URL || DEFAULT_API_BASE_URL
).replace(/\/+$/, '')

export function normalizeAccessCode(value) {
  return String(value ?? '')
    .replace(/[\u200B-\u200D\uFEFF]/g, '')
    .replace(/\s+/g, '')
}

export function normalizeCompanyName(value) {
  return String(value ?? '')
    .replace(/[\u200B-\u200D\uFEFF]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
}

function buildQuery(params = {}) {
  const search = new URLSearchParams()
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== null && String(value).trim() !== '') {
      search.set(key, String(value).trim())
    }
  })
  const qs = search.toString()
  return qs ? `?${qs}` : ''
}

async function requestJson(
  path,
  { method = 'GET', idToken = '', memberVersion = null, body } = {},
) {
  const headers = {}
  if (body !== undefined) {
    headers['Content-Type'] = 'application/json'
  }
  if (idToken) {
    headers.Authorization = `Bearer ${idToken}`
  }
  if (memberVersion !== null && memberVersion !== undefined && Number(memberVersion) > 0) {
    headers['X-Member-Version'] = String(memberVersion)
  }

  let response
  try {
    response = await fetch(`${API_BASE_URL}${path}`, {
      method,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined,
    })
  } catch {
    return {
      ok: false,
      status: 0,
      networkError: true,
      data: null,
      error: `Tidak dapat terhubung ke backend (${API_BASE_URL}). Pastikan server Golang berjalan.`,
    }
  }

  let payload = null
  try {
    payload = await response.json()
  } catch {
    payload = null
  }

  if (!response.ok || payload?.success === false) {
    return {
      ok: false,
      status: response.status,
      code: payload?.code || '',
      networkError: false,
      data: payload?.data ?? null,
      error: payload?.error || `Permintaan gagal (HTTP ${response.status}).`,
    }
  }

  return {
    ok: true,
    status: response.status,
    code: payload?.code || '',
    networkError: false,
    data: payload?.data ?? null,
    error: '',
  }
}

/* =========================
 * Health & Status Publik
 * ========================= */

export function checkBackendHealth() {
  return requestJson('/health')
}

export function checkDbHealth() {
  return requestJson('/health/db')
}

export function getAIStatus() {
  return requestJson('/api/v1/ai/status')
}

/* =========================
 * Auth, Anggota & Rotasi Kode
 * ========================= */

export function checkAvailability({ email = '', companyName = '', fullName = '' }) {
  const body = {}
  const cleanCompanyName = normalizeCompanyName(companyName)
  if (email.trim()) body.email = email.trim()
  if (cleanCompanyName) body.company_name = cleanCompanyName
  if (fullName.trim()) body.full_name = fullName.trim()
  return requestJson('/api/v1/auth/check-availability', { method: 'POST', body })
}

export function bootstrapCompany({
  idToken,
  companyName,
  adminUserCode = '',
  fullName = '',
}) {
  const body = { company_name: normalizeCompanyName(companyName) }
  if (adminUserCode.trim()) body.admin_user_code = normalizeAccessCode(adminUserCode)
  if (fullName.trim()) body.full_name = fullName.trim()
  return requestJson('/api/v1/auth/bootstrap', { method: 'POST', idToken, body })
}

export function joinCompanyByCode({
  idToken,
  accessCode,
  userCode = '',
  fullName = '',
}) {
  const body = { access_code: normalizeAccessCode(accessCode) }
  if (userCode.trim()) body.user_code = normalizeAccessCode(userCode)
  if (fullName.trim()) body.full_name = fullName.trim()
  return requestJson('/api/v1/members/join', { method: 'POST', idToken, body })
}

export function verifyOperatorAccess({ idToken, companyName, accessCode }) {
  return requestJson('/api/v1/auth/operator/verify', {
    method: 'POST',
    idToken,
    body: {
      company_name: normalizeCompanyName(companyName),
      access_code: normalizeAccessCode(accessCode),
    },
  })
}

export function verifyForgotPasswordCompany({ companyName, accessCode }) {
  return requestJson('/api/v1/auth/forgot-password/verify', {
    method: 'POST',
    body: {
      company_name: normalizeCompanyName(companyName),
      access_code: normalizeAccessCode(accessCode),
    },
  })
}

export function resetForgotPassword({
  resetToken,
  companyName,
  accessCode,
  email,
  newPassword,
}) {
  return requestJson('/api/v1/auth/forgot-password/reset', {
    method: 'POST',
    body: {
      reset_token: resetToken.trim(),
      company_name: normalizeCompanyName(companyName),
      access_code: normalizeAccessCode(accessCode),
      email: email.trim().toLowerCase(),
      new_password: newPassword,
    },
  })
}

export function listMembers({ idToken, status = '' }) {
  return requestJson(`/api/v1/members${buildQuery({ status })}`, { idToken })
}

export function approveMemberByEmail({
  idToken,
  email,
  userCode = '',
  role,
  scopes,
  broadcastOptedIn,
}) {
  return requestJson('/api/v1/members/approve-by-email', {
    method: 'POST',
    idToken,
    body: {
      email: email.trim().toLowerCase(),
      ...(userCode.trim() ? { user_code: userCode.trim() } : {}),
      role,
      scopes,
      broadcast_opted_in: Boolean(broadcastOptedIn),
    },
  })
}

export function revokeMemberByEmail({ idToken, email }) {
  return requestJson(
    `/api/v1/members/by-email${buildQuery({ email: email.trim().toLowerCase() })}`,
    {
      method: 'DELETE',
      idToken,
    },
  )
}

export function updateMyProfile({ idToken, displayName, photoUrl }) {
  const body = {}
  if (displayName !== undefined) body.display_name = displayName
  if (photoUrl !== undefined) body.photo_url = photoUrl || ''
  return requestJson('/api/v1/profile', {
    method: 'PATCH',
    idToken,
    body,
  })
}

export function getAISettings(idToken) {
  return requestJson('/api/v1/ai/settings', { idToken })
}

export function updateAISettings({
  idToken,
  geminiApiKey,
  useCustomRules,
  questionnaire,
  customDescription,
}) {
  const body = {}
  if (geminiApiKey !== undefined) body.gemini_api_key = geminiApiKey
  if (useCustomRules !== undefined) body.use_custom_rules = Boolean(useCustomRules)
  if (questionnaire !== undefined) body.questionnaire = questionnaire
  if (customDescription !== undefined) body.custom_description = customDescription
  return requestJson('/api/v1/ai/settings', {
    method: 'PUT',
    idToken,
    body,
  })
}

export function resetAICustomRules(idToken) {
  return requestJson('/api/v1/ai/settings/rules', {
    method: 'DELETE',
    idToken,
  })
}

export function getMyNameRequest(idToken) {
  return requestJson('/api/v1/profile/name-request', { idToken })
}

export function requestNameChange({ idToken, requestedName }) {
  return requestJson('/api/v1/profile/name-request', {
    method: 'POST',
    idToken,
    body: { requested_name: requestedName },
  })
}

export function listNameChangeRequests({ idToken, status = 'pending' }) {
  return requestJson(`/api/v1/members/name-requests${buildQuery({ status })}`, { idToken })
}

export function reviewNameChangeRequest({ idToken, id, action, note = '' }) {
  return requestJson(`/api/v1/members/name-requests/${encodeURIComponent(id)}/review`, {
    method: 'POST',
    idToken,
    body: { action, note },
  })
}

export function listTasks(idToken) {
  return requestJson('/api/v1/tasks', { idToken })
}

export function createTask({ idToken, payload }) {
  return requestJson('/api/v1/tasks', {
    method: 'POST',
    idToken,
    body: payload,
  })
}

export function warnTask({ idToken, id, message = '' }) {
  return requestJson(`/api/v1/tasks/${encodeURIComponent(id)}/warn`, {
    method: 'POST',
    idToken,
    body: { message },
  })
}

export function submitTask({ idToken, id, note = '' }) {
  return requestJson(`/api/v1/tasks/${encodeURIComponent(id)}/submit`, {
    method: 'POST',
    idToken,
    body: { note },
  })
}

export function reviewTask({ idToken, id, status, note = '' }) {
  return requestJson(`/api/v1/tasks/${encodeURIComponent(id)}/review`, {
    method: 'POST',
    idToken,
    body: { status, note },
  })
}

export function listNotifications(idToken) {
  return requestJson('/api/v1/notifications', { idToken })
}

export function markNotificationRead({ idToken, id }) {
  return requestJson(`/api/v1/notifications/${encodeURIComponent(id)}/read`, {
    method: 'PATCH',
    idToken,
  })
}

export function markAllNotificationsRead(idToken) {
  return requestJson('/api/v1/notifications/read-all', {
    method: 'POST',
    idToken,
  })
}

export function approveMember({
  idToken,
  uid,
  email,
  userCode,
  role,
  scopes,
  broadcastOptedIn,
}) {
  return requestJson(`/api/v1/members/${encodeURIComponent(uid.trim())}/approve`, {
    method: 'POST',
    idToken,
    body: {
      email: email.trim(),
      user_code: userCode.trim(),
      role,
      scopes,
      broadcast_opted_in: Boolean(broadcastOptedIn),
    },
  })
}

export function revokeMember({ idToken, uid }) {
  return requestJson(`/api/v1/members/${encodeURIComponent(uid.trim())}`, {
    method: 'DELETE',
    idToken,
  })
}

export function rotateCodeManual({ idToken, companyName, recipients }) {
  return requestJson('/api/v1/codes/rotate-manual', {
    method: 'POST',
    idToken,
    body: {
      company_name: normalizeCompanyName(companyName),
      recipients,
    },
  })
}

/* =========================
 * Jurnal & Dual-Approval
 * ========================= */

export function listJournals(idToken) {
  return requestJson('/api/v1/journals', { idToken })
}

export function createJournalDraft({ idToken, payload }) {
  return requestJson('/api/v1/journals', {
    method: 'POST',
    idToken,
    body: payload,
  })
}

export function submitJournal({ idToken, journalId }) {
  return requestJson(`/api/v1/journals/${encodeURIComponent(journalId)}/submit`, {
    method: 'POST',
    idToken,
  })
}

export function approveJournal({ idToken, journalId, decision, reason = '' }) {
  return requestJson(`/api/v1/journals/${encodeURIComponent(journalId)}/approve`, {
    method: 'POST',
    idToken,
    body: {
      decision,
      ...(reason.trim() ? { reason: reason.trim() } : {}),
    },
  })
}

export function reverseJournal({ idToken, journalId, reversalNumber }) {
  return requestJson(`/api/v1/journals/${encodeURIComponent(journalId)}/reverse`, {
    method: 'POST',
    idToken,
    body: { reversal_number: reversalNumber.trim() },
  })
}

/* =========================
 * Cashflow Kuartalan
 * ========================= */

export function getQuarterlyCashflow({ idToken, periodId }) {
  return requestJson(`/api/v1/cashflow/quarterly${buildQuery({ period_id: periodId })}`, {
    idToken,
  })
}

/* =========================
 * Audit AI & Chat Read-Only
 * ========================= */

export function runAudit({ idToken, periodId }) {
  return requestJson('/api/v1/audits/run', {
    method: 'POST',
    idToken,
    body: { period_id: periodId.trim() },
  })
}

export function listAuditRuns({ idToken, periodId = '' }) {
  return requestJson(`/api/v1/audits/runs${buildQuery({ period_id: periodId })}`, {
    idToken,
  })
}

export function getAuditRunDetail({ idToken, runId }) {
  return requestJson(`/api/v1/audits/runs/${encodeURIComponent(runId)}`, {
    idToken,
  })
}

export function listAuditFindings({
  idToken,
  runId = '',
  severity = '',
  category = '',
  status = '',
}) {
  return requestJson(
    `/api/v1/audits/findings${buildQuery({
      run_id: runId,
      severity,
      category,
      status,
    })}`,
    { idToken },
  )
}

export function updateAuditFinding({ idToken, findingId, status, reviewerNote = '' }) {
  return requestJson(
    `/api/v1/audits/findings/${encodeURIComponent(findingId)}`,
    {
      method: 'PATCH',
      idToken,
      body: {
        status,
        reviewer_note: reviewerNote.trim(),
      },
    },
  )
}

export function askAIChat({ idToken, runId = '', periodId = '', question }) {
  const body = { question: question.trim() }
  if (runId.trim()) body.run_id = runId.trim()
  if (periodId.trim()) body.period_id = periodId.trim()
  return requestJson('/api/v1/ai/chat', { method: 'POST', idToken, body })
}

/* =========================
 * Sub-Ledger (Master, AR/AP, Treasury, Aset)
 * ========================= */

export function listPeriods({ idToken, status = '' }) {
  return requestJson(`/api/v1/periods${buildQuery({ status })}`, {
    idToken,
  })
}

export function createPeriod({ idToken, payload }) {
  return requestJson('/api/v1/periods', {
    method: 'POST',
    idToken,
    body: payload,
  })
}

export function listAccounts({ idToken, accountType = '', isActive = true }) {
  return requestJson(
    `/api/v1/accounts${buildQuery({
      account_type: accountType,
      is_active: isActive ? 'true' : '',
    })}`,
    { idToken },
  )
}

export function createAccount({ idToken, payload }) {
  return requestJson('/api/v1/accounts', {
    method: 'POST',
    idToken,
    body: payload,
  })
}

export function listParties({ idToken, partyType = '' }) {
  return requestJson(`/api/v1/parties${buildQuery({ party_type: partyType })}`, {
    idToken,
  })
}

export function createParty({ idToken, payload }) {
  return requestJson('/api/v1/parties', { method: 'POST', idToken, body: payload })
}

export function listDocuments({ idToken, docType = '', status = '' }) {
  return requestJson(
    `/api/v1/documents${buildQuery({ doc_type: docType, status })}`,
    { idToken },
  )
}

export function createDocument({ idToken, payload }) {
  return requestJson('/api/v1/documents', {
    method: 'POST',
    idToken,
    body: payload,
  })
}

export function updateDocumentStatus({ idToken, documentId, status }) {
  return requestJson(
    `/api/v1/documents/${encodeURIComponent(documentId)}/status`,
    {
      method: 'PATCH',
      idToken,
      body: { status },
    },
  )
}

export function listPayments(idToken) {
  return requestJson('/api/v1/payments', { idToken })
}

export function createPayment({ idToken, payload }) {
  return requestJson('/api/v1/payments', {
    method: 'POST',
    idToken,
    body: payload,
  })
}

export function listFixedAssets(idToken) {
  return requestJson('/api/v1/fixed-assets', { idToken })
}

export function createFixedAsset({ idToken, payload }) {
  return requestJson('/api/v1/fixed-assets', {
    method: 'POST',
    idToken,
    body: payload,
  })
}

/* =========================
 * Enterprise Expansion v2.0
 * ========================= */

export function switchOperatingMode({ idToken, companyId, operatingMode, reason = '' }) {
  return requestJson(`/api/v1/companies/${encodeURIComponent(companyId)}/mode`, {
    method: 'PATCH',
    idToken,
    body: {
      operating_mode: operatingMode,
      reason: reason.trim(),
    },
  })
}

export function submitRBACRequest({ idToken, payload }) {
  return requestJson('/api/v1/rbac/requests', {
    method: 'POST',
    idToken,
    body: payload,
  })
}

export function listRBACRequests({ idToken, division = '' }) {
  return requestJson(`/api/v1/rbac/requests${buildQuery({ division })}`, {
    idToken,
  })
}

export function approveRBACRequest({ idToken, id, note = '' }) {
  return requestJson(`/api/v1/rbac/requests/${encodeURIComponent(id)}/approve`, {
    method: 'POST',
    idToken,
    body: { note: note.trim() },
  })
}

export function rejectRBACRequest({ idToken, id, note = '' }) {
  return requestJson(`/api/v1/rbac/requests/${encodeURIComponent(id)}/reject`, {
    method: 'POST',
    idToken,
    body: { note: note.trim() },
  })
}

export function listPeriodChecklists({ idToken, periodId }) {
  return requestJson(`/api/v1/periods/${encodeURIComponent(periodId)}/checklists`, {
    idToken,
  })
}

export function updatePeriodChecklist({ idToken, periodId, payload }) {
  return requestJson(`/api/v1/periods/${encodeURIComponent(periodId)}/checklists`, {
    method: 'PATCH',
    idToken,
    body: payload,
  })
}

export function rollForwardPeriod({ idToken, periodId, targetPeriodId }) {
  return requestJson(`/api/v1/periods/${encodeURIComponent(periodId)}/roll-forward`, {
    method: 'POST',
    idToken,
    body: { target_period_id: targetPeriodId },
  })
}

export function runAITrace({ idToken, periodId, items = [], summary = '' }) {
  return requestJson('/api/v1/ai-traces/run', {
    method: 'POST',
    idToken,
    body: {
      period_id: periodId.trim(),
      items,
      summary: summary.trim(),
    },
  })
}

export function getAITraceRules(idToken) {
  return requestJson('/api/v1/ai-traces/rules', { idToken })
}

export function updateAITraceRules({ idToken, division, rulesJson }) {
  return requestJson('/api/v1/ai-traces/rules', {
    method: 'PUT',
    idToken,
    body: {
      division,
      rules_json: rulesJson,
    },
  })
}

export function listAIFindings({ idToken, traceId }) {
  return requestJson(`/api/v1/ai-traces/${encodeURIComponent(traceId)}/findings`, {
    idToken,
  })
}

export function reviewAIFinding({ idToken, findingId, decision, note = '' }) {
  return requestJson(
    `/api/v1/ai-traces/findings/${encodeURIComponent(findingId)}/review`,
    {
      method: 'POST',
      idToken,
      body: { decision, note: note.trim() },
    },
  )
}

export function getExecutiveDashboard({ idToken, periodId }) {
  return requestJson(
    `/api/v1/executive/dashboard${buildQuery({ period_id: periodId })}`,
    { idToken },
  )
}
