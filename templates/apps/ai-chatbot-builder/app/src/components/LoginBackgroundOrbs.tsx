import { getClassMap } from '@molecule/app-ui'

function LoginBackgroundOrbs() {
  const cm = getClassMap()
  return (
    <>
      {/* Background Decorative Orbs (The "Neural Nodes") */}
      <div
        className={cm.cn(
          cm.roundedFull,
          cm.position('absolute'),
          cm.offset('top', { percent: -10 }),
          cm.offset('left', { percent: -10 }),
          cm.w({ rem: 40 }),
          cm.h({ rem: 40 }),
          cm.bgColor('primary'),
          'neural-orb',
        )}
      ></div>
      <div
        className={cm.cn(
          cm.roundedFull,
          cm.position('absolute'),
          cm.offset('bottom', { percent: -10 }),
          cm.offset('right', { percent: -10 }),
          cm.w({ rem: 35 }),
          cm.h({ rem: 35 }),
          cm.bgColor('tertiary-container'),
          'neural-orb',
        )}
      ></div>
      <div
        className={cm.cn(
          cm.roundedFull,
          cm.position('absolute'),
          cm.offset('top', '1/2'),
          cm.offset('left', '1/2'),
          cm.translateX('-1/2'),
          cm.translateY('-1/2'),
          cm.w({ rem: 50 }),
          cm.h({ rem: 50 }),
          cm.bgColor('secondary-container'),
          'neural-orb',
        )}
      ></div>
    </>
  )
}
export default LoginBackgroundOrbs
export { LoginBackgroundOrbs }
