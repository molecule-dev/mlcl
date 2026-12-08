/**
 * Certificate — owner-only certificate detail page.
 *
 * Reads /api/certificates/course/:courseId. Triggers POST /api/certificates
 * if the course is fully completed but no certificate exists yet (the
 * server-side check requires `enrollment.completed_at`). Download fetches
 * /api/certificates/:id/download as a PDF blob and forces the browser to
 * save it.
 */
import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router'

import { copyTextWithFallback } from '@molecule/app-clipboard'
import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'
import { PromptDialog } from '@molecule/app-ui-react'

import { APP_NAME } from '../branding.js'
import { CertificateBadge } from '../components/CertificateBadge.js'
import { Footer } from '../components/Footer.js'
import { Header } from '../components/Header.js'
import { api } from '../lib/api.js'

interface ServerCertificate {
  id: string
  certificate_number: string
  course_id: string
  course_title: string
  user_id: string
  recipient_name: string
  instructor_name: string
  issued_at: string | null
  download_url: string
}

export function Certificate() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const params = useParams<{ courseId?: string }>()
  const courseId = params.courseId ?? ''

  const [cert, setCert] = useState<ServerCertificate | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [issuing, setIssuing] = useState(false)
  const [linkCopied, setLinkCopied] = useState(false)
  const [shareFallbackOpen, setShareFallbackOpen] = useState(false)
  const [shareLink, setShareLink] = useState('')

  const load = async () => {
    setLoading(true)
    setError(null)
    try {
      const c = await api<ServerCertificate>(`/certificates/course/${courseId}`)
      setCert(c)
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Certificate not found'
      setError(message)
      setCert(null)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    if (courseId) void load()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [courseId])

  const issueCertificate = async () => {
    setIssuing(true)
    setError(null)
    try {
      await api<ServerCertificate>('/certificates', {
        method: 'POST',
        body: { course_id: courseId },
      })
      await load()
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Could not issue certificate'
      setError(message)
    } finally {
      setIssuing(false)
    }
  }

  const downloadPdf = async () => {
    if (!cert) return
    try {
      const url = `/api/certificates/${cert.id}/download`
      const response = await fetch(url, { credentials: 'include' })
      if (!response.ok) {
        const text = await response.text()
        throw new Error(text || 'Download failed')
      }
      const blob = await response.blob()
      const a = document.createElement('a')
      a.href = URL.createObjectURL(blob)
      a.download = `certificate-${cert.certificate_number}.pdf`
      document.body.appendChild(a)
      a.click()
      a.remove()
      URL.revokeObjectURL(a.href)
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Download failed'
      alert(message)
    }
  }

  const copyShareLink = async () => {
    const link = window.location.href
    const copied = await copyTextWithFallback(link)
    if (copied) {
      setLinkCopied(true)
      setTimeout(() => setLinkCopied(false), 2000)
    } else {
      // Clipboard unavailable (insecure context etc.): surface the
      // link in a real dialog so it can be copied manually.
      setShareLink(link)
      setShareFallbackOpen(true)
    }
  }

  return (
    <div
      className={cm.cn(
        cm.minH('screen'),
        cm.display('flex'),
        cm.flexDirection('col'),
        cm.bgColor('background'),
      )}
    >
      <Header />
      <main
        className={cm.cn(
          cm.sp('px', 6),
          cm.sp('py', 12),
          cm.maxW('5xl'),
          cm.sp('mx', 'auto'),
          cm.w('full'),
          cm.flexFactor(1),
        )}
      >
        <div className={cm.cn(cm.sp('mb', 10), cm.textAlign('center'))}>
          <p
            className={cm.cn(
              cm.textSize({ px: 10 }),
              cm.fontWeight('black'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.textColor('on-surface-variant'),
              cm.sp('mb', 3),
            )}
          >
            {t('certificate.eyebrow', {}, { defaultValue: 'Achievement unlocked' })}
          </p>
          <h1
            className={cm.cn(
              cm.textSize('4xl'),
              cm.when({ from: 'md' }).textSize('5xl'),
              cm.fontWeight('extrabold'),
              cm.letterSpacing('tight'),
              cm.textColor('on-surface'),
              cm.sp('mb', 3),
            )}
          >
            {t('certificate.title', {}, { defaultValue: 'Congratulations, scholar.' })}
          </h1>
          <p
            className={cm.cn(
              cm.textColor('on-surface-variant'),
              cm.maxW('xl'),
              cm.sp('mx', 'auto'),
              cm.lineHeight('relaxed'),
            )}
          >
            {t(
              'certificate.body',
              {},
              {
                defaultValue:
                  'Your certificate is signed and ready. Share it with the world or keep it as a reminder of the work it took to earn.',
              },
            )}
          </p>
        </div>

        {loading ? (
          <p
            data-mol-id="certificate-loading"
            className={cm.cn(
              cm.textAlign('center'),
              cm.textColor('on-surface-variant'),
              cm.textSize('sm'),
            )}
          >
            {t('certificate.loading', {}, { defaultValue: 'Loading certificate…' })}
          </p>
        ) : cert ? (
          <>
            <div className={cm.cn(cm.sp('mb', 10))}>
              <CertificateBadge
                recipient={cert.recipient_name}
                courseTitle={cert.course_title}
                completedAt={cert.issued_at ? new Date(cert.issued_at).toLocaleDateString() : '—'}
                certificateId={cert.certificate_number}
                instructor={cert.instructor_name || `${APP_NAME} instructor`}
              />
            </div>

            <div
              className={cm.cn(
                cm.display('flex'),
                cm.flexWrap('wrap'),
                cm.justifyContent('center'),
                cm.gap(4),
                cm.sp('mb', 12),
              )}
            >
              <button
                type="button"
                onClick={downloadPdf}
                data-mol-id="cert-download"
                className={cm.cn(
                  cm.display('inline-flex'),
                  cm.alignItems('center'),
                  cm.gap(2),
                  cm.sp('px', 6),
                  cm.sp('py', 3),
                  cm.cornerRadius('xl'),
                  cm.fontWeight('bold'),
                  cm.textSize('sm'),
                  cm.bgColor('primary-container'),
                  cm.textColor('on-primary'),
                  cm.shadow({ x: 0, y: 8, blur: 24, color: { rgb: [99, 54, 224], alpha: 0.25 } }),
                  cm.when({ on: 'hover' }).bgColor('primary'),
                  cm.when({ on: 'hover' }).translateY(-0.5),
                  cm.transition('all'),
                )}
              >
                <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 18 }))}>download</span>
                {t('certificate.download', {}, { defaultValue: 'Download PDF' })}
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                data-mol-id="cert-print"
                className={cm.cn(
                  cm.display('inline-flex'),
                  cm.alignItems('center'),
                  cm.gap(2),
                  cm.sp('px', 6),
                  cm.sp('py', 3),
                  cm.cornerRadius('xl'),
                  cm.fontWeight('bold'),
                  cm.textSize('sm'),
                  cm.bgColor('surface-container-low'),
                  cm.textColor('on-surface'),
                  cm.when({ on: 'hover' }).bgColor('surface-container-high'),
                  cm.transition('colors'),
                )}
              >
                <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 18 }))}>print</span>
                {t('certificate.print', {}, { defaultValue: 'Print' })}
              </button>
              <button
                type="button"
                onClick={copyShareLink}
                data-mol-id="cert-share-link"
                className={cm.cn(
                  cm.display('inline-flex'),
                  cm.alignItems('center'),
                  cm.gap(2),
                  cm.sp('px', 6),
                  cm.sp('py', 3),
                  cm.cornerRadius('xl'),
                  cm.fontWeight('bold'),
                  cm.textSize('sm'),
                  cm.bgColor('surface-container-low'),
                  cm.textColor('on-surface'),
                  cm.when({ on: 'hover' }).bgColor('surface-container-high'),
                  cm.transition('colors'),
                )}
              >
                <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 18 }))}>link</span>
                {linkCopied
                  ? t('certificate.linkCopied', {}, { defaultValue: 'Link copied!' })
                  : t('certificate.copyLink', {}, { defaultValue: 'Copy share link' })}
              </button>
            </div>
          </>
        ) : (
          <div
            data-mol-id="certificate-missing"
            className={cm.cn(
              cm.bgColor('surface-container-lowest'),
              cm.cornerRadius('2xl'),
              cm.shadow('sm'),
              cm.sp('p', 12),
              cm.textAlign('center'),
              cm.maxW('2xl'),
              cm.sp('mx', 'auto'),
            )}
          >
            <span
              className={cm.cn(
                cm.iconGlyphFont,
                cm.textSize('5xl'),
                cm.textColor('on-surface-variant'),
                cm.sp('mb', 3),
              )}
            >
              workspace_premium
            </span>
            <p
              className={cm.cn(
                cm.textSize('lg'),
                cm.fontWeight('bold'),
                cm.textColor('on-surface'),
                cm.sp('mb', 2),
              )}
            >
              {t(
                'certificate.missingTitle',
                {},
                { defaultValue: 'No certificate yet for this course' },
              )}
            </p>
            <p
              className={cm.cn(
                cm.textColor('on-surface-variant'),
                cm.textSize('sm'),
                cm.sp('mb', 6),
              )}
            >
              {error ??
                t(
                  'certificate.missingBody',
                  {},
                  {
                    defaultValue: 'Complete every lesson in this course to issue your certificate.',
                  },
                )}
            </p>
            <div
              className={cm.cn(
                cm.display('flex'),
                cm.flexWrap('wrap'),
                cm.justifyContent('center'),
                cm.gap(3),
              )}
            >
              <button
                type="button"
                onClick={issueCertificate}
                disabled={issuing}
                data-mol-id="cert-issue"
                className={cm.cn(
                  cm.display('inline-flex'),
                  cm.alignItems('center'),
                  cm.gap(2),
                  cm.sp('px', 5),
                  cm.sp('py', 2.5),
                  cm.cornerRadius('xl'),
                  cm.fontWeight('bold'),
                  cm.textSize('sm'),
                  cm.bgColor('primary-container'),
                  cm.textColor('on-primary'),
                  cm.when({ on: 'hover' }).bgColor('primary'),
                  cm.when({ on: 'disabled' }).opacity(50),
                  cm.when({ on: 'disabled' }).cursor('not-allowed'),
                  cm.transition('colors'),
                )}
              >
                {issuing
                  ? t('certificate.issuing', {}, { defaultValue: 'Checking eligibility…' })
                  : t('certificate.tryIssue', {}, { defaultValue: 'Try issuing certificate' })}
              </button>
              <Link
                to="/my-learning"
                className={cm.cn(
                  cm.display('inline-flex'),
                  cm.alignItems('center'),
                  cm.gap(2),
                  cm.sp('px', 5),
                  cm.sp('py', 2.5),
                  cm.cornerRadius('xl'),
                  cm.fontWeight('bold'),
                  cm.textSize('sm'),
                  cm.bgColor('surface-container-low'),
                  cm.textColor('on-surface'),
                  cm.when({ on: 'hover' }).bgColor('surface-container-high'),
                  cm.transition('colors'),
                )}
              >
                {t('certificate.backToLearning', {}, { defaultValue: 'Back to My Learning' })}
              </Link>
            </div>
          </div>
        )}
      </main>
      <PromptDialog
        open={shareFallbackOpen}
        onClose={() => setShareFallbackOpen(false)}
        title={t('certificate.copyPrompt', {}, { defaultValue: 'Copy this link:' })}
        initialValue={shareLink}
        confirmLabel={t('certificate.copy', {}, { defaultValue: 'Copy' })}
        inputMolId="cert-share-link-input"
        confirmMolId="cert-share-link-confirm"
        cancelMolId="cert-share-link-cancel"
        onSubmit={async (value) => {
          // Resolving closes the dialog; a rejection keeps it open so the
          // link can be selected and copied manually.
          const copied = await copyTextWithFallback(value)
          if (!copied) {
            throw new Error('clipboard copy failed')
          }
          setLinkCopied(true)
          setTimeout(() => setLinkCopied(false), 2000)
        }}
      />
      <Footer />
    </div>
  )
}

export default Certificate
