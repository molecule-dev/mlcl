/**
 * Runtime facts missing from the React Native declarations pinned in registry.json.
 * Recheck the setup files and its sdks/.hermesversion on upgrades.
 *
 * Compile this model as ambient `var` declarations so that TypeScript sees each value
 * through bare names and `globalThis` (including its aliases `window` and `self`).
 */
export const reactNativeRuntimeGlobals = [
  // react-native@0.79.6 Libraries/Core/setUpGlobals.js:18–35.
  ['window', 'typeof globalThis'],
  ['self', 'typeof globalThis'],
  ['process', '{ env: Record<string, string | undefined> }'],

  // Metro src/ModuleGraph/worker/JsFileWrapping.js:111–119 receives a global argument;
  // metro-runtime src/polyfills/require.js:285–292 supplies the global object.
  ['global', 'typeof globalThis'],

  // react-native@0.79.6 Libraries/Core/setUpNavigator.js:15–22.
  ['navigator', '{ readonly product: string }'],

  // react-native@0.79.6 Libraries/Core/setUpPerformance.js:14–30.
  [
    'performance',
    '{ now(): number; mark(name: string): void; measure(name: string, startMark?: string, endMark?: string): void }',
  ],

  // react-native@0.79.6 Libraries/Core/setUpTimers.js:29–34, 87–92.
  ['queueMicrotask', '(callback: () => void) => void'],

  // Hermes bundled with React Native 0.79.6, 7f9a871eefeb2c3852365ee80f0b6733ec12ac3b.
  // https://github.com/facebook/hermes/blob/7f9a871eefeb2c3852365ee80f0b6733ec12ac3b/lib/VM/JSLib/GlobalObject.cpp#L620-L621
  // https://github.com/facebook/hermes/blob/7f9a871eefeb2c3852365ee80f0b6733ec12ac3b/lib/VM/JSLib/TextEncoder.cpp#L32-L62
  [
    'TextEncoder',
    `{ new (): {
      readonly encoding: 'utf-8'
      encode(input?: string): Uint8Array
      encodeInto(input: string, output: Uint8Array): { read: number; written: number }
    } }`,
  ],
]
  .map(([name, type]) => `declare var ${name}: ${type}`)
  .join('\n')
