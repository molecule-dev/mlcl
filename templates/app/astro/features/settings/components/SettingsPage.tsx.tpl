import { type JSX, useId } from 'react'

import type { UserProfile } from '@molecule/app-auth'
import { useI18nError, useProfileForm, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { AstroPageShell } from './Providers.js'

/** The app's profile shape: the shared base fields plus the columns this app serves. */
interface AppUser extends UserProfile {
  username?: string
  bio?: string
}

/** The controlled values this form edits; every one of them is a field an input renders. */
type Fields = {
  name: string
  username: string
  bio: string
  avatar: string
}

const EMPTY: Fields = { name: '', username: '', bio: '', avatar: '' }

export function SettingsPage(): JSX.Element {
  const cm = getClassMap()
  const { t } = useTranslation()
  const id = useId()
  const profile = useProfileForm<AppUser, Fields>({
    defaultValues: EMPTY,
    toValues: (user) => ({
      name: user.name ?? '',
      username: user.username ?? '',
      bio: user.bio ?? '',
      avatar: user.avatar ?? '',
    }),
    toPatch: (changes) => changes,
  })
  // `profile.error` is `unknown`; the auth client rejects a save with an `I18nError` (the
  // server's reason key), which this translates in the current locale.
  const reason = useI18nError(profile.error instanceof Error ? profile.error : null)

  return (
    <section className={cm.cn(cm.sp('py', 8), cm.sp('px', 4))}>
      <h1 className={cm.cn(cm.textSize('2xl'), cm.fontWeight('bold'), cm.sp('mb', 6))}>
        {t('nav.settings', undefined, { defaultValue: 'Settings' })}
      </h1>
      <form {...profile.formProps} className={cm.stack(4)} data-mol-id="settings-form">
        <div className={cm.inputInner}>
          <input
            id={`${id}-name`}
            className={cm.input({ hasLabel: true })}
            autoComplete="name"
            data-mol-id="settings-name"
            {...profile.register('name')}
          />
          <label className={cm.fieldLabelInside()} htmlFor={`${id}-name`}>
            {t('settings.name', undefined, { defaultValue: 'Name' })}
          </label>
        </div>
        <div className={cm.inputInner}>
          <input
            id={`${id}-username`}
            className={cm.input({ hasLabel: true })}
            autoComplete="username"
            data-mol-id="settings-username"
            {...profile.register('username')}
          />
          <label className={cm.fieldLabelInside()} htmlFor={`${id}-username`}>
            {t('auth.username', undefined, { defaultValue: 'Username' })}
          </label>
        </div>
        <div className={cm.inputInner}>
          <textarea
            id={`${id}-bio`}
            className={cm.textarea({ hasLabel: true })}
            rows={4}
            data-mol-id="settings-bio"
            {...profile.register('bio')}
          />
          <label className={cm.fieldLabelInside()} htmlFor={`${id}-bio`}>
            {t('form.bio', undefined, { defaultValue: 'Bio' })}
          </label>
        </div>
        <div className={cm.inputInner}>
          <input
            id={`${id}-avatar`}
            className={cm.input({ hasLabel: true })}
            autoComplete="url"
            data-mol-id="settings-avatar"
            {...profile.register('avatar')}
          />
          <label className={cm.fieldLabelInside()} htmlFor={`${id}-avatar`}>
            {t('ui.avatar.alt', undefined, { defaultValue: 'Avatar' })}
          </label>
        </div>
        <div className={cm.sp('mt', 2)}>
          <button
            type="submit"
            className={cm.button({ variant: 'solid' })}
            disabled={!profile.ready || profile.isSubmitting}
            data-mol-id="settings-save"
          >
            {profile.isSubmitting
              ? t('common.saving', undefined, { defaultValue: 'Saving...' })
              : t('common.saveChanges', undefined, { defaultValue: 'Save changes' })}
          </button>
          <button
            type="button"
            className={cm.cn(cm.button({ variant: 'outline' }), cm.sp('ml', 2))}
            onClick={profile.reset}
            data-mol-id="settings-cancel"
          >
            {t('common.cancel', undefined, { defaultValue: 'Cancel' })}
          </button>
        </div>
        {profile.error ? (
          <p role="alert" className={cm.formError} data-mol-id="settings-error">
            {t('common.couldNotSaveChanges', undefined, {
              defaultValue: 'Could not save changes.',
            })}
            {reason ? ` ${reason}` : null}
          </p>
        ) : null}
      </form>
    </section>
  )
}

export function SettingsIsland({ initialPath }: { initialPath?: string }) {
  return (
    <AstroPageShell initialPath={initialPath}>
      <SettingsPage />
    </AstroPageShell>
  )
}
