import { getClassMap } from '@molecule/app-ui'

function LoginDecorations() {
  const cm = getClassMap()
  return (
    <>
      {/* Decoration element */}
      <div
        className={cm.cn(
          cm.roundedFull,
          cm.w('1/3'),
          cm.h('1/3'),
          cm.position('fixed'),
          cm.offset('top', 0),
          cm.offset('right', 0),
          cm.zIndex(-10),
          cm.bgColor('primary', 5),
          cm.blur({ px: 120 }),
          cm.translateX('1/2'),
          cm.translateY('-1/2'),
        )}
      ></div>
      <div
        className={cm.cn(
          cm.roundedFull,
          cm.w('1/4'),
          cm.h('1/4'),
          cm.position('fixed'),
          cm.offset('bottom', 0),
          cm.offset('left', 0),
          cm.zIndex(-10),
          cm.bgColor('secondary', 5),
          cm.blur({ px: 100 }),
          cm.translateX('-1/3'),
          cm.translateY('1/3'),
        )}
      ></div>
    </>
  )
}
export default LoginDecorations
export { LoginDecorations }
