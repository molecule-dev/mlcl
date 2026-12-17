/**
 * PhoneVerificationSms bond setup
 *
 * Replaces the file `npx mlcl add @molecule/api-phone-verification-sms --inject` generates
 * (same path, same `setupPhoneVerificationSms()` name, so `api/src/bonds/index.ts` keeps
 * working). The generated file bonds the package's default `provider`, which keeps codes in
 * an IN-MEMORY store: every code is lost on restart, and each API instance sees only its own
 * codes. This setup bonds a provider backed by the database store, checks the account password
 * before a verified number is replaced, and refuses a number another account already verified.
 *
 * The SMS itself goes through whatever `@molecule/api-sms` provider is bonded (the
 * `setupSmsTwilio()` file `npx mlcl add @molecule/api-sms-twilio --inject` generates). Call
 * `setupSmsTwilio()` before `setupPhoneVerificationSms()`.
 */

import { findOne } from '@molecule/api-database'
import { t } from '@molecule/api-i18n'
import { setProvider } from '@molecule/api-phone-verification'
import {
  createDatabasePhoneVerificationStore,
  createProvider,
} from '@molecule/api-phone-verification-sms'
import { checkPassword } from '@molecule/api-resource-user'

/**
 * Prefix of the three tables the store reads and writes (`<prefix>_challenges`,
 * `<prefix>_events`, `<prefix>_records`). Create them with the migration in the README.
 */
const TABLE_PREFIX = 'phone_verification'

export function setupPhoneVerificationSms(): void {
  setProvider(
    createProvider({
      store: createDatabasePhoneVerificationStore({ tablePrefix: TABLE_PREFIX }),
      // The pepper for the stored code hashes. Unset, the provider falls back to JWT_SECRET,
      // then to a random per-process value (every pending code dies on restart). Set
      // PHONE_VERIFICATION_SECRET to a long random string.
      hashSecret: process.env.PHONE_VERIFICATION_SECRET,
      // Inputs without a leading + get this country code. Remove it to require full
      // E.164 input (+14155552671) from every user.
      defaultCountryCode: process.env.PHONE_DEFAULT_COUNTRY_CODE,
      // The SMS body is user-facing text: translate it like any other string.
      messageTemplate: ({ code, expiresInMinutes }) =>
        t(
          'phoneVerification.sms.body',
          { code, minutes: expiresInMinutes },
          {
            defaultValue:
              'Your verification code is {{code}}. It expires in {{minutes}} minutes. Do not share it.',
          },
        ),
      // Runs only when the request REPLACES an already-verified number. Without it, anyone
      // holding a stolen session could move the account's phone (and every SMS code after
      // it) to their own number. checkPassword() compares against the user resource's own
      // hash in `usersSecrets` — never compare passwords yourself. An OAuth-only account
      // has no password and answers false: give those users requireTwoFactorOnChange in the
      // UI and check the code here instead.
      verifyReauth: ({ subjectId, currentPassword }) =>
        checkPassword(subjectId, currentPassword ?? ''),
      // Refuse a number another account has already verified, BEFORE an SMS is spent.
      // The verified record lives in the store's own `<prefix>_records` table.
      checkPhoneInUse: async (phone, subjectId) => {
        const owner = await findOne<{ subject_id: string }>(`${TABLE_PREFIX}_records`, [
          { field: 'phone', operator: '=', value: phone },
          { field: 'subject_id', operator: '!=', value: subjectId },
        ])
        return owner !== null
      },
    }),
  )
}
