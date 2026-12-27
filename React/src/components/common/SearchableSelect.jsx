import { useEffect, useMemo, useRef, useState } from 'react'

/**
 * Reusable searchable combobox/select for UUID-backed reference fields.
 * Displays human-readable labels to users while submitting valid UUIDs internally.
 */
export default function SearchableSelect({
  id,
  label,
  value = '',
  onChange,
  options = [],
  placeholder = 'Pilih data...',
  searchPlaceholder = 'Cari kode, nama, atau status...',
  loading = false,
  required = false,
  error = '',
  emptyText = 'Belum ada data tersedia.',
  emptyActionLabel = '',
  onEmptyAction,
  showCopyUuid = false,
  disabled = false,
  ariaLabel,
}) {
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const [copied, setCopied] = useState(false)
  const rootRef = useRef(null)
  const searchInputRef = useRef(null)

  const selected = useMemo(
    () => options.find((opt) => opt.value === value) || null,
    [options, value],
  )

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    if (!q) return options
    return options.filter((opt) => {
      const hay = `${opt.label || ''} ${opt.sublabel || ''} ${opt.keywords || ''} ${opt.badge || ''}`.toLowerCase()
      return hay.includes(q)
    })
  }, [options, query])

  useEffect(() => {
    if (!open) return undefined
    window.dispatchEvent(new Event('aruna:layer-open'))
    function handleOutside(e) {
      if (rootRef.current && !rootRef.current.contains(e.target)) {
        setOpen(false)
      }
    }
    function handleEsc(e) {
      if (e.key === 'Escape') setOpen(false)
    }
    document.addEventListener('mousedown', handleOutside)
    document.addEventListener('keydown', handleEsc)
    return () => {
      document.removeEventListener('mousedown', handleOutside)
      document.removeEventListener('keydown', handleEsc)
    }
  }, [open])

  useEffect(() => {
    if (open) {
      const tid = window.setTimeout(() => {
        searchInputRef.current?.focus()
      }, 0)
      return () => window.clearTimeout(tid)
    }
    return undefined
  }, [open])

  function handleSelect(opt) {
    if (opt.disabled) return
    onChange?.(opt.value, opt)
    setOpen(false)
    setQuery('')
  }

  function handleClear(e) {
    e.stopPropagation()
    onChange?.('', null)
  }

  async function handleCopyUuid(e) {
    e.stopPropagation()
    if (!value) return
    try {
      await navigator.clipboard.writeText(value)
      setCopied(true)
      window.setTimeout(() => setCopied(false), 1500)
    } catch {
      // Ignore clipboard errors in restricted browsers
    }
  }

  const triggerText = loading
    ? 'Memuat data...'
    : selected
      ? selected.label
      : options.length === 0
        ? emptyText
        : placeholder

  return (
    <div className="ss-root" ref={rootRef}>
      {label && (
        <label className="field-label" htmlFor={id}>
          {label}
          {required && <span className="ss-req"> *</span>}
        </label>
      )}

      <div className="ss-control-row">
        <button
          id={id}
          type="button"
          className={`dash-input ss-trigger ${error ? 'ss-trigger-error' : ''} ${!selected ? 'ss-placeholder' : ''}`}
          onClick={() => !disabled && setOpen((prev) => !prev)}
          disabled={disabled}
          aria-haspopup="listbox"
          aria-expanded={open}
          aria-label={ariaLabel || label || placeholder}
        >
          <span className="ss-trigger-text">{triggerText}</span>
          <span className="ss-trigger-actions">
            {selected?.badge && (
              <span className="ss-badge">{selected.badge}</span>
            )}
            {selected && !required && !disabled && (
              <span
                role="button"
                tabIndex={-1}
                className="ss-clear"
                title="Hapus pilihan"
                onClick={handleClear}
              >
                ×
              </span>
            )}
            <span className="ss-caret" aria-hidden="true">▾</span>
          </span>
        </button>

        {showCopyUuid && value && (
          <button
            type="button"
            className="btn btn-outline btn-sm ss-copy-btn"
            onClick={handleCopyUuid}
            title={`Salin UUID: ${value}`}
          >
            {copied ? 'Disalin' : 'UUID'}
          </button>
        )}
      </div>

      {open && (
        <div className="ss-dropdown" role="listbox" aria-label={ariaLabel || label || placeholder}>
          <div className="ss-search-wrap">
            <input
              ref={searchInputRef}
              type="text"
              className="dash-input ss-search"
              placeholder={searchPlaceholder}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </div>

          {loading ? (
            <div className="ss-empty">Memuat daftar...</div>
          ) : filtered.length === 0 ? (
            <div className="ss-empty">
              <div>{options.length === 0 ? emptyText : 'Tidak ada hasil yang cocok.'}</div>
              {emptyActionLabel && onEmptyAction && (
                <button
                  type="button"
                  className="btn btn-outline btn-sm"
                  style={{ marginTop: 8 }}
                  onClick={() => {
                    setOpen(false)
                    onEmptyAction()
                  }}
                >
                  {emptyActionLabel}
                </button>
              )}
            </div>
          ) : (
            <div className="ss-list">
              {filtered.map((opt) => {
                const isSelected = opt.value === value
                return (
                  <button
                    key={opt.value}
                    type="button"
                    role="option"
                    aria-selected={isSelected}
                    disabled={opt.disabled}
                    className={`ss-option ${isSelected ? 'active' : ''}`}
                    onClick={() => handleSelect(opt)}
                  >
                    <div className="ss-option-main">
                      <span className="ss-option-label">{opt.label}</span>
                      {opt.badge && <span className="ss-badge">{opt.badge}</span>}
                    </div>
                    {opt.sublabel && (
                      <div className="ss-option-sub">{opt.sublabel}</div>
                    )}
                  </button>
                )
              })}
            </div>
          )}

          {options.length > 0 && emptyActionLabel && onEmptyAction && (
            <div className="ss-footer">
              <button
                type="button"
                className="ss-footer-btn"
                onClick={() => {
                  setOpen(false)
                  onEmptyAction()
                }}
              >
                {emptyActionLabel}
              </button>
            </div>
          )}
        </div>
      )}

      {!open && options.length === 0 && !loading && emptyActionLabel && onEmptyAction && (
        <div className="ss-inline-empty">
          <span>{emptyText}</span>{' '}
          <button type="button" className="ss-link-btn" onClick={onEmptyAction}>
            {emptyActionLabel}
          </button>
        </div>
      )}

      {error && (
        <div className="ss-error" role="alert">
          {error}
        </div>
      )}
    </div>
  )
}
