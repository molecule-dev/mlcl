import { Link, useParams } from 'react-router'

import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { CourseTileCard } from '../components/CourseTileCard.js'
import { StatPill } from '../components/StatPill.js'

export function Profile() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const params = useParams()
  const profileId = params.id ?? 'demo-profile'

  return (
    <div className={cm.stack(8)}>
      <Link
        to="/dashboard"
        className={cm.cn(
          cm.flex({ align: 'center', gap: 1 }),
          cm.textSize('xs'),
          cm.fontWeight('semibold'),
          cm.alignSelf('start'),
          cm.textColor('on-surface-variant'),
          cm.when({ on: 'hover' }).textColor('primary'),
          cm.transition('colors'),
        )}
      >
        <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 16 }))}>arrow_back</span>
        {t('common.back', {}, { defaultValue: 'Back' })}
      </Link>

      <section
        className={cm.cn(
          cm.position('relative'),
          cm.overflow('hidden'),
          cm.cornerRadius({ rem: 2 }),
          cm.sp('p', 10),
          cm.textColor('on-primary'),
          cm.shadow('xl'),
          cm.gradientDirection('br'),
          cm.gradientFrom('primary'),
          cm.gradientVia('tertiary'),
          cm.gradientTo('secondary'),
        )}
      >
        <div
          aria-hidden="true"
          className={cm.cn(
            cm.position('absolute'),
            cm.offset('right', -20),
            cm.offset('top', -24),
            cm.h(72),
            cm.w(72),
            cm.cornerRadius('full'),
            cm.bgColor('surface', 15),
            cm.blur('3xl'),
          )}
        ></div>
        <div
          className={cm.cn(
            cm.flex({ justify: 'between', align: 'start', gap: 8 }),
            cm.position('relative'),
            cm.zIndex(10),
            cm.flexWrap('wrap'),
          )}
        >
          <div className={cm.cn(cm.flex({ align: 'center', gap: 6 }), cm.flexWrap('wrap'))}>
            <img
              alt=""
              src={`https://picsum.photos/seed/${profileId}/240/240`}
              className={cm.cn(
                cm.h(28),
                cm.w(28),
                cm.cornerRadius('3xl'),
                cm.borderWidth(4),
                cm.borderColor('surface', undefined, 40),
                cm.objectFit('cover'),
                cm.shadow('xl'),
              )}
            />
            <div className={cm.stack(2)}>
              <span
                className={cm.cn(
                  cm.textSize('xs'),
                  cm.fontWeight('bold'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('widest'),
                  cm.opacity(90),
                )}
              >
                {t('profile.role', {}, { defaultValue: 'Instructor · Mathematics' })}
              </span>
              <h1
                className={cm.cn(
                  cm.fontWeight('bold'),
                  cm.textSize('4xl'),
                  cm.when({ from: 'md' }).textSize('5xl'),
                  cm.letterSpacing('tight'),
                  cm.lineHeight({ ratio: 1.05 }),
                )}
              >
                {t('profile.name', {}, { defaultValue: 'Prof. Maya Okafor' })}
              </h1>
              <p
                className={cm.cn(
                  cm.textSize('base'),
                  cm.opacity(90),
                  cm.maxW('2xl'),
                  cm.lineHeight('relaxed'),
                )}
              >
                {t(
                  'profile.bio',
                  {},
                  {
                    defaultValue:
                      'Vector calculus & topology · 14 years teaching · Aula community moderator. Office hours Mon/Wed 11–12 in the Lavender room.',
                  },
                )}
              </p>
              <div className={cm.cn(cm.flex({ align: 'center', gap: 2 }), cm.flexWrap('wrap'))}>
                {['MTH 202', 'MTH 305', 'TOP 410'].map((c) => (
                  <span
                    key={c}
                    className={cm.cn(
                      cm.sp('px', 3),
                      cm.sp('py', 1),
                      cm.fontWeight('bold'),
                      cm.cornerRadius('full'),
                      cm.bgColor('surface', 20),
                      cm.backdropBlur('md'),
                      cm.textSize({ px: 10 }),
                      cm.textTransform('uppercase'),
                      cm.letterSpacing('widest'),
                    )}
                  >
                    {c}
                  </span>
                ))}
              </div>
            </div>
          </div>
          <div className={cm.cn(cm.flex({ align: 'center', gap: 2 }))}>
            <button
              type="button"
              onClick={() => {}}
              // TODO: wire to media
              className={cm.cn(
                cm.flex({ align: 'center', gap: 1 }),
                cm.fontWeight('bold'),
                cm.sp('px', 5),
                cm.sp('py', 2.5),
                cm.textSize('sm'),
                cm.cornerRadius('2xl'),
                cm.bgColor('surface'),
                cm.textColor('primary'),
                cm.when({ on: 'hover' }).scale({ ratio: 1.02 }),
                cm.transition('transform'),
                cm.shadow('md'),
              )}
            >
              <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 18 }))}>forum</span>
              {t('profile.message', {}, { defaultValue: 'Message' })}
            </button>
            <button
              type="button"
              onClick={() => {}}
              // TODO: wire to media
              className={cm.cn(
                cm.flex({ align: 'center', gap: 1 }),
                cm.fontWeight('semibold'),
                cm.sp('px', 5),
                cm.sp('py', 2.5),
                cm.textSize('sm'),
                cm.cornerRadius('2xl'),
                cm.borderWidth(),
                cm.borderColor('surface', undefined, 40),
                cm.bgColor('surface', 10),
                cm.backdropBlur('md'),
                cm.when({ on: 'hover' }).bgColor('surface', 20),
                cm.transition('colors'),
              )}
            >
              <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 18 }))}>person_add</span>
              {t('common.follow', {}, { defaultValue: 'Follow' })}
            </button>
          </div>
        </div>
      </section>

      <section
        className={cm.cn(
          cm.grid({ cols: 1, gap: 'lg' }),
          cm.when({ from: 'md' }).gridColumns(2),
          cm.when({ from: 'lg' }).gridColumns(4),
        )}
      >
        <StatPill
          icon="school"
          tone="primary"
          label={t('profile.statCoursesLabel', {}, { defaultValue: 'Active courses' })}
          value="3"
        />
        <StatPill
          icon="groups"
          tone="secondary"
          label={t('profile.statStudentsLabel', {}, { defaultValue: 'Students this term' })}
          value="118"
          delta={t('profile.statStudentsDelta', {}, { defaultValue: '+12 vs last term' })}
        />
        <StatPill
          icon="star"
          tone="success"
          label={t('profile.statRatingLabel', {}, { defaultValue: 'Student rating' })}
          value="4.8"
          unit="/5"
          delta={t('profile.statRatingDelta', {}, { defaultValue: 'Top 5% in dept.' })}
        />
        <StatPill
          icon="event"
          tone="tertiary"
          label={t('profile.statClassesLabel', {}, { defaultValue: 'Classes hosted' })}
          value="412"
        />
      </section>

      {/* Education & Credentials — the verified-credential list the design
          gives every instructor profile: degrees from schools, certificates
          from issuers, each with an icon tile and the conferring body + year. */}
      <section
        className={cm.cn(
          cm.sp('p', 6),
          cm.cornerRadius('2xl'),
          cm.bgColor('surface-container-lowest'),
          cm.borderWidth(),
          cm.borderColor('outline-variant', undefined, 10),
          cm.shadow('sm'),
        )}
      >
        <h2
          className={cm.cn(
            cm.textSize('xl'),
            cm.fontWeight('bold'),
            cm.letterSpacing('tight'),
            cm.textColor('on-surface'),
            cm.sp('mb', 4),
          )}
        >
          {t('profile.credentialsTitle', {}, { defaultValue: 'Education & credentials' })}
        </h2>
        <ul className={cm.cn(cm.flex({ direction: 'col', gap: 'md' }))}>
          <li className={cm.cn(cm.flex({ align: 'start', gap: 'md' }))}>
            <span
              className={cm.cn(
                cm.flex({ align: 'center', justify: 'center' }),
                cm.roundedFull,
                cm.h(10),
                cm.w(10),
                cm.flexShrink(0),
                cm.bgColor('surface-container-lowest'),
                cm.textColor('primary'),
                cm.borderWidth(),
                cm.borderColor('outline-variant', undefined, 10),
              )}
            >
              <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 20 }))}>school</span>
            </span>
            <div className={cm.cn(cm.stack(1))}>
              <h3 className={cm.cn(cm.fontWeight('semibold'), cm.textColor('on-surface'))}>
                {t(
                  'profile.credentialDoctorateTitle',
                  {},
                  { defaultValue: 'Ph.D. in Mathematics' },
                )}
              </h3>
              <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
                {t(
                  'profile.credentialDoctorateMeta',
                  {},
                  { defaultValue: 'University of Cape Town · 2006 - 2010' },
                )}
              </p>
            </div>
          </li>
          <li className={cm.cn(cm.flex({ align: 'start', gap: 'md' }))}>
            <span
              className={cm.cn(
                cm.flex({ align: 'center', justify: 'center' }),
                cm.roundedFull,
                cm.h(10),
                cm.w(10),
                cm.flexShrink(0),
                cm.bgColor('surface-container-lowest'),
                cm.textColor('primary'),
                cm.borderWidth(),
                cm.borderColor('outline-variant', undefined, 10),
              )}
            >
              <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 20 }))}>school</span>
            </span>
            <div className={cm.cn(cm.stack(1))}>
              <h3 className={cm.cn(cm.fontWeight('semibold'), cm.textColor('on-surface'))}>
                {t(
                  'profile.credentialMastersTitle',
                  {},
                  { defaultValue: 'M.S. in Applied Mathematics' },
                )}
              </h3>
              <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
                {t(
                  'profile.credentialMastersMeta',
                  {},
                  { defaultValue: 'University of Lagos · 2004 - 2006' },
                )}
              </p>
            </div>
          </li>
          <li className={cm.cn(cm.flex({ align: 'start', gap: 'md' }))}>
            <span
              className={cm.cn(
                cm.flex({ align: 'center', justify: 'center' }),
                cm.roundedFull,
                cm.h(10),
                cm.w(10),
                cm.flexShrink(0),
                cm.bgColor('surface-container-lowest'),
                cm.textColor('primary'),
                cm.borderWidth(),
                cm.borderColor('outline-variant', undefined, 10),
              )}
            >
              <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 20 }))}>verified</span>
            </span>
            <div className={cm.cn(cm.stack(1))}>
              <h3 className={cm.cn(cm.fontWeight('semibold'), cm.textColor('on-surface'))}>
                {t(
                  'profile.credentialFellowshipTitle',
                  {},
                  { defaultValue: 'National Teaching Fellowship' },
                )}
              </h3>
              <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
                {t(
                  'profile.credentialFellowshipMeta',
                  {},
                  { defaultValue: 'Higher Education Academy · Issued 2016' },
                )}
              </p>
            </div>
          </li>
        </ul>
      </section>

      <section>
        <h2
          className={cm.cn(
            cm.textSize('xl'),
            cm.fontWeight('bold'),
            cm.letterSpacing('tight'),
            cm.textColor('on-surface'),
            cm.sp('mb', 4),
          )}
        >
          {t('profile.coursesTitle', {}, { defaultValue: 'Courses I teach' })}
        </h2>
        <div
          className={cm.cn(
            cm.grid({ cols: 1, gap: 'lg' }),
            cm.when({ from: 'md' }).gridColumns(2),
            cm.when({ from: 'lg' }).gridColumns(3),
          )}
        >
          <CourseTileCard
            id="prof-1"
            title={t('profile.course1Title', {}, { defaultValue: 'Calculus II' })}
            code="MTH 202"
            instructor={t('profile.course1Instructor', {}, { defaultValue: 'Prof. Maya Okafor' })}
            level="INTERMEDIATE"
            imageSeed="aula-prof-1"
            progressPercent={68}
            lessonsRemaining={4}
          />
          <CourseTileCard
            id="prof-2"
            title={t('profile.course2Title', {}, { defaultValue: 'Discrete Mathematics' })}
            code="MTH 305"
            instructor={t('profile.course2Instructor', {}, { defaultValue: 'Prof. Maya Okafor' })}
            level="INTERMEDIATE"
            imageSeed="aula-prof-2"
            progressPercent={42}
            lessonsRemaining={6}
          />
          <CourseTileCard
            id="prof-3"
            title={t('profile.course3Title', {}, { defaultValue: 'Algebraic Topology' })}
            code="TOP 410"
            instructor={t('profile.course3Instructor', {}, { defaultValue: 'Prof. Maya Okafor' })}
            level="ADVANCED"
            imageSeed="aula-prof-3"
            progressPercent={88}
            lessonsRemaining={2}
          />
        </div>
      </section>
    </div>
  )
}

export default Profile
