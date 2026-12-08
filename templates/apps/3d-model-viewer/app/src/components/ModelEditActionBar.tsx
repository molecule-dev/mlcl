import { useState } from 'react'
import { useNavigate, useParams } from 'react-router'

import { useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'
// ConfirmButton: shared two-step destructive-action button — first click arms
// ("Confirm?"), second commits, 4s auto-disarm, Escape disarms, aria-live
// (replaces the unguarded instant delete).
import { ConfirmButton } from '@molecule/app-ui-react'

interface ModelEditActionBarProps {
  onSave?: () => void | Promise<void>
  onCancel?: () => void | Promise<void>
  onDelete?: () => void | Promise<void>
  saving?: boolean
  savedAt?: number | null
  error?: string | null
}

function ModelEditActionBar(props: ModelEditActionBarProps = {}) {
  const { t } = useTranslation()
  const http = useHttpClient()
  const navigate = useNavigate()
  const { id } = useParams<{ id: string }>()
  const cm = getClassMap()
  const [internalLoading, setLoading] = useState(false)
  const loading = props.saving ?? internalLoading

  const handleDelete = async () => {
    if (props.onDelete) {
      await props.onDelete()
      return
    }
    setLoading(true)
    try {
      await http.delete(`/api/models/${id}`)
      navigate('/models')
    } finally {
      setLoading(false)
    }
  }

  const handleSave = async () => {
    if (props.onSave) {
      await props.onSave()
      return
    }
    setLoading(true)
    try {
      await http.put(`/api/models/${id}`, {})
    } finally {
      setLoading(false)
    }
  }

  const handleCancel = () => {
    if (props.onCancel) {
      void props.onCancel()
      return
    }
    navigate(-1)
  }

  return (
    <div
      data-mol-id="model-edit-action-bar"
      className={cm.cn(
        cm.flex({ justify: 'between', align: 'center' }),
        cm.sp('py', 4),
        cm.sp('px', 8),
        cm.position('fixed'),
        cm.offset('bottom', 0),
        cm.offset('left', { px: 260 }),
        cm.offset('right', 0),
        cm.bgColor('surface', 90),
        cm.backdropBlur('md'),
        cm.borderWidth(undefined, 'top'),
        cm.borderColor('outline-variant', undefined, 20),
        cm.zIndex(30),
        cm.shadow({ x: 0, y: -4, blur: 24, color: { rgb: [26, 26, 46], alpha: 0.04 } }),
      )}
    >
      <ConfirmButton
        label={t('modelEditActionBar.deleteModel', {}, { defaultValue: 'Delete Model' })}
        confirmLabel={t('modelEdit.deleteConfirm', {}, { defaultValue: 'Delete this model?' })}
        onConfirm={handleDelete}
        testId="model-edit-delete"
        data-mol-id="model-edit-delete"
        disabled={loading}
        size="sm"
        color="error"
        variant="ghost"
      />
      <div className={cm.flex({ align: 'center', gap: 4 })}>
        {props.savedAt ? (
          <span
            data-mol-id="model-edit-saved"
            className={cm.cn(cm.textSize('xs'), cm.textColor('primary'))}
          >
            {t('common.savedPeriod', {}, { defaultValue: 'Saved.' })}
          </span>
        ) : null}
        {props.error ? (
          <span
            data-mol-id="model-edit-error-inline"
            role="alert"
            className={cm.cn(cm.textSize('xs'), cm.textColor('error'))}
          >
            {props.error}
          </span>
        ) : null}
        <button
          data-mol-id="model-edit-cancel"
          className={cm.cn(
            cm.sp('px', 6),
            cm.sp('py', 2),
            cm.textSize('sm'),
            cm.fontWeight('semibold'),
            cm.cornerRadius('xl'),
            cm.textColor('on-surface-variant'),
            cm.when({ on: 'hover' }).bgColor('surface-container'),
            cm.transition('colors'),
          )}
          onClick={handleCancel}
        >
          {t('common.cancel', {}, { defaultValue: 'Cancel' })}
        </button>
        <button
          data-mol-id="model-edit-save"
          className={cm.cn(
            cm.flex({ align: 'center', gap: 2 }),
            cm.sp('px', 6),
            cm.sp('py', 2),
            cm.textSize('sm'),
            cm.fontWeight('semibold'),
            cm.cornerRadius('xl'),
            'gradient-cta',
            cm.textColor('on-primary'),
            cm.when({ on: 'hover' }).shadow('lg'),
            cm.when({ on: 'hover' }).shadowColor('primary', 20),
            cm.when({ on: 'hover' }).translateY({ px: -1 }),
            cm.when({ on: 'active' }).translateY(0),
            cm.transition('all'),
          )}
          onClick={handleSave}
          disabled={loading}
        >
          <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 18 }))} data-icon="save">
            save
          </span>
          {loading
            ? t('common.savingEllipsis', {}, { defaultValue: 'Saving…' })
            : t('common.saveChanges', {}, { defaultValue: 'Save Changes' })}
        </button>
      </div>
    </div>
  )
}

export default ModelEditActionBar
export { ModelEditActionBar }
