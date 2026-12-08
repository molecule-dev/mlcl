import { getClassMap } from '@molecule/app-ui'

import { BrandWordmark } from './BrandWordmark.js'

/**
 * Decorative 3-pane Meridian inbox mockup for the Landing hero. Shows
 * what the auth'd inbox feels like — same brand gradient header chip,
 * thread rail, and selected reading pane in miniature. Pure visual; no
 * interactivity, no data props.
 *
 * Translated from personal-finance's NetWorthCard sample card overlay
 * pattern — same "what the app looks like inside" idea.
 */
export function MeridianHeroPreview() {
  const cm = getClassMap()

  return (
    <div className={cm.position('relative')} aria-hidden="true">
      {/* Gradient blob halo behind the mockup window. */}
      <div
        className={cm.cn(
          cm.position('absolute'),
          cm.offset('top', '1/2'),
          cm.offset('left', '1/2'),
          cm.translateX('-1/2'),
          cm.translateY('-1/2'),
          cm.w('full'),
          cm.h('full'),
          cm.maxW('lg'),
          cm.gradientDirection('tr'),
          cm.gradientFrom('primary', 20),
          cm.gradientTo('secondary', 20),
          cm.blur('3xl'),
          cm.cornerRadius('full'),
        )}
      />
      <div
        className={cm.cn(
          cm.flex({ direction: 'col' }),
          cm.position('relative'),
          cm.zIndex(10),
          cm.h({ px: 500 }),
          cm.cornerRadius('xl'),
          cm.bgColor('surface'),
          cm.borderWidth(),
          cm.borderColor('outline-variant', undefined, 40),
          cm.shadow('2xl'),
          cm.overflow('hidden'),
        )}
      >
        <div
          className={cm.cn(
            cm.flex({ align: 'center', justify: 'between' }),
            cm.sp('px', 4),
            cm.h(12),
            cm.borderWidth(undefined, 'bottom'),
            cm.borderColor('outline-variant', undefined, 40),
            cm.bgColor('surface-container-lowest'),
            cm.position('relative'),
          )}
        >
          <BrandWordmark as="span" size="sm" />
          <div
            className={cm.cn(
              cm.flex({ align: 'center' }),
              cm.sp('px', 3),
              cm.h(6),
              cm.w(40),
              cm.cornerRadius('full'),
              cm.bgColor('surface-container'),
              cm.textSize({ px: 10 }),
              cm.textColor('on-surface-variant'),
            )}
          >
            Search mail
          </div>
          <span
            className={cm.cn(
              cm.w(6),
              cm.h(6),
              cm.flex({ align: 'center', justify: 'center' }),
              cm.fontWeight('bold'),
              cm.textSize({ px: 10 }),
              cm.cornerRadius('full'),
              cm.bgColor('primary-100'),
              cm.textColor('primary-700'),
            )}
          >
            MC
          </span>
        </div>

        <div
          className={cm.cn(cm.flex({}), cm.flex1, cm.overflow('hidden'), cm.position('relative'))}
        >
          {/* Sidebar */}
          <div
            className={cm.cn(
              cm.flex({ direction: 'col', gap: 'xs' }),
              cm.sp('p', 3),
              cm.textSize('xs'),
              cm.w(44),
              cm.borderWidth(undefined, 'right'),
              cm.borderColor('outline-variant', undefined, 40),
              cm.bgColor('surface-container-lowest'),
            )}
          >
            <div
              className={cm.cn(
                cm.sp('px', 3),
                cm.sp('py', 2),
                cm.sp('mb', 3),
                cm.fontWeight('semibold'),
                cm.textCenter,
                cm.cornerRadius('xl'),
                cm.gradientDirection('br'),
                cm.gradientFrom('primary'),
                cm.gradientTo('secondary'),
                cm.textColor('white'),
                cm.shadow('md'),
                cm.shadowColor('primary', 20),
              )}
            >
              Compose
            </div>
            <div
              className={cm.cn(
                cm.flex({ align: 'center', gap: 'sm' }),
                cm.sp('px', 3),
                cm.fontWeight('semibold'),
                cm.sp('py', 1.5),
                cm.cornerRadius('lg'),
                cm.bgColor('primary', 10),
                cm.textColor('primary-dark'),
              )}
            >
              <span
                className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))}
                style={{ fontVariationSettings: "'FILL' 1" }}
              >
                inbox
              </span>
              <span className={cm.flex1}>Inbox</span>
              <span
                className={cm.cn(
                  cm.fontWeight('bold'),
                  cm.bgColor('primary'),
                  cm.textColor('white'),
                  cm.sp('px', 1.5),
                  cm.sp('py', 0.5),
                  cm.cornerRadius('full'),
                  cm.textSize({ px: 9 }),
                )}
              >
                12
              </span>
            </div>
            {['Starred', 'Drafts', 'Sent', 'Snoozed', 'Archive'].map((f) => (
              <div
                key={f}
                className={cm.cn(
                  cm.flex({ align: 'center', gap: 'sm' }),
                  cm.sp('px', 3),
                  cm.sp('py', 1.5),
                  cm.cornerRadius('lg'),
                  cm.textColor('on-surface-variant'),
                )}
              >
                <span className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))}>
                  {f === 'Starred'
                    ? 'star'
                    : f === 'Drafts'
                      ? 'drafts'
                      : f === 'Sent'
                        ? 'send'
                        : f === 'Snoozed'
                          ? 'schedule'
                          : 'archive'}
                </span>
                <span>{f}</span>
              </div>
            ))}
            <div
              className={cm.cn(
                cm.sp('mt', 4),
                cm.sp('pt', 3),
                cm.borderWidth(undefined, 'top'),
                cm.borderColor('outline-variant', undefined, 40),
              )}
            >
              <div
                className={cm.cn(
                  cm.sp('px', 3),
                  cm.sp('mb', 2),
                  cm.fontWeight('bold'),
                  cm.textSize({ px: 10 }),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('widest'),
                  cm.textColor('on-surface-variant'),
                )}
              >
                Labels
              </div>
              {[
                { n: 'Work', c: cm.bgColor('primary') },
                { n: 'Travel', c: cm.bgColor('success') },
                { n: 'Receipts', c: cm.bgColor('warning') },
              ].map((l) => (
                <div
                  key={l.n}
                  className={cm.cn(
                    cm.flex({ align: 'center', gap: 'sm' }),
                    cm.sp('px', 3),
                    cm.sp('py', 1),
                    cm.textColor('on-surface-variant'),
                  )}
                >
                  <span className={cm.cn(cm.w(2), cm.h(2), cm.roundedFull, l.c)} />
                  <span>{l.n}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Thread list */}
          <div
            className={cm.cn(
              cm.flex({ direction: 'col' }),
              cm.w(56),
              cm.borderWidth(undefined, 'right'),
              cm.borderColor('outline-variant', undefined, 40),
            )}
          >
            <div
              className={cm.cn(
                cm.sp('p', 2),
                cm.borderWidth(undefined, 'bottom'),
                cm.borderColor('outline-variant', undefined, 40),
                cm.bgColor('thread-active'),
                cm.position('relative'),
              )}
            >
              <span
                className={cm.cn(
                  cm.position('absolute'),
                  cm.offset('left', 0),
                  cm.offset('top', 0),
                  cm.offset('bottom', 0),
                  cm.w(1),
                  cm.bgColor('primary'),
                  cm.cornerRadius('default', 'right'),
                )}
              />
              <div
                className={cm.cn(
                  cm.flex({ align: 'center', justify: 'between' }),
                  cm.sp('mb', 0.5),
                )}
              >
                <span
                  className={cm.cn(
                    cm.textSize('xs'),
                    cm.fontWeight('bold'),
                    cm.textColor('on-surface'),
                  )}
                >
                  Sarah Jenkins
                </span>
                <span
                  className={cm.cn(
                    cm.fontWeight('bold'),
                    cm.textSize({ px: 10 }),
                    cm.textColor('primary'),
                  )}
                >
                  10:42
                </span>
              </div>
              <div
                className={cm.cn(
                  cm.textSize('xs'),
                  cm.fontWeight('semibold'),
                  cm.textColor('on-surface'),
                  cm.textTruncate,
                )}
              >
                Q3 Roadmap Review
              </div>
              <div
                className={cm.cn(
                  cm.flex({ align: 'center', gap: 'xs' }),
                  cm.textSize({ px: 10 }),
                  cm.textColor('on-surface-variant'),
                  cm.textTruncate,
                )}
              >
                <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 12 }))}>
                  attach_file
                </span>
                Updated metrics + slide deck
              </div>
              <div className={cm.cn(cm.sp('mt', 1), cm.display('inline-flex'))}>
                <span
                  className={cm.cn(
                    cm.fontWeight('bold'),
                    cm.sp('px', 1.5),
                    cm.sp('py', 0.5),
                    cm.cornerRadius('full'),
                    cm.bgColor('error-light'),
                    cm.textColor('error'),
                    cm.textSize({ px: 9 }),
                    cm.textTransform('uppercase'),
                    cm.letterSpacing('wider'),
                  )}
                >
                  Urgent
                </span>
              </div>
            </div>
            {[
              {
                s: 'Alex Rivera',
                sub: 'Design system updates',
                t: '9:14',
                c: cm.cn(cm.bgColor('secondary', 10), cm.textColor('secondary')),
              },
              {
                s: 'GitHub',
                sub: '[meridian-ui] PR #42',
                t: 'Mon',
                c: cm.cn(cm.bgColor('success-light'), cm.textColor('success')),
              },
              {
                s: 'Jamie Park',
                sub: 'Lunch next week?',
                t: 'Sun',
                c: cm.cn(cm.bgColor('warning-light'), cm.textColor('warning')),
              },
              {
                s: 'Stripe',
                sub: 'Receipt for invoice 8842',
                t: 'Sep 9',
                c: cm.cn(cm.bgColor('primary', 10), cm.textColor('primary-dark')),
              },
            ].map((r) => (
              <div
                key={r.s}
                className={cm.cn(
                  cm.flex({ align: 'start', gap: 'sm' }),
                  cm.sp('p', 2),
                  cm.borderWidth(undefined, 'bottom'),
                  cm.borderColor('outline-variant', undefined, 40),
                )}
              >
                <span
                  className={cm.cn(
                    cm.w(7),
                    cm.h(7),
                    cm.flex({ align: 'center', justify: 'center' }),
                    cm.roundedFull,
                    cm.fontWeight('bold'),
                    cm.textSize({ px: 10 }),
                    cm.flexShrink(0),
                    r.c,
                  )}
                >
                  {r.s.slice(0, 2).toUpperCase()}
                </span>
                <div className={cm.cn(cm.flex1, cm.minW(0))}>
                  <div className={cm.cn(cm.flex({ align: 'center', justify: 'between' }))}>
                    <span
                      className={cm.cn(
                        cm.textSize('xs'),
                        cm.fontWeight('medium'),
                        cm.textColor('on-surface'),
                        cm.textTruncate,
                      )}
                    >
                      {r.s}
                    </span>
                    <span
                      className={cm.cn(cm.textSize({ px: 10 }), cm.textColor('on-surface-variant'))}
                    >
                      {r.t}
                    </span>
                  </div>
                  <div
                    className={cm.cn(
                      cm.textSize('xs'),
                      cm.textColor('on-surface-variant'),
                      cm.textTruncate,
                    )}
                  >
                    {r.sub}
                  </div>
                </div>
              </div>
            ))}
          </div>

          {/* Reading pane */}
          <div
            className={cm.cn(
              cm.flex({ direction: 'col', gap: 'sm' }),
              cm.flex1,
              cm.sp('p', 5),
              cm.bgColor('surface'),
              cm.overflow('hidden'),
            )}
          >
            <h3
              className={cm.cn(
                cm.textSize('base'),
                cm.fontWeight('bold'),
                cm.textColor('on-surface'),
                cm.lineHeight('tight'),
              )}
            >
              Q3 Roadmap Review — needs your sign-off by Thursday
            </h3>
            <div className={cm.cn(cm.flex({ gap: 'xs' }))}>
              <span
                className={cm.cn(
                  cm.fontWeight('bold'),
                  cm.sp('px', 2),
                  cm.sp('py', 0.5),
                  cm.cornerRadius('full'),
                  cm.bgColor('error-light'),
                  cm.textColor('error'),
                  cm.textSize({ px: 9 }),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('wider'),
                )}
              >
                Urgent
              </span>
              <span
                className={cm.cn(
                  cm.fontWeight('bold'),
                  cm.sp('px', 2),
                  cm.sp('py', 0.5),
                  cm.cornerRadius('full'),
                  cm.bgColor('primary', 10),
                  cm.textColor('primary-dark'),
                  cm.textSize({ px: 9 }),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('wider'),
                )}
              >
                Work
              </span>
            </div>
            <div className={cm.cn(cm.flex({ align: 'center', gap: 'sm' }), cm.sp('mt', 1))}>
              <span
                className={cm.cn(
                  cm.w(8),
                  cm.h(8),
                  cm.flex({ align: 'center', justify: 'center' }),
                  cm.roundedFull,
                  cm.fontWeight('bold'),
                  cm.textSize({ px: 10 }),
                  cm.gradientDirection('br'),
                  cm.gradientFrom('primary'),
                  cm.gradientTo('secondary'),
                  cm.textColor('white'),
                )}
              >
                SJ
              </span>
              <div>
                <div
                  className={cm.cn(
                    cm.textSize('xs'),
                    cm.fontWeight('semibold'),
                    cm.textColor('on-surface'),
                  )}
                >
                  Sarah Jenkins
                </div>
                <div className={cm.cn(cm.textSize({ px: 10 }), cm.textColor('on-surface-variant'))}>
                  to me, design-team
                </div>
              </div>
            </div>
            <div
              className={cm.cn(
                cm.textSize('xs'),
                cm.sp('mt', 1),
                cm.textColor('on-surface'),
                cm.lineHeight('relaxed'),
                cm.spaceBetween(2, 'vertical'),
              )}
            >
              <p>Hi team,</p>
              <p>
                I&apos;ve attached the latest draft of the Q3 roadmap with the new metrics from
                analytics. The numbers are stronger than expected — we&apos;re up 12% YoY, not 8%.
              </p>
              <p>
                Action items pinned in the action box below. Quick 15-min huddle at 1pm to sync
                who&apos;s tackling what.
              </p>
            </div>
            <div
              className={cm.cn(
                cm.sp('px', 3),
                cm.sp('mt', 1),
                cm.cornerRadius('xl'),
                cm.borderWidth(),
                cm.borderColor('primary', undefined, 30),
                cm.bgColor('primary', 5),
                cm.sp('py', 2),
              )}
            >
              <div
                className={cm.cn(
                  cm.fontWeight('bold'),
                  cm.sp('mb', 1),
                  cm.textSize({ px: 10 }),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('widest'),
                  cm.textColor('primary'),
                )}
              >
                Action items
              </div>
              <ul
                className={cm.cn(
                  cm.textSize('xs'),
                  cm.textColor('on-surface'),
                  cm.spaceBetween(0.5, 'vertical'),
                  cm.listStyle('disc'),
                  cm.listStyle('inside'),
                )}
              >
                <li>Update slide 14 with new analytics</li>
                <li>Send revised deck by 4 PM PST</li>
              </ul>
            </div>
            <div className={cm.cn(cm.flex({ gap: 'sm' }), cm.sp('mt', 'auto'))}>
              <span
                className={cm.cn(
                  cm.sp('px', 3),
                  cm.fontWeight('semibold'),
                  cm.textSize('xs'),
                  cm.sp('py', 1.5),
                  cm.cornerRadius('lg'),
                  cm.gradientDirection('br'),
                  cm.gradientFrom('primary'),
                  cm.gradientTo('secondary'),
                  cm.textColor('white'),
                  cm.shadow('md'),
                  cm.shadowColor('primary', 20),
                )}
              >
                Reply
              </span>
              <span
                className={cm.cn(
                  cm.sp('px', 3),
                  cm.fontWeight('medium'),
                  cm.textSize('xs'),
                  cm.sp('py', 1.5),
                  cm.cornerRadius('lg'),
                  cm.bgColor('surface-container'),
                  cm.textColor('on-surface'),
                )}
              >
                Forward
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
