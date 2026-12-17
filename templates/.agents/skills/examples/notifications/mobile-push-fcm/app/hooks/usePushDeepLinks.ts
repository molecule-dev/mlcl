import { useEffect } from 'react'

import { useNavigate } from '@molecule/app-react'
import { usePush } from '@molecule/app-react/push'

/**
 * Opens the screen a tapped notification points to. Mount it ONCE near the app
 * root (inside the router), so a tap that launched the app from the background is
 * handled too — a listener that lives on a settings page misses those.
 *
 * The API puts an in-app path in the payload's `data.href` (see
 * api/lib/notify-user.ts). Only same-app paths are followed: `//evil.com` and
 * absolute URLs are ignored, so a push can never become an open redirect.
 */
export function usePushDeepLinks(): void {
  const navigate = useNavigate()
  const { onNotificationAction } = usePush()

  useEffect(
    () =>
      onNotificationAction((event) => {
        const href = event.notification.data?.href
        if (typeof href === 'string' && href.startsWith('/') && !href.startsWith('//')) {
          navigate(href)
        }
      }),
    [onNotificationAction, navigate],
  )
}
