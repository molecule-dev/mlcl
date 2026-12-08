import { getClassMap } from '@molecule/app-ui'

function LoginBackground() {
  const cm = getClassMap()
  return (
    <div className={cm.fv315d7cc2}>
      <div
        className={cm.cn(
          cm.roundedFull,
          cm.position('absolute'),
          cm.offset('top', { percent: -12 }),
          cm.offset('left', { percent: -8 }),
          cm.w({ percent: 40 }),
          cm.h({ percent: 40 }),
          cm.bgColor('border', 40),
          cm.blur({ px: 100 }),
        )}
      ></div>
      <div
        className={cm.cn(
          cm.roundedFull,
          cm.position('absolute'),
          cm.offset('top', { percent: 35 }),
          cm.offset('right', { percent: -5 }),
          cm.w({ percent: 35 }),
          cm.h({ percent: 35 }),
          cm.bgColor('border-secondary', 30),
          cm.blur({ px: 90 }),
        )}
      ></div>
      <div
        className={cm.cn(
          cm.roundedFull,
          cm.position('absolute'),
          cm.offset('bottom', { percent: -8 }),
          cm.offset('right', { percent: 10 }),
          cm.w({ percent: 38 }),
          cm.h({ percent: 38 }),
          cm.bgColor('primary-fixed', 15),
          cm.blur({ px: 110 }),
        )}
      ></div>
    </div>
  )
}

export default LoginBackground
export { LoginBackground }
