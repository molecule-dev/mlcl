import { Flags } from '@oclif/core'
export { recoverSession as requireAuth } from '../lib/platform-login.js'

export const projectFlag = Flags.string({
  char: 'p',
  description: 'molecule.dev project id',
  required: true,
})
