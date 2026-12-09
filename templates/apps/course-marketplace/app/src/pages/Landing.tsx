import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router'

import { useIsAuthenticated, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { APP_NAME } from '../branding.js'
import { BrandWordmark } from '../components/BrandWordmark.js'
import { CategoryBubble } from '../components/CategoryBubble.js'
import { CourseTile } from '../components/CourseTile.js'
import { Footer } from '../components/Footer.js'
import { InstructorAvatarCard } from '../components/InstructorAvatarCard.js'
import { api, type Category, type CourseSummary, type Instructor } from '../lib/api.js'

// Stable emoji map for categories surfaced by the API. Keys are lowercased
// category names from /api/courses/categories. Anything not in the map falls
// back to a generic graduation-cap emoji so new categories don't break the UI.
const CATEGORY_EMOJI: Record<string, string> = {
  development: '💻',
  business: '📈',
  design: '🎨',
  marketing: '🚀',
  photography: '📷',
  music: '🎵',
  languages: '🌍',
  lifestyle: '🧘',
  'data science': '📊',
  general: '🎓',
}

function pickCategoryEmoji(name: string): string {
  return CATEGORY_EMOJI[name.toLowerCase()] ?? '🎓'
}

export function Landing() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const navigate = useNavigate()
  const isAuthenticated = useIsAuthenticated()
  const [featured, setFeatured] = useState<CourseSummary[]>([])
  const [featuredReady, setFeaturedReady] = useState(false)

  const [categories, setCategories] = useState<Category[]>([])
  const [categoriesReady, setCategoriesReady] = useState(false)

  const [instructors, setInstructors] = useState<Instructor[]>([])
  const [instructorsReady, setInstructorsReady] = useState(false)

  const [searchTerm, setSearchTerm] = useState('')

  useEffect(() => {
    setCategoriesReady(false)

    setFeaturedReady(false)

    setInstructorsReady(false)

    let alive = true
    Promise.all([
      api<CourseSummary[]>('/courses/featured').catch(() => []),
      api<Category[]>('/courses/categories').catch(() => []),
      api<Instructor[]>('/instructors?limit=3').catch(() => []),
    ]).then(([f, c, i]) => {
      if (!alive) return
      setFeatured(Array.isArray(f) ? f.slice(0, 4) : [])
      setFeaturedReady(true)
      setCategories(Array.isArray(c) ? c.slice(0, 8) : [])
      setCategoriesReady(true)
      setInstructors(Array.isArray(i) ? i.slice(0, 3) : [])
      setInstructorsReady(true)
    })
    return () => {
      alive = false
    }
  }, [])

  const onSubmitSearch = () => {
    const q = searchTerm.trim()
    navigate(q ? `/browse?q=${encodeURIComponent(q)}` : '/browse')
  }

  return (
    <div className={cm.cn(cm.bgColor('background'), cm.textColor('on-surface'), cm.antialiased)}>
      {/* Marketing TopNavBar */}
      <nav
        className={cm.cn(
          cm.bgColor('background', 80),
          cm.backdropBlur('xl'),
          cm.position('sticky'),
          cm.offset('top', 0),
          cm.w('full'),
          cm.zIndex(50),
          cm.shadow({ x: 0, y: 12, blur: 32, color: { rgb: [75, 8, 201], alpha: 0.04 } }),
        )}
      >
        <div
          className={cm.cn(
            cm.display('flex'),
            cm.justifyContent('between'),
            cm.alignItems('center'),
            cm.sp('px', 8),
            cm.sp('py', 4),
            cm.maxW('7xl'),
            cm.sp('mx', 'auto'),
          )}
        >
          <BrandWordmark />
          <div
            className={cm.cn(
              cm.display('hidden'),
              cm.when({ from: 'lg' }).display('flex'),
              cm.alignItems('center'),
              cm.gap(2),
            )}
          >
            {[
              { to: '/browse', label: t('landing.nav.browse', {}, { defaultValue: 'Browse' }) },
              {
                to: '/browse',
                label: t('landing.nav.categories', {}, { defaultValue: 'Categories' }),
              },
              {
                to: '/instructor',
                label: t('landing.nav.teach', {}, { defaultValue: 'Become an instructor' }),
              },
            ].map((l) => (
              <Link
                key={l.label}
                to={l.to}
                className={cm.cn(
                  cm.textColor('on-surface-variant'),
                  cm.fontWeight('medium'),
                  cm.when({ on: 'hover' }).textColor('primary'),
                  cm.when({ on: 'hover' }).bgColor('surface-container-low'),
                  cm.transition('all'),
                  cm.sp('px', 3),
                  cm.sp('py', 2),
                  cm.cornerRadius('xl'),
                )}
              >
                {l.label}
              </Link>
            ))}
          </div>
          <div className={cm.cn(cm.display('flex'), cm.alignItems('center'), cm.gap(3))}>
            {isAuthenticated ? (
              <Link
                to="/my-learning"
                data-mol-id="nav-dashboard"
                className={cm.cn(
                  cm.bgColor('primary-container'),
                  cm.textColor('on-primary'),
                  cm.sp('px', 5),
                  cm.sp('py', 2.5),
                  cm.cornerRadius('xl'),
                  cm.fontWeight('bold'),
                  cm.shadow('sm'),
                  cm.when({ on: 'hover' }).bgColor('primary'),
                  cm.transition('colors'),
                )}
              >
                {t('common.goToDashboard', {}, { defaultValue: 'Go to Dashboard' })}
              </Link>
            ) : (
              <>
                <Link
                  to="/login"
                  data-mol-id="nav-signin"
                  className={cm.cn(
                    cm.textColor('primary'),
                    cm.fontWeight('medium'),
                    cm.when({ on: 'hover' }).textColor('primary-container'),
                    cm.transition('colors'),
                    cm.sp('px', 4),
                    cm.sp('py', 2),
                  )}
                >
                  {t('auth.login.signInButton', {}, { defaultValue: 'Sign in' })}
                </Link>
                <Link
                  to="/signup"
                  data-mol-id="nav-signup"
                  className={cm.cn(
                    cm.bgColor('primary-container'),
                    cm.textColor('on-primary'),
                    cm.sp('px', 5),
                    cm.sp('py', 2.5),
                    cm.cornerRadius('xl'),
                    cm.fontWeight('bold'),
                    cm.shadow('sm'),
                    cm.when({ on: 'hover' }).bgColor('primary'),
                    cm.transition('colors'),
                  )}
                >
                  {t('common.getStarted', {}, { defaultValue: 'Get started' })}
                </Link>
              </>
            )}
          </div>
        </div>
      </nav>

      {/* Hero */}
      <section className={cm.cn(cm.position('relative'), cm.overflow('hidden'))}>
        <div
          className={cm.cn(
            cm.position('absolute'),
            cm.offset('top', -40),
            cm.offset('right', -20),
            cm.w(96),
            cm.h(96),
            cm.bgColor('primary', 15),
            cm.cornerRadius('full'),
            cm.blur('3xl'),
            cm.pointerEvents('none'),
          )}
        ></div>
        <div
          className={cm.cn(
            cm.position('absolute'),
            cm.offset('top', '1/3'),
            cm.offset('left', -20),
            cm.w(80),
            cm.h(80),
            cm.bgColor('secondary-fixed', 30),
            cm.cornerRadius('full'),
            cm.blur('3xl'),
            cm.pointerEvents('none'),
          )}
        ></div>
        <div
          className={cm.cn(
            cm.sp('px', 8),
            cm.sp('py', 24),
            cm.maxW('7xl'),
            cm.sp('mx', 'auto'),
            cm.display('grid'),
            cm.gridColumns(1),
            cm.when({ from: 'lg' }).gridColumns(2),
            cm.gap(16),
            cm.alignItems('center'),
            cm.minH({ px: 540 }),
            cm.position('relative'),
            cm.zIndex(10),
          )}
        >
          <div>
            <p
              className={cm.cn(
                cm.textSize({ px: 11 }),
                cm.fontWeight('black'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.textColor('primary'),
                cm.sp('mb', 5),
              )}
            >
              {t(
                'landing.hero.eyebrow',
                { appName: APP_NAME },
                { defaultValue: '{{appName}} · Editorial archive of mastery' },
              )}
            </p>
            <h1
              className={cm.cn(
                cm.textSize('5xl'),
                cm.when({ from: 'md' }).textSize('6xl'),
                cm.when({ from: 'lg' }).textSize('7xl'),
                cm.fontWeight('extrabold'),
                cm.letterSpacing('tighter'),
                cm.lineHeight({ ratio: 1.1 }),
                cm.textColor('primary'),
                cm.sp('mb', 6),
              )}
            >
              {t('landing.hero.title.1', {}, { defaultValue: 'Master anything,' })}
              <br />
              <span className={cm.cn(cm.textColor('on-surface'))}>
                {t('landing.hero.title.2', {}, { defaultValue: 'teach everything.' })}
              </span>
            </h1>
            <p
              className={cm.cn(
                cm.textSize('lg'),
                cm.when({ from: 'lg' }).textSize('xl'),
                cm.textColor('on-surface-variant'),
                cm.maxW('lg'),
                cm.lineHeight('relaxed'),
                cm.sp('mb', 10),
              )}
            >
              {t(
                'landing.hero.subtitle',
                {},
                {
                  defaultValue:
                    "Access the world's most curated archive of knowledge. Join a community of modern learners and industry-leading experts.",
                },
              )}
            </p>
            <div
              className={cm.cn(
                cm.display('flex'),
                cm.alignItems('center'),
                cm.bgColor('surface-container-lowest'),
                cm.sp('p', 2),
                cm.cornerRadius('2xl'),
                cm.shadow({ x: 0, y: 12, blur: 32, color: { rgb: [75, 8, 201], alpha: 0.08 } }),
                cm.maxW('xl'),
                cm.h(16),
                cm.sp('mb', 6),
              )}
            >
              <span
                className={cm.cn(
                  cm.iconGlyphFont,
                  cm.textColor('primary'),
                  cm.sp('ml', 4),
                  cm.sp('mr', 2),
                )}
                aria-hidden="true"
              >
                search
              </span>
              <input
                data-mol-id="hero-search-input"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault()
                    onSubmitSearch()
                  }
                }}
                className={cm.cn(
                  cm.w('full'),
                  cm.bgColor('transparent'),
                  cm.borderStyle('none'),
                  cm.when({ on: 'focus' }).ring(0),
                  cm.textSize('base'),
                  cm.when({ part: 'placeholder' }).textColor('outline'),
                  cm.outline('none'),
                )}
                placeholder={t(
                  'landing.hero.searchPlaceholder',
                  {},
                  { defaultValue: 'What do you want to learn?' },
                )}
                type="text"
              />
              <button
                data-mol-id="hero-search-submit"
                onClick={onSubmitSearch}
                className={cm.cn(
                  cm.bgColor('primary-container'),
                  cm.textColor('on-primary'),
                  cm.h('full'),
                  cm.sp('px', 7),
                  cm.cornerRadius('xl'),
                  cm.fontWeight('bold'),
                  cm.when({ on: 'hover' }).bgColor('primary'),
                  cm.transition('colors'),
                )}
              >
                {t('landing.hero.explore', {}, { defaultValue: 'Explore' })}
              </button>
            </div>
            <div
              className={cm.cn(
                cm.display('flex'),
                cm.flexWrap('wrap'),
                cm.gap(3),
                cm.alignItems('center'),
              )}
            >
              <span
                className={cm.cn(
                  cm.textSize('sm'),
                  cm.fontWeight('bold'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('widest'),
                  cm.textColor('on-surface-variant'),
                )}
              >
                {t('landing.hero.trending', {}, { defaultValue: 'Trending' })}
              </span>
              {['Machine Learning', 'UI/UX Design', 'Creative Writing', 'Data Engineering'].map(
                (tag) => (
                  <Link
                    key={tag}
                    to={`/browse?q=${encodeURIComponent(tag)}`}
                    className={cm.cn(
                      cm.bgColor('surface-container-low'),
                      cm.textColor('on-surface'),
                      cm.sp('px', 4),
                      cm.sp('py', 1.5),
                      cm.cornerRadius('full'),
                      cm.textSize('sm'),
                      cm.fontWeight('medium'),
                      cm.when({ on: 'hover' }).bgColor('surface-container-high'),
                      cm.transition('colors'),
                    )}
                  >
                    {tag}
                  </Link>
                ),
              )}
            </div>
            <div
              className={cm.cn(
                cm.sp('mt', 10),
                cm.display('flex'),
                cm.alignItems('center'),
                cm.gap(4),
              )}
            >
              <div className={cm.cn(cm.display('flex'), cm.spaceBetween(-3, 'horizontal'))}>
                {['a', 'b', 'c'].map((s) => (
                  <img
                    key={s}
                    src={`https://i.pravatar.cc/64?u=land-${s}`}
                    alt=""
                    className={cm.cn(
                      cm.w(10),
                      cm.h(10),
                      cm.cornerRadius('full'),
                      cm.borderWidth(2),
                      cm.borderColor('surface-container-lowest'),
                      cm.objectFit('cover'),
                    )}
                  />
                ))}
              </div>
              <p
                className={cm.cn(
                  cm.textSize('sm'),
                  cm.textColor('on-surface-variant'),
                  cm.fontWeight('medium'),
                )}
              >
                {t(
                  'landing.hero.proof',
                  {},
                  { defaultValue: 'Trusted by learners at Google, Meta, and Adobe.' },
                )}
              </p>
            </div>
          </div>
          {/* Sample card mirroring the auth'd hero */}
          <div className={cm.cn(cm.position('relative'))}>
            <div
              className={cm.cn(
                cm.position('absolute'),
                cm.inset(0),
                cm.gradientDirection('br'),
                cm.gradientFrom('primary', 30),
                cm.gradientTo('secondary-fixed', 40),
                cm.cornerRadius({ rem: 2 }),
                cm.blur('3xl'),
                cm.opacity(50),
              )}
            ></div>
            <div
              className={cm.cn(
                cm.position('relative'),
                cm.gradientDirection('br'),
                cm.gradientFrom('primary'),
                cm.gradientTo('primary-container'),
                cm.cornerRadius({ rem: 2 }),
                cm.sp('p', 10),
                cm.shadow({ x: 0, y: 24, blur: 60, color: { rgb: [75, 8, 201], alpha: 0.25 } }),
                cm.textColor('white'),
                cm.overflow('hidden'),
              )}
            >
              <div
                className={cm.cn(
                  cm.position('absolute'),
                  cm.offset('bottom', -20),
                  cm.offset('right', -20),
                  cm.w(72),
                  cm.h(72),
                  cm.bgColor('surface', 10),
                  cm.cornerRadius('full'),
                  cm.blur('3xl'),
                  cm.pointerEvents('none'),
                )}
              ></div>
              <p
                className={cm.cn(
                  cm.textSize({ px: 11 }),
                  cm.fontWeight('black'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('widest'),
                  cm.opacity(80),
                  cm.sp('mb', 3),
                )}
              >
                {t(
                  'landing.preview.eyebrow',
                  { appName: APP_NAME },
                  { defaultValue: 'Today on {{appName}}' },
                )}
              </p>
              <h2
                className={cm.cn(
                  cm.textSize('3xl'),
                  cm.fontWeight('extrabold'),
                  cm.letterSpacing('tight'),
                  cm.lineHeight('tight'),
                  cm.sp('mb', 3),
                )}
              >
                {t(
                  'landing.preview.title',
                  {},
                  { defaultValue: 'Mastering UI/UX Design: From Figma to Framer' },
                )}
              </h2>
              <p className={cm.cn(cm.textColor('white', 85), cm.textSize('sm'), cm.sp('mb', 6))}>
                {t(
                  'landing.preview.subtitle',
                  {},
                  { defaultValue: 'Sarah Dillard · 12 modules · 14h of editorial craft.' },
                )}
              </p>
              <div
                className={cm.cn(
                  cm.display('flex'),
                  cm.alignItems('center'),
                  cm.gap(4),
                  cm.bgColor('surface', 10),
                  cm.backdropBlur('md'),
                  cm.cornerRadius('xl'),
                  cm.sp('px', 5),
                  cm.sp('py', 4),
                )}
              >
                <div
                  className={cm.cn(
                    cm.w(12),
                    cm.h(12),
                    cm.bgColor('surface', 15),
                    cm.cornerRadius('full'),
                    cm.display('flex'),
                    cm.alignItems('center'),
                    cm.justifyContent('center'),
                  )}
                >
                  <span
                    className={cm.cn(cm.iconGlyphFont, cm.textSize('2xl'), cm.textColor('white'))}
                    style={{ fontVariationSettings: "'FILL' 1" }}
                    aria-hidden="true"
                  >
                    play_arrow
                  </span>
                </div>
                <div className={cm.cn(cm.flexFactor(1))}>
                  <p
                    className={cm.cn(
                      cm.textSize('xs'),
                      cm.fontWeight('black'),
                      cm.textTransform('uppercase'),
                      cm.letterSpacing('widest'),
                      cm.opacity(80),
                    )}
                  >
                    {t('landing.preview.lessonLabel', {}, { defaultValue: 'Lesson 03' })}
                  </p>
                  <p
                    className={cm.cn(
                      cm.fontWeight('bold'),
                      cm.textSize('base'),
                      cm.lineHeight('tight'),
                    )}
                  >
                    {t(
                      'landing.preview.lessonTitle',
                      {},
                      { defaultValue: 'Setting your studio palette' },
                    )}
                  </p>
                </div>
                <span
                  className={cm.cn(cm.textSize('sm'), cm.fontWeight('bold'), cm.tabularNumbers)}
                  style={{ fontVariantNumeric: 'tabular-nums' }}
                >
                  08:21
                </span>
              </div>
              <div
                className={cm.cn(
                  cm.sp('mt', 6),
                  cm.display('flex'),
                  cm.alignItems('baseline'),
                  cm.justifyContent('between'),
                )}
              >
                <div>
                  <p
                    className={cm.cn(
                      cm.textSize({ px: 10 }),
                      cm.fontWeight('black'),
                      cm.textTransform('uppercase'),
                      cm.letterSpacing('widest'),
                      cm.opacity(80),
                    )}
                  >
                    {t(
                      'landing.preview.includes',
                      { appName: APP_NAME },
                      { defaultValue: 'Includes a {{appName}} certificate' },
                    )}
                  </p>
                </div>
                <span
                  className={cm.cn(
                    cm.bgColor('secondary-container'),
                    cm.textColor('on-secondary-container'),
                    cm.sp('px', 3),
                    cm.sp('py', 1),
                    cm.textSize({ px: 10 }),
                    cm.fontWeight('black'),
                    cm.textTransform('uppercase'),
                    cm.letterSpacing('widest'),
                    cm.cornerRadius('full'),
                  )}
                >
                  {t('courseTile.badge.bestseller', {}, { defaultValue: 'Bestseller' })}
                </span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Categories */}
      <section className={cm.cn(cm.bgColor('surface-container-low'), cm.sp('py', 20))}>
        <div className={cm.cn(cm.maxW('7xl'), cm.sp('mx', 'auto'), cm.sp('px', 8))}>
          <h2
            className={cm.cn(
              cm.textSize({ px: 11 }),
              cm.fontWeight('black'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.textColor('on-surface-variant'),
              cm.sp('mb', 10),
              cm.textAlign('center'),
            )}
          >
            {t('landing.categories.heading', {}, { defaultValue: 'Explore the archive' })}
          </h2>
          {categoriesReady && categories.length === 0 ? (
            <p
              data-mol-id="categories-empty"
              className={cm.cn(
                cm.textAlign('center'),
                cm.textColor('on-surface-variant'),
                cm.textSize('sm'),
              )}
            >
              {t(
                'landing.categories.empty',
                {},
                { defaultValue: 'Categories will appear once the catalog is populated.' },
              )}
            </p>
          ) : (
            <div
              className={cm.cn(
                cm.display('grid'),
                cm.gridColumns(2),
                cm.when({ from: 'md' }).gridColumns(4),
                cm.when({ from: 'xl' }).gridColumns(8),
                cm.gap(6),
              )}
            >
              {categories.map((c) => (
                <CategoryBubble
                  key={c.name}
                  label={c.name}
                  courseCount={c.courseCount ?? 0}
                  to={`/browse?category=${encodeURIComponent(c.name)}`}
                  emoji={pickCategoryEmoji(c.name)}
                />
              ))}
            </div>
          )}
        </div>
      </section>

      {/* Most popular */}
      <section className={cm.cn(cm.bgColor('background'), cm.sp('py', 24))}>
        <div className={cm.cn(cm.maxW('7xl'), cm.sp('mx', 'auto'), cm.sp('px', 8))}>
          <div
            className={cm.cn(
              cm.display('flex'),
              cm.alignItems('end'),
              cm.justifyContent('between'),
              cm.sp('mb', 12),
              cm.gap(6),
              cm.flexWrap('wrap'),
            )}
          >
            <div>
              <p
                className={cm.cn(
                  cm.textSize({ px: 11 }),
                  cm.fontWeight('black'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('widest'),
                  cm.textColor('on-surface-variant'),
                  cm.sp('mb', 2),
                )}
              >
                {t('landing.popular.eyebrow', {}, { defaultValue: 'Today on the desk' })}
              </p>
              <h2
                className={cm.cn(
                  cm.textSize('3xl'),
                  cm.when({ from: 'md' }).textSize('4xl'),
                  cm.fontWeight('extrabold'),
                  cm.letterSpacing('tight'),
                  cm.textColor('on-surface'),
                  cm.sp('mb', 2),
                )}
              >
                {t('landing.popular.title', {}, { defaultValue: 'Most popular courses' })}
              </h2>
              <p className={cm.cn(cm.textColor('on-surface-variant'))}>
                {t(
                  'landing.popular.subtitle',
                  {},
                  { defaultValue: 'Curated knowledge from our highest-rated instructors.' },
                )}
              </p>
            </div>
            <Link
              to="/browse"
              className={cm.cn(
                cm.textColor('primary'),
                cm.fontWeight('bold'),
                cm.when({ on: 'hover' }).textColor('primary-container'),
                cm.transition('colors'),
                cm.display('flex'),
                cm.alignItems('center'),
                cm.gap(1),
              )}
            >
              {t('common.viewAll', {}, { defaultValue: 'View all' })}
              <span className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))} aria-hidden="true">
                arrow_forward
              </span>
            </Link>
          </div>
          {featuredReady && featured.length === 0 ? (
            <p
              data-mol-id="featured-empty"
              className={cm.cn(
                cm.textAlign('center'),
                cm.textColor('on-surface-variant'),
                cm.textSize('sm'),
                cm.sp('py', 12),
              )}
            >
              {t(
                'landing.popular.empty',
                {},
                { defaultValue: 'New courses arrive regularly. Check back soon.' },
              )}
            </p>
          ) : (
            <div
              className={cm.cn(
                cm.display('grid'),
                cm.gridColumns(1),
                cm.when({ from: 'md' }).gridColumns(2),
                cm.when({ from: 'xl' }).gridColumns(4),
                cm.gap(8),
              )}
            >
              {featured.map((c) => (
                <CourseTile
                  key={c.id}
                  id={c.id}
                  title={c.title}
                  instructor={c.instructor_name ?? `${APP_NAME} instructor`}
                  rating={c.rating_avg ?? 0}
                  reviewCount={c.rating_count ?? 0}
                  priceCents={c.price_cents > 0 ? c.price_cents : undefined}
                  originalPriceCents={c.original_price_cents ?? undefined}
                  imageSeed={c.slug ?? c.id}
                  badge="bestseller"
                />
              ))}
            </div>
          )}
        </div>
      </section>

      {/* Instructors */}
      <section className={cm.cn(cm.bgColor('surface-container-low'), cm.sp('py', 24))}>
        <div className={cm.cn(cm.maxW('7xl'), cm.sp('mx', 'auto'), cm.sp('px', 8))}>
          <div
            className={cm.cn(
              cm.textAlign('center'),
              cm.sp('mb', 16),
              cm.maxW('2xl'),
              cm.sp('mx', 'auto'),
            )}
          >
            <p
              className={cm.cn(
                cm.textSize({ px: 11 }),
                cm.fontWeight('black'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.textColor('on-surface-variant'),
                cm.sp('mb', 3),
              )}
            >
              {t('landing.instructors.eyebrow', {}, { defaultValue: 'The faculty' })}
            </p>
            <h2
              className={cm.cn(
                cm.textSize('3xl'),
                cm.when({ from: 'md' }).textSize('4xl'),
                cm.fontWeight('extrabold'),
                cm.letterSpacing('tight'),
                cm.textColor('on-surface'),
                cm.sp('mb', 3),
              )}
            >
              {t('landing.instructors.title', {}, { defaultValue: 'Learn from the best' })}
            </h2>
            <p className={cm.cn(cm.textColor('on-surface-variant'), cm.textSize('lg'))}>
              {t(
                'landing.instructors.subtitle',
                {},
                {
                  defaultValue:
                    'Our instructors are active professionals, leading archivists, and visionary creators.',
                },
              )}
            </p>
          </div>
          {instructorsReady && instructors.length === 0 ? (
            <p
              data-mol-id="instructors-empty"
              className={cm.cn(
                cm.textAlign('center'),
                cm.textColor('on-surface-variant'),
                cm.textSize('sm'),
                cm.sp('py', 12),
              )}
            >
              {t(
                'landing.instructors.empty',
                {},
                { defaultValue: 'Instructor profiles will appear once the catalog has authors.' },
              )}
            </p>
          ) : (
            <div
              className={cm.cn(
                cm.display('grid'),
                cm.gridColumns(1),
                cm.when({ from: 'md' }).gridColumns(3),
                cm.gap(8),
              )}
            >
              {instructors.map((i) => (
                <InstructorAvatarCard
                  key={i.id}
                  id={i.id}
                  name={i.name}
                  role={i.bio?.split('.')[0] ?? `${APP_NAME} instructor`}
                  avatarSeed={i.id}
                  avgRating={i.average_rating ?? 0}
                  studentCount={i.total_students ?? 0}
                  courseCount={i.total_courses ?? 0}
                />
              ))}
            </div>
          )}
        </div>
      </section>

      {/* Become an instructor banner */}
      <section
        className={cm.cn(cm.maxW('7xl'), cm.sp('mx', 'auto'), cm.sp('px', 8), cm.sp('py', 12))}
      >
        <div
          className={cm.cn(
            cm.gradientDirection('br'),
            cm.gradientFrom('primary'),
            cm.gradientTo('primary-container'),
            cm.cornerRadius({ rem: 2 }),
            cm.sp('p', 12),
            cm.when({ from: 'lg' }).sp('p', 20),
            cm.position('relative'),
            cm.overflow('hidden'),
            cm.display('flex'),
            cm.flexDirection('col'),
            cm.when({ from: 'lg' }).flexDirection('row'),
            cm.alignItems('center'),
            cm.justifyContent('between'),
            cm.gap(12),
            cm.shadow({ x: 0, y: 24, blur: 60, color: { rgb: [75, 8, 201], alpha: 0.25 } }),
          )}
        >
          <div
            className={cm.cn(
              cm.position('absolute'),
              cm.offset('right', -20),
              cm.offset('top', -20),
              cm.w(96),
              cm.h(96),
              cm.bgColor('secondary-container', 20),
              cm.cornerRadius('full'),
              cm.blur('3xl'),
              cm.pointerEvents('none'),
            )}
          ></div>
          <div className={cm.cn(cm.position('relative'), cm.zIndex(10), cm.maxW('xl'))}>
            <p
              className={cm.cn(
                cm.textSize({ px: 11 }),
                cm.fontWeight('black'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.textColor('white', 80),
                cm.sp('mb', 3),
              )}
            >
              {t('landing.teachCta.eyebrow', {}, { defaultValue: 'Become an instructor' })}
            </p>
            <h2
              className={cm.cn(
                cm.textSize('4xl'),
                cm.when({ from: 'lg' }).textSize('5xl'),
                cm.fontWeight('extrabold'),
                cm.textColor('white'),
                cm.letterSpacing('tighter'),
                cm.lineHeight({ ratio: 1.05 }),
                cm.sp('mb', 6),
              )}
            >
              {t(
                'landing.teachCta.title',
                {},
                { defaultValue: 'Share your knowledge with the world.' },
              )}
            </h2>
            <p className={cm.cn(cm.textColor('white', 85), cm.textSize('lg'), cm.sp('mb', 8))}>
              {t(
                'landing.teachCta.subtitle',
                {},
                {
                  defaultValue:
                    'Join our faculty of modern archivists. Teach millions of students globally and build a legacy of enlightenment.',
                },
              )}
            </p>
            <Link
              to="/signup"
              data-mol-id="cta-teach"
              className={cm.cn(
                cm.display('inline-flex'),
                cm.alignItems('center'),
                cm.gap(2),
                cm.bgColor('surface'),
                cm.textColor('primary'),
                cm.sp('px', 8),
                cm.sp('py', 4),
                cm.cornerRadius('xl'),
                cm.fontWeight('bold'),
                cm.shadow('lg'),
                cm.when({ on: 'hover' }).scale({ ratio: 1.02 }),
                cm.when({ on: 'active' }).scale({ ratio: 0.98 }),
                cm.transition('transform'),
              )}
            >
              {t('landing.teachCta.button', {}, { defaultValue: 'Start teaching today' })}
              <span className={cm.cn('material-symbols-outlined')} aria-hidden="true">
                arrow_forward
              </span>
            </Link>
          </div>
          <div
            className={cm.cn(
              cm.position('relative'),
              cm.zIndex(10),
              cm.display('hidden'),
              cm.when({ from: 'lg' }).display('block'),
            )}
          >
            <div
              className={cm.cn(
                cm.w(72),
                cm.h(72),
                cm.cornerRadius('full'),
                cm.bgColor('surface', 10),
                cm.backdropBlur('md'),
                cm.display('flex'),
                cm.alignItems('center'),
                cm.justifyContent('center'),
              )}
            >
              <span
                className={cm.cn(
                  cm.iconGlyphFont,
                  cm.textColor('white'),
                  cm.textSize({ px: 120 }),
                  cm.opacity(90),
                )}
                style={{ fontVariationSettings: "'FILL' 1" }}
                aria-hidden="true"
              >
                workspace_premium
              </span>
            </div>
          </div>
        </div>
      </section>

      <Footer />
    </div>
  )
}

export default Landing
