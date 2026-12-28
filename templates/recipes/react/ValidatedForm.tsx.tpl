// @requires @molecule/app-ui-react 4.19.0
// @requires @molecule/app-ui 1.25.0
import { type ReactNode, useState } from 'react'

import { getClassMap } from '@molecule/app-ui'
import { Alert, Button, Form, FormField, Input } from '@molecule/app-ui-react'

/** Props for {@link ValidatedForm}. */
export interface ValidatedFormProps {
  /** Initial value when editing an existing record (remount via `key={record.id}`). */
  initialTitle?: string
  /** Accessible label for the title field. */
  fieldLabel: string
  /** Validation message shown when the trimmed title is empty. */
  requiredMessage: string
  /** Submit button label. */
  submitLabel: string
  /** Persist the trimmed value. */
  onSave: (title: string) => Promise<void> | void
}

/**
 * JS-validated `<Form noValidate onFormSubmit={...}>` recipe.
 *
 * Uses `noValidate` so browser native popups never conflict with JS field
 * validation, trims input before submitting, keeps the submit button enabled,
 * and surfaces server errors inside `<Alert status="error">`.
 */
export function ValidatedForm({
  initialTitle = '',
  fieldLabel,
  requiredMessage,
  submitLabel,
  onSave,
}: ValidatedFormProps): ReactNode {
  const cm = getClassMap()
  const [title, setTitle] = useState(initialTitle)
  const [fieldError, setFieldError] = useState<string | null>(null)
  const [submitError, setSubmitError] = useState<string | null>(null)

  const handleSubmit = async (): Promise<void> => {
    const trimmed = title.trim()
    if (!trimmed) {
      setFieldError(requiredMessage)
      return
    }
    setFieldError(null)
    setSubmitError(null)
    try {
      await onSave(trimmed)
    } catch (error) {
      setSubmitError(error instanceof Error ? error.message : String(error))
    }
  }

  return (
    <Form
      noValidate
      onFormSubmit={handleSubmit}
      className={cm.flex({ direction: 'col', gap: 'md' })}
    >
      {submitError ? <Alert status="error">{submitError}</Alert> : null}
      <FormField label={fieldLabel} error={fieldError ?? undefined}>
        <Input
          name="title"
          value={title}
          aria-invalid={Boolean(fieldError)}
          onChange={(event) => {
            setTitle(event.target.value)
            if (fieldError) setFieldError(null)
          }}
        />
      </FormField>
      <div>
        <Button type="submit" variant="solid" color="primary">
          {submitLabel}
        </Button>
      </div>
    </Form>
  )
}
