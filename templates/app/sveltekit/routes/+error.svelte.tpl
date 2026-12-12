<script lang="ts">
  import { page } from '$app/state'

  import { useNavigate, useTranslation } from '@molecule/app-svelte'
  import { getClassMap } from '@molecule/app-ui'
  import { Button } from '@molecule/app-ui-svelte'

  const cm = getClassMap()
  const { t } = useTranslation()
  const navigate = useNavigate()

  const status = $derived(page.status || 404)
  const heading = $derived(status === 404 ? t('notFound.title') : t('error.unknown'))
  const message = $derived(
    page.error?.message || (status === 404 ? t('error.notFound') : t('error.serverError')),
  )
</script>

<main class={cm.cn(cm.page, cm.flex({ direction: 'col', align: 'center', justify: 'center' }))}>
  <div class={cm.cn(cm.textCenter, cm.sp('py', 12), cm.sp('px', 4))}>
    <p class={cm.cn(cm.textSize('sm'), cm.textMuted)}>{status}</p>
    <h1 class={cm.cn(cm.textSize('3xl'), cm.fontWeight('bold'), cm.sp('mt', 2))}>{heading}</h1>
    <p class={cm.cn(cm.textMuted, cm.sp('mt', 3), cm.sp('mb', 6))}>{message}</p>
    <Button onClick={() => navigate('/')}>
      {t('common.goBack')}
    </Button>
  </div>
</main>
