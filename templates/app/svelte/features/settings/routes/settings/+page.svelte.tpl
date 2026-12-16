<script lang="ts">
  // Your settings: one native profile form over the app's bonded auth client.
  //
  // `useProfileForm` owns the whole load → edit → submit → publish lifecycle,
  // so this page never seeds its controls from a `$effect([$user])`: that
  // effect is what erases a typed bio or avatar when a background refresh
  // lands, and the submit that follows sends blanks. The hook fills pristine
  // fields when the signed-in user arrives, keeps dirty controls, sends only
  // the fields that changed, and publishes the saved user to every
  // `useAuth()`.
  //
  // The API's user resource answers a save with the CHANGED fields only
  // (`{ props: { bio } }`), which the scaffold's JWT auth client merges onto
  // the current signed-in profile before storing, publishing and returning
  // it. The hook receives that merged profile too, so no page-level merge is
  // needed. App-specific post-save work belongs in the hook's `onSaved`
  // option (a SvelteKit page component itself takes no props, so a host that
  // needs one passes it where the hook is called — here). A custom provider
  // must return its saved profile; the hook does not merge raw deltas.
  //
  // Adapt it to this app's profile:
  // - widen `AppUser` and `Fields` with the app's own columns, and map them
  //   in `toValues`;
  // - map ONLY changed fields in `toPatch` (an omitted field stays omitted —
  //   never turn it into `null` unless the API requires that), and normalize
  //   nullable text to `''` in `toValues`;
  // - the write route and method come from `authConfig.profileEndpoint` /
  //   `profileUpdateMethod` in `src/lib/config.ts` — change the API wiring
  //   THERE, not here.
  //
  // A password change is not part of this page: the user resource serves it
  // from its own route, so put it in a security section with
  // `useChangePassword`. Every string goes through `t()` with an inline
  // English fallback; every element a test drives carries `data-mol-id`.
  // Control ids come from `$props.id()`: the header drawer's account section
  // is mounted over this page and has its own name field.
  import { derived } from 'svelte/store'

  import type { UserProfile } from '@molecule/app-auth'
  import { useI18nError, useProfileForm, useTranslation } from '@molecule/app-svelte'
  import { getClassMap } from '@molecule/app-ui'

  /** The app's profile shape: the shared base fields plus the columns this app serves. */
  interface AppUser extends UserProfile {
    username?: string
    bio?: string
  }

  /**
   * The controlled values this form edits; every one of them is a field an
   * input renders. A type alias or an interface can name these controlled values.
   */
  interface Fields {
    name: string
    username: string
    bio: string
    avatar: string
  }

  const EMPTY: Fields = { name: '', username: '', bio: '', avatar: '' }

  const cm = getClassMap()
  const { t } = useTranslation()
  // Control ids come from the component instance id: the header drawer's
  // account section is mounted over this page and has its own name field.
  const id = $props.id()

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

  // The event bindings are created ONCE, during initialisation. The rendered
  // VALUES come from the reactive form-state store below: a registration's
  // `value` is a snapshot of the form controller, which is not a Svelte store,
  // so a `$derived` over it would never see a hydrate or a reset. The hook's
  // value fields are stores themselves — destructured once, read with `$`.
  const nameField = profile.register('name')
  const usernameField = profile.register('username')
  const bioField = profile.register('bio')
  const avatarField = profile.register('avatar')
  const { formState: profileState, ready: profileReady, error: profileError } = profile
  const values = $derived($profileState.values)

  // `profileError` is `unknown`; the auth client rejects a save with an
  // `I18nError` (the server's reason key), which this translates in the
  // current locale. The hook's argument is reactive, so it follows the error
  // store the way React's re-render re-runs `useI18nError` with the new one.
  const reason = useI18nError(
    derived(profileError, (failure) => (failure instanceof Error ? failure : null)),
  )
</script>

<section class={cm.cn(cm.sp('py', 8), cm.sp('px', 4))}>
  <h1 class={cm.cn(cm.textSize('2xl'), cm.fontWeight('bold'), cm.sp('mb', 6))}>
    {t('nav.settings', undefined, { defaultValue: 'Settings' })}
  </h1>
  <form onsubmit={profile.formProps.onSubmit} class={cm.stack(4)} data-mol-id="settings-form">
    <div class={cm.inputInner}>
      <input
        id={`${id}-name`}
        name="name"
        class={cm.input({ hasLabel: true })}
        autocomplete="name"
        data-mol-id="settings-name"
        value={values.name}
        oninput={nameField.onChange}
        onblur={nameField.onBlur}
      />
      <label class={cm.fieldLabelInside()} for={`${id}-name`}>
        {t('settings.name', undefined, { defaultValue: 'Name' })}
      </label>
    </div>
    <div class={cm.inputInner}>
      <input
        id={`${id}-username`}
        name="username"
        class={cm.input({ hasLabel: true })}
        autocomplete="username"
        data-mol-id="settings-username"
        value={values.username}
        oninput={usernameField.onChange}
        onblur={usernameField.onBlur}
      />
      <label class={cm.fieldLabelInside()} for={`${id}-username`}>
        {t('auth.username', undefined, { defaultValue: 'Username' })}
      </label>
    </div>
    <div class={cm.inputInner}>
      <textarea
        id={`${id}-bio`}
        name="bio"
        class={cm.textarea({ hasLabel: true })}
        rows="4"
        data-mol-id="settings-bio"
        value={values.bio}
        oninput={bioField.onChange}
        onblur={bioField.onBlur}></textarea>
      <label class={cm.fieldLabelInside()} for={`${id}-bio`}>
        {t('form.bio', undefined, { defaultValue: 'Bio' })}
      </label>
    </div>
    <div class={cm.inputInner}>
      <input
        id={`${id}-avatar`}
        name="avatar"
        class={cm.input({ hasLabel: true })}
        autocomplete="url"
        data-mol-id="settings-avatar"
        value={values.avatar}
        oninput={avatarField.onChange}
        onblur={avatarField.onBlur}
      />
      <label class={cm.fieldLabelInside()} for={`${id}-avatar`}>
        {t('ui.avatar.alt', undefined, { defaultValue: 'Avatar' })}
      </label>
    </div>
    <div class={cm.sp('mt', 2)}>
      <button
        type="submit"
        class={cm.button({ variant: 'solid' })}
        disabled={!$profileReady || $profileState.isSubmitting}
        data-mol-id="settings-save"
      >
        {$profileState.isSubmitting
          ? t('common.saving', undefined, { defaultValue: 'Saving...' })
          : t('common.saveChanges', undefined, { defaultValue: 'Save changes' })}
      </button>
      <button
        type="button"
        class={cm.cn(cm.button({ variant: 'outline' }), cm.sp('ml', 2))}
        onclick={profile.reset}
        data-mol-id="settings-cancel"
      >
        {t('common.cancel', undefined, { defaultValue: 'Cancel' })}
      </button>
    </div>
    {#if $profileError}
      <p role="alert" class={cm.formError} data-mol-id="settings-error">
        {t('common.couldNotSaveChanges', undefined, { defaultValue: 'Could not save changes.' })}
        {$reason ? ` ${$reason}` : ''}
      </p>
    {/if}
  </form>
</section>
