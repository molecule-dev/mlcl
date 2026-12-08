import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

function ReportsPageHeader() {
  const cm = getClassMap()
  const { t } = useTranslation()

  // The browser's print dialog saves the report as a PDF ("Save as PDF").
  const handleExportPdf = () => window.print()

  return (
    <header
      className={cm.cn(
        cm.flex({ direction: 'col', justify: 'between', align: 'start', gap: 'lg' }),
        cm.when({ from: 'md' }).flexDirection('row'),
        cm.when({ from: 'md' }).alignItems('end'),
      )}
      data-mol-id="content-header"
    >
      <div>
        <h1
          className={cm.cn(
            cm.textSize('4xl'),
            cm.sp('mb', 2),
            cm.fontWeight('extrabold'),
            cm.fontFamily('headline'),
            cm.letterSpacing('tight'),
            cm.textColor('on-surface'),
          )}
          data-mol-id="page-title"
        >
          {t('reportsPageHeader.title', {}, { defaultValue: 'Financial Reports' })}
        </h1>
        <p
          className={cm.cn(
            cm.maxW('lg'),
            cm.textColor('on-surface-variant'),
            cm.fontFamily('body'),
          )}
          data-mol-id="page-subtitle"
        >
          {t(
            'reportsPageHeader.subtitle',
            {},
            {
              defaultValue:
                'Curated insights into your wealth trajectory and spending habits. High-resolution data for precise decision making.',
            },
          )}
        </p>
      </div>
      <button
        className={cm.cn(
          cm.flex({ align: 'center', gap: 'sm' }),
          cm.sp('px', 6),
          cm.sp('py', 3),
          cm.fontWeight('bold'),
          cm.gradientDirection('br'),
          cm.gradientFrom('primary'),
          cm.gradientTo('primary-container'),
          cm.textColor('white'),
          cm.cornerRadius('xl'),
          cm.shadow('lg'),
          cm.shadowColor('primary', 20),
          cm.when({ on: 'hover' }).scale({ ratio: 1.02 }),
          cm.when({ on: 'active' }).scale(95),
          cm.transition('all'),
        )}
        data-mol-id="export-pdf-btn"
        onClick={handleExportPdf}
      >
        <span className={cm.cn('material-symbols-outlined')}>picture_as_pdf</span>
        {t('reportsPageHeader.exportPdf', {}, { defaultValue: 'Export PDF' })}
      </button>
    </header>
  )
}
export default ReportsPageHeader
export { ReportsPageHeader }
