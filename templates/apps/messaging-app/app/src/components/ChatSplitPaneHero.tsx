import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { APP_NAME } from '../branding.js'

interface ChatSplitPaneHeroProps {
  totalConversations: number
  unreadCount: number
  encryptedCount: number
  onlineCount: number
}

/**
 * Dark-sidebar split-pane hero for Hush — encrypted-by-default ribbon, three
 * key chat metrics rendered as glass-pill stats over a deep-slate panel with
 * decorative encryption-mesh overlay.
 *
 * Translated from team-chat's WelcomeHero/SideNavBar pattern, recoloured to
 * Hush's slate + indigo brand palette and adapted to surface chat-volume
 * + presence + encryption posture.
 */
export function ChatSplitPaneHero({
  totalConversations,
  unreadCount,
  encryptedCount,
  onlineCount,
}: ChatSplitPaneHeroProps) {
  const cm = getClassMap()
  const { t } = useTranslation()

  return (
    <section
      className={cm.cn(
        cm.position('relative'),
        cm.overflow('hidden'),
        cm.cornerRadius({ rem: 2 }),
        cm.textColor('white'),
        cm.shadow('2xl'),
        cm.shadowColor('on-surface', 10),
      )}
      style={{ backgroundColor: 'var(--color-text)' }}
    >
      {/* Encryption-mesh gradient overlay */}
      <div
        className={cm.cn(cm.position('absolute'), cm.inset(0))}
        style={{
          backgroundImage:
            'radial-gradient(circle at 18% 35%, color-mix(in srgb, var(--color-accent) 45%, transparent) 0%, transparent 35%),' +
            'radial-gradient(circle at 70% 25%, color-mix(in srgb, var(--mol-color-success) 30%, transparent) 0%, transparent 30%),' +
            'radial-gradient(circle at 85% 70%, color-mix(in srgb, var(--mol-color-info) 30%, transparent) 0%, transparent 32%),' +
            'linear-gradient(135deg, var(--color-text) 0%, var(--mol-color-background-secondary) 100%)',
        }}
        aria-hidden="true"
      />

      {/* Floating encryption pills */}
      {[
        { x: 12, y: 28, c: '#22d3ee' },
        { x: 28, y: 70, c: '#6366f1' },
        { x: 50, y: 22, c: '#10b981' },
        { x: 64, y: 60, c: '#a5b4fc' },
        { x: 82, y: 32, c: '#22d3ee' },
        { x: 90, y: 70, c: '#10b981' },
      ].map((d, i) => (
        <span
          key={i}
          className={cm.position('absolute')}
          style={{
            left: `${d.x}%`,
            top: `${d.y}%`,
            width: '8px',
            height: '8px',
            borderRadius: '50%',
            backgroundColor: d.c,
            boxShadow: `0 0 0 6px ${d.c}22, 0 0 0 12px ${d.c}11`,
          }}
          aria-hidden="true"
        />
      ))}

      <div
        className={cm.cn(
          cm.position('absolute'),
          cm.offset('right', -20),
          cm.offset('bottom', -20),
          cm.w(72),
          cm.h(72),
          cm.cornerRadius('full'),
          cm.bgColor('indigo-500', 20),
          cm.blur('3xl'),
        )}
        aria-hidden="true"
      />
      <div
        className={cm.cn(
          cm.position('absolute'),
          cm.offset('right', 12),
          cm.offset('top', 12),
          cm.w(20),
          cm.h(20),
          cm.cornerRadius('full'),
          cm.bgColor('emerald-400', 30),
          cm.blur('2xl'),
        )}
        aria-hidden="true"
      />

      <div
        className={cm.cn(
          cm.position('relative'),
          cm.zIndex(10),
          cm.sp('p', 6),
          cm.when({ from: 'sm' }).sp('p', 8),
          cm.when({ from: 'lg' }).sp('p', 10),
          cm.display('flex'),
          cm.flexDirection('col'),
          cm.justifyContent('between'),
          cm.minH({ px: 230 }),
          cm.when({ from: 'sm' }).minH({ px: 320 }),
        )}
      >
        <div className={cm.flex({ align: 'center', justify: 'between' })}>
          <div className={cm.flex({ align: 'center', gap: 'sm' })}>
            <span
              className={cm.cn(cm.iconGlyphFont, cm.textColor('emerald-300'), cm.textSize('base'))}
              aria-hidden="true"
            >
              lock
            </span>
            <span
              className={cm.cn(
                cm.textSize({ px: 11 }),
                cm.fontWeight('bold'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.textColor('emerald-300'),
              )}
            >
              {t(
                'chatSplitPaneHero.e2eeLabel',
                {},
                { defaultValue: 'End-to-end encrypted · keys rotated daily' },
              )}
            </span>
          </div>
          <span
            className={cm.cn(
              cm.sp('px', 3),
              cm.sp('py', 1),
              cm.cornerRadius('full'),
              cm.textSize({ px: 10 }),
              cm.fontWeight('bold'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.bgColor('surface', 10),
              cm.backdropBlur('md'),
              cm.textColor('white', 80),
            )}
          >
            {t(
              'chatSplitPaneHero.appLabel',
              { appName: APP_NAME },
              { defaultValue: '{{appName}} · private by nature' },
            )}
          </span>
        </div>

        <div className={cm.sp('mt', 6)}>
          <p
            className={cm.cn(
              cm.textSize({ px: 11 }),
              cm.fontWeight('bold'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.textColor('indigo-300', 80),
              cm.sp('mb', 2),
            )}
          >
            {t('chatSplitPaneHero.eyebrow', {}, { defaultValue: 'Inbox · all conversations' })}
          </p>
          <h2
            className={cm.cn(
              cm.textSize('4xl'),
              cm.when({ from: 'md' }).textSize('5xl'),
              cm.fontWeight('extrabold'),
              cm.letterSpacing('tight'),
              cm.lineHeight('tight'),
            )}
          >
            {unreadCount > 0
              ? t(
                  'chatSplitPaneHero.unreadHeadline',
                  { count: unreadCount },
                  { defaultValue: '{{count}} unread, all encrypted' },
                )
              : t(
                  'chatSplitPaneHero.allReadHeadline',
                  {},
                  { defaultValue: 'You’re all caught up' },
                )}
          </h2>
        </div>

        <div
          className={cm.cn(
            cm.grid({ gap: 'md' }),
            cm.gridColumns(2),
            cm.when({ from: 'sm' }).gridColumns(4),
            cm.sp('mt', 8),
          )}
        >
          {[
            {
              label: t('chatSplitPaneHero.threads', {}, { defaultValue: 'Threads' }),
              value: totalConversations.toString(),
              color: cm.textColor('white'),
            },
            {
              label: t('status.unread', {}, { defaultValue: 'Unread' }),
              value: unreadCount.toString(),
              color: unreadCount > 0 ? cm.textColor('accent-light') : cm.textColor('white', 60),
            },
            {
              label: t('settings.online', {}, { defaultValue: 'Online' }),
              value: onlineCount.toString(),
              color: cm.textColor('emerald-300'),
            },
            {
              label: t('chatSplitPaneHero.encrypted', {}, { defaultValue: 'E2EE' }),
              value: encryptedCount.toString(),
              color: cm.textColor('cyan-300'),
            },
          ].map((stat) => (
            <div
              key={stat.label}
              className={cm.cn(
                cm.bgColor('surface', 10),
                cm.backdropBlur('md'),
                cm.cornerRadius('xl'),
                cm.sp('p', 3),
              )}
            >
              <p
                className={cm.cn(
                  cm.textSize({ px: 10 }),
                  cm.fontWeight('bold'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('widest'),
                  cm.textColor('white', 60),
                )}
              >
                {stat.label}
              </p>
              <p
                className={cm.cn(
                  cm.textSize('2xl'),
                  cm.fontWeight('extrabold'),
                  cm.tabularNumbers,
                  cm.sp('mt', 1),
                  stat.color,
                )}
              >
                {stat.value}
              </p>
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}
