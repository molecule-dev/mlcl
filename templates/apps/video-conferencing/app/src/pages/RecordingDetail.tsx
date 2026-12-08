import { useNavigate, useParams } from 'react-router'

import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

const CHAPTERS = [
  { time: '0:00', title: 'Opening — quick wins' },
  { time: '5:12', title: 'Pricing & retention deep-dive' },
  { time: '21:48', title: 'ML roadmap proposal' },
  { time: '33:05', title: 'Action items + next steps' },
]

const TRANSCRIPT = [
  {
    time: '0:00',
    speaker: 'Sarah Kim',
    text: 'Hey team — let me kick us off with quick wins from last week. Onboarding conversion is up 14%.',
  },
  {
    time: '0:38',
    speaker: 'David Park',
    text: 'That tracks with the email follow-up A/B we shipped Tuesday. The treatment beat control by 22%.',
  },
  {
    time: '1:24',
    speaker: 'Maya Reyes',
    text: 'On the design side, the new lobby card is in front of 30 customers — feedback so far is overwhelmingly positive.',
  },
  {
    time: '2:11',
    speaker: 'Sarah Kim',
    text: 'Great. Let me dive into pricing. We have two options on the table…',
  },
]

export function RecordingDetail() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const navigate = useNavigate()
  const { id = 'r1' } = useParams<{ id: string }>()

  return (
    <div className={cm.stack(8)}>
      <button
        type="button"
        onClick={() => navigate('/recordings')}
        className={cm.cn(
          cm.flex({ align: 'center', gap: 1 }),
          cm.textSize('sm'),
          cm.fontWeight('semibold'),
          cm.textColor('on-surface-variant'),
          cm.when({ on: 'hover' }).textColor('primary'),
          cm.transition('colors'),
        )}
      >
        <span className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))}>arrow_back</span>
        {t('recordings.title', {}, { defaultValue: 'Recordings' })}
      </button>

      <header className={cm.stack(3)}>
        <span
          className={cm.cn(
            cm.textSize('xs'),
            cm.fontWeight('bold'),
            cm.textTransform('uppercase'),
            cm.letterSpacing('widest'),
            cm.textColor('primary'),
          )}
        >
          {t('recordingDetail.title', {}, { defaultValue: 'Recording' })} · {id}
        </span>
        <h1
          className={cm.cn(
            cm.textSize('4xl'),
            cm.fontWeight('extrabold'),
            cm.letterSpacing('tight'),
            cm.textColor('on-surface'),
          )}
        >
          Pricing kickoff with Acme Corp
        </h1>
        <div
          className={cm.cn(
            cm.flex({ align: 'center', gap: 4 }),
            cm.textSize('sm'),
            cm.textColor('on-surface-variant'),
          )}
        >
          <span>Sarah Kim · 8 attendees</span>
          <span>·</span>
          <span>Yesterday · 42 min</span>
        </div>
      </header>

      <div
        className={cm.cn(
          cm.position('relative'),
          cm.aspectRatio('video'),
          cm.w('full'),
          cm.gradientDirection('br'),
          cm.gradientFrom('primary'),
          cm.gradientVia('primary-dark'),
          cm.gradientTo('secondary'),
          cm.cornerRadius('3xl'),
          cm.overflow('hidden'),
          cm.shadow('xl'),
          cm.shadowColor('primary', 30),
        )}
      >
        <div
          className={cm.cn(
            cm.position('absolute'),
            cm.offset('right', -24),
            cm.offset('bottom', -24),
            cm.w(96),
            cm.h(96),
            cm.cornerRadius('full'),
            cm.bgColor('surface', 15),
            cm.blur('3xl'),
            cm.pointerEvents('none'),
          )}
        />
        <div
          className={cm.cn(
            cm.position('absolute'),
            cm.offset('left', 12),
            cm.offset('top', 12),
            cm.w(32),
            cm.h(32),
            cm.cornerRadius('full'),
            cm.bgColor('secondary', 30),
            cm.blur('2xl'),
            cm.pointerEvents('none'),
          )}
        />
        <div
          className={cm.cn(
            cm.position('absolute'),
            cm.inset(0),
            cm.display('flex'),
            cm.alignItems('center'),
            cm.justifyContent('center'),
          )}
        >
          <button
            type="button"
            aria-label={t('recordingDetail.playAria', {}, { defaultValue: 'Play recording' })}
            className={cm.cn(
              cm.w(20),
              cm.h(20),
              cm.cornerRadius('full'),
              cm.bgColor('surface', 95),
              cm.backdropBlur('md'),
              cm.display('flex'),
              cm.alignItems('center'),
              cm.justifyContent('center'),
              cm.shadow('2xl'),
              cm.when({ on: 'hover' }).scale(110),
              cm.transition('transform'),
            )}
            // TODO: wire video player play handler
            onClick={() => {}}
          >
            <span className={cm.cn(cm.iconGlyphFont, cm.textSize('5xl'), cm.textColor('primary'))}>
              play_arrow
            </span>
          </button>
        </div>
        <div
          className={cm.cn(
            cm.position('absolute'),
            cm.offset('bottom', 6),
            cm.offset('left', 6),
            cm.offset('right', 6),
            cm.h(1.5),
            cm.bgColor('surface', 20),
            cm.cornerRadius('full'),
            cm.overflow('hidden'),
          )}
        >
          <div
            className={cm.cn(
              cm.h('full'),
              cm.w('1/3'),
              cm.bgColor('surface'),
              cm.cornerRadius('full'),
            )}
          />
        </div>
        <div
          className={cm.cn(
            cm.position('absolute'),
            cm.offset('bottom', 10),
            cm.offset('left', 6),
            cm.offset('right', 6),
            cm.display('flex'),
            cm.alignItems('center'),
            cm.justifyContent('between'),
            cm.textColor('white'),
            cm.textSize('xs'),
            cm.fontWeight('bold'),
            cm.letterSpacing('widest'),
            cm.textTransform('uppercase'),
          )}
        >
          <span>14:08</span>
          <span>42:00</span>
        </div>
      </div>

      <div
        className={cm.cn(cm.grid({ cols: 1, gap: 'lg' }), cm.when({ from: 'xl' }).gridColumns(3))}
      >
        <section
          className={cm.cn(
            cm.sp('p', 6),
            cm.stack(4),
            cm.bgColor('surface-container-lowest'),
            cm.cornerRadius('2xl'),
            cm.shadow('sm'),
          )}
        >
          <h3
            className={cm.cn(
              cm.textSize('xs'),
              cm.fontWeight('bold'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.textColor('on-surface-variant'),
            )}
          >
            {t('recordingDetail.chapters', {}, { defaultValue: 'Chapters' })}
          </h3>
          <ul className={cm.stack(2)}>
            {CHAPTERS.map((chapter) => (
              <li key={chapter.time}>
                <button
                  type="button"
                  className={cm.cn(
                    cm.flex({ align: 'start', gap: 3 }),
                    cm.sp('px', 3),
                    cm.sp('py', 2),
                    cm.w('full'),
                    cm.textAlign('left'),
                    cm.cornerRadius('xl'),
                    cm.when({ on: 'hover' }).bgColor('primary-container', 30),
                    cm.transition('colors'),
                  )}
                  // TODO: wire jump-to-chapter playback handler
                  onClick={() => {}}
                >
                  <span
                    className={cm.cn(
                      cm.textSize('xs'),
                      cm.fontWeight('bold'),
                      cm.textTransform('uppercase'),
                      cm.letterSpacing('widest'),
                      cm.textColor('primary'),
                      cm.tabularNumbers,
                      cm.minW({ px: 50 }),
                    )}
                  >
                    {chapter.time}
                  </span>
                  <span className={cm.cn(cm.textSize('sm'), cm.fontWeight('semibold'))}>
                    {chapter.title}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </section>

        <section
          className={cm.cn(
            cm.sp('p', 6),
            cm.stack(4),
            cm.bgColor('surface-container-lowest'),
            cm.cornerRadius('2xl'),
            cm.shadow('sm'),
            cm.when({ from: 'xl' }).columnSpan(2),
          )}
        >
          <div className={cm.flex({ align: 'center', justify: 'between' })}>
            <h3
              className={cm.cn(
                cm.textSize('xs'),
                cm.fontWeight('bold'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.textColor('on-surface-variant'),
              )}
            >
              {t('recordingDetail.transcript', {}, { defaultValue: 'Transcript' })}
            </h3>
            <button
              type="button"
              className={cm.cn(
                cm.textSize('xs'),
                cm.fontWeight('semibold'),
                cm.textColor('primary'),
                cm.when({ on: 'hover' }).textDecoration('underline'),
              )}
              // TODO: wire transcript-search flow
              onClick={() => {}}
            >
              {t('recordingDetail.searchCta', {}, { defaultValue: 'Search…' })}
            </button>
          </div>
          <ol className={cm.stack(4)}>
            {TRANSCRIPT.map((turn) => (
              <li key={turn.time} className={cm.flex({ align: 'start', gap: 4 })}>
                <span
                  className={cm.cn(
                    cm.textSize('xs'),
                    cm.fontWeight('bold'),
                    cm.textTransform('uppercase'),
                    cm.letterSpacing('widest'),
                    cm.tabularNumbers,
                    cm.textColor('primary'),
                    cm.minW({ px: 50 }),
                    cm.sp('mt', 1),
                  )}
                >
                  {turn.time}
                </span>
                <div className={cm.cn(cm.flex1, cm.stack(1))}>
                  <p
                    className={cm.cn(
                      cm.textSize('xs'),
                      cm.fontWeight('bold'),
                      cm.textTransform('uppercase'),
                      cm.letterSpacing('widest'),
                      cm.textColor('on-surface-variant'),
                    )}
                  >
                    {turn.speaker}
                  </p>
                  <p
                    className={cm.cn(
                      cm.textSize('sm'),
                      cm.textColor('on-surface'),
                      cm.lineHeight('relaxed'),
                    )}
                  >
                    {turn.text}
                  </p>
                </div>
              </li>
            ))}
          </ol>
        </section>
      </div>

      <footer
        className={cm.cn(
          cm.flex({ align: 'center', gap: 3 }),
          cm.sp('p', 4),
          cm.position('sticky'),
          cm.offset('bottom', 4),
          cm.sp('mx', 'auto'),
          cm.maxW('4xl'),
          cm.bgColor('surface'),
          cm.backdropBlur('xl'),
          cm.cornerRadius('2xl'),
          cm.shadow('lg'),
          cm.borderWidth(),
          cm.borderColor('outline-variant', undefined, 40),
        )}
      >
        <input
          type="text"
          placeholder="Add a comment or pin a moment…"
          className={cm.cn(
            cm.flex1,
            cm.sp('px', 4),
            cm.sp('py', 2),
            cm.textSize('sm'),
            cm.cornerRadius('xl'),
            cm.bgColor('surface-container'),
            cm.borderWidth(),
            cm.borderColor('outline-variant'),
            cm.when({ on: 'focus' }).borderColor('primary'),
            cm.when({ on: 'focus' }).ring(2),
            cm.when({ on: 'focus' }).ringColor('primary', 30),
            cm.when({ on: 'focus' }).outline('none'),
            cm.transition('all'),
          )}
        />
        <button
          type="button"
          className={cm.cn(
            cm.flex({ align: 'center', gap: 2 }),
            cm.sp('px', 5),
            cm.sp('py', 2),
            cm.textSize('sm'),
            cm.fontWeight('bold'),
            cm.roundedFull,
            cm.gradientDirection('r'),
            cm.gradientFrom('primary'),
            cm.gradientTo('secondary'),
            cm.textColor('on-primary'),
            cm.shadow('md'),
            cm.shadowColor('primary', 25),
            cm.when({ on: 'hover' }).shadow('lg'),
            cm.transition('all'),
          )}
          // TODO: wire post-comment endpoint
          onClick={() => {}}
        >
          <span className={cm.cn(cm.iconGlyphFont, cm.textSize('lg'))}>content_cut</span>
          {t('recordingDetail.addClip', {}, { defaultValue: 'Add clip' })}
        </button>
      </footer>
    </div>
  )
}
