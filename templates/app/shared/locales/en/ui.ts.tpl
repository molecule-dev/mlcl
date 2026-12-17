/** English translations. */

import { brandText } from '../brand.js'
import type { UiTranslations } from '../types.js'

export const ui = {
  ...brandText,
{{#feature auth}}
  'auth.sessionUnavailable': 'Could not confirm your session.',
{{/feature}}
  'about.visitWebsite': 'Visit our website →',
  'notFound.title': 'Page not found',

  // Common
  'common.loading': 'Loading...',
  'common.saving': 'Saving...',
  'common.close': 'Close',
  'common.goBack': 'Go back',
  'common.skipToContent': 'Skip to content',
  'common.submit': 'Submit',
  'common.continue': 'Continue',
  'common.cancel': 'Cancel',
  'common.retry': 'Retry',

{{#feature auth}}
  // Auth - Login
  'auth.login.email': 'Email',
  'auth.login.password': 'Password',
{{#feature two-factor}}
  'auth.login.twoFactor': 'Two-Factor Token (If enabled)',
{{/feature}}
  'auth.login.signUp': 'Sign up',
  'auth.login.loggingIn': 'Logging in...',
  'auth.login.logIn': 'Log in',
{{#feature emails}}
  'auth.login.forgotPassword': 'Forgot password?',
{{/feature}}

  // Auth - Signup
  'auth.signup.email': 'Email (Required)',
  'auth.signup.password': 'Password (Required)',
  'auth.signup.name': 'Your name',
  'auth.signup.signingUp': 'Signing up...',
  'auth.signup.signUp': 'Sign up',
{{#feature emails}}

  // Auth - Forgot Password
  'auth.forgotPassword.success':
    'If an account with that email exists, a password reset link has been sent.',
  'auth.forgotPassword.email': 'Email',
  'auth.forgotPassword.submitting': 'Submitting...',

  // Auth - Reset Password
  'auth.resetPassword.email': 'Email',
  'auth.resetPassword.token': 'Password Reset Token',
  'auth.resetPassword.newPassword': 'Enter New Password',
  'auth.resetPassword.twoFactor': 'Two-Factor Token (If enabled)',
  'auth.resetPassword.loggingIn': 'Logging in...',
  'auth.resetPassword.submit': 'Set password & log in',
{{/feature}}
{{/feature}}

  // Home
  'home.greeting': 'Hello, ',
  'home.world': 'World',
{{#feature auth}}
  'userMenu.logOut': 'Log out',
  'userMenu.open': 'Open user menu',
{{/feature}}
  'theme.toggle': 'Toggle theme',

{{#feature settings}}
  // Settings
  'settings.account': 'Account',
  'settings.email': 'Email',
  'settings.authentication': 'Authentication',
  'settings.changePassword': 'Change password',
{{#feature two-factor}}
  'settings.twoFactor': 'Two-factor authentication',
  'settings.toggleTwoFactor': 'Toggle two-factor authentication',
{{/feature}}
{{#feature push}}
  'settings.notifications': 'Notifications',
  'settings.pushNotifications': 'Push notifications',
  'settings.togglePushNotifications': 'Toggle push notifications',
{{/feature}}
{{#feature billing}}
  'settings.billing': 'Billing',
  'settings.plan': 'Plan: ',
  'settings.upgrade': 'Upgrade',
{{/feature}}
{{#feature devices}}
  'settings.devices': 'Devices',
  'settings.noDevices': 'No devices found',
  'settings.thisDevice': 'This Device',
  'settings.platform': 'Platform',
  'settings.browser': 'Browser',
  'settings.network': 'Network',
  'settings.online': 'Online',
  'settings.offline': 'Offline',
  'settings.unknown': 'Unknown',
{{/feature}}
  'settings.logOut': 'Log out',
  'settings.deleteAccount': 'Delete account',
  'settings.changePasswordModal.title': 'Change Password',
  'settings.changePasswordModal.error': 'Failed to change password.',
  'settings.changePasswordModal.currentPassword': 'Current Password',
  'settings.changePasswordModal.newPassword': 'New Password',
  'settings.changePasswordModal.changing': 'Changing...',
  'settings.deleteAccountModal.title': 'Delete Account',
  'settings.deleteAccountModal.warning':
    'This action cannot be undone. Please enter your password to confirm.',
  'settings.deleteAccountModal.password': 'Password',
  'settings.deleteAccountModal.deleting': 'Deleting...',
  'settings.changePasswordModal.submit': 'Change password',
  'settings.deleteAccountModal.submit': 'Delete account',
  'settings.failedToUpdateEmail': 'Failed to update email.',
  'settings.failedToDeleteAccount': 'Failed to delete account.',
{{/feature}}

{{#feature footer}}
  // Footer
  'footer.about': 'About {{appName}}',
  'footer.privacyPolicy': 'Privacy Policy',
  'footer.termsOfService': 'Terms of Service',
  'footer.language': 'Language',
{{/feature}}

{{#feature oauth}}
  // OAuth
  'oauth.orContinueWith': 'Or continue with',
  'oauth.continueWith': 'Continue with {{provider}}',
  'oauth.github': 'GitHub',
  'oauth.google': 'Google',
  'oauth.gitlab': 'GitLab',
  'oauth.twitter': 'Twitter',
{{/feature}}

{{#feature payments}}
  // Plan Updated
  'planUpdated.message': 'Your plan has been updated.',
  'planUpdated.thankYou': 'Thank you!',
  'planUpdated.returnHome': 'Return home',
{{/feature}}

{{#feature auth}}
  // User API errors
  'user.error.badRequest': 'Bad request.',
  'user.error.notFound': 'Not found.',
  'user.error.failedToCreateSession': 'Failed to create session.',
  'user.error.usernameRequired': 'Username is required.',
  'user.error.passwordRequired': 'Password is required.',
  'user.error.emailInvalid': 'Email is invalid.',
  'user.error.usernameUnavailable': 'Username is unavailable.',
  'user.error.emailAlreadyRegistered': 'Email is already registered.',
  'user.error.failedToHashPassword': 'Failed to hash password.',
  'user.error.invalidCredentials': 'Invalid credentials.',
  'user.error.loginFailed': 'Login failed.',
  'user.error.usernameCannotBeEmpty': 'Username cannot be empty.',
  'user.error.failedToUpdateUser': 'Failed to update user.',
  'user.error.failedToDeleteUser': 'Failed to delete user.',
  'user.error.failedToReadUser': 'Failed to read user.',
  'user.error.emailRequired': 'Email is required.',
  'user.error.newPasswordRequired': 'New password is required.',
  'user.error.currentPasswordRequired': 'Current password is required.',
  'user.error.currentPasswordIncorrect': 'Current password is incorrect.',
  'user.error.failedToUpdatePassword': 'Failed to update password.',
  'user.error.failedToCreateUser': 'Failed to create user.',
{{#feature emails}}
  'user.error.failedToProcessPasswordReset': 'Failed to process password reset.',
{{/feature}}
{{#feature two-factor}}
  'user.error.invalidTwoFactorToken': 'Invalid two-factor token.',
  'user.error.twoFactorVerificationUnavailable': 'Two-factor verification unavailable.',
  'user.error.twoFactorNotAvailable': 'Two-factor authentication is not available.',
  'user.error.tokenRequired': 'Token is required.',
  'user.error.noPendingTwoFactorSetup':
    'No pending two-factor setup. Call with action "setup" first.',
  'user.error.invalidToken': 'Invalid token.',
  'user.error.twoFactorNotEnabled': 'Two-factor is not enabled.',
  'user.error.invalidAction': 'Invalid action. Use "setup", "enable", or "disable".',
  'user.error.twoFactorOperationFailed': 'Two-factor operation failed.',
{{/feature}}
{{#feature oauth}}
  'user.error.oauthServerNotConfigured': 'OAuth server "{{server}}" is not configured.',
  'user.error.oauthVerificationFailed': 'OAuth verification failed.',
  'user.error.oauthLoginFailed': 'OAuth login failed.',
{{/feature}}
{{#feature payments}}
  'user.error.planKeyRequired': 'planKey is required.',
  'user.error.invalidPlan': 'Invalid plan.',
  'user.error.failedToUpdateSubscription': 'Failed to update subscription.',
  'user.error.failedToUpdatePlan': 'Failed to update plan.',
  'user.payment.providerRequired': 'Payment provider is required.',
  'user.payment.subscriptionIdRequired': 'subscriptionId is required.',
  'user.payment.receiptAndPlanRequired': 'receipt and planKey are required.',
  'user.payment.verificationNotConfigured':
    'Payment verification is not configured for {{provider}}.',
  'user.payment.invalidPlan': 'Invalid plan for {{provider}}.',
  'user.payment.verificationFailed': 'Payment verification failed for {{provider}}.',
  'user.payment.unknownPlan': 'Unknown plan.',
  'user.payment.invalidWebhookEvent': 'Invalid webhook event.',
{{/feature}}

  // Auth client errors
  'auth.error.requestFailed': 'Request failed',
  'auth.error.loginFailed': 'Login failed',
  'auth.error.registrationFailed': 'Registration failed',
  'auth.error.noRefreshToken': 'No refresh token available',
{{/feature}}

  // Form validation
  'forms.required': 'This field is required',
  'forms.min': 'Value must be at least {{min}}',
  'forms.max': 'Value must be at most {{max}}',
  'forms.minLength': 'Must be at least {{minLength}} characters',
  'forms.maxLength': 'Must be at most {{maxLength}} characters',
  'forms.invalidFormat': 'Invalid format',
  'forms.invalidEmail': 'Invalid email address',
  'forms.invalidUrl': 'Invalid URL',
  'forms.invalidValue': 'Invalid value',

  // HTTP client errors
  'http.error.requestFailed': 'Request failed with status {{status}}.',
  'http.error.networkError': 'Network error.',

  // Routing errors
  'routing.error.missingParam': 'Missing param "{{name}}" for path "{{pattern}}"',
  'routing.error.routeNotFound': 'Route "{{name}}" not found',
  'routing.error.useMoleculeRouterOutsideProvider':
    'useMoleculeRouter must be used within a MoleculeRouterProvider',

{{#feature push-client}}
  // Push notification errors
  'push.error.notSupported': 'Push notifications not supported',
  'push.error.permissionNotGranted': 'Notification permission not granted',
{{/feature}}

  // Utility errors
  'error.networkError': 'Network error. Please check your connection.',
  'error.timeout': 'Request timed out. Please try again.',
  'error.unauthorized': 'You are not authorized to perform this action.',
  'error.forbidden': 'Access denied.',
  'error.notFound': 'Resource not found.',
  'error.validationError': 'Please check your input and try again.',
  'error.serverError': 'Server error. Please try again later.',
  'error.unknown': 'An unexpected error occurred.',

  // Resource errors
  'resource.error.unknownError': 'Unknown error.',
  'resource.error.unableToCreate': 'Unable to create {{name}}.',
  'resource.error.unableToUpdate': 'Unable to update {{name}}.',
  'resource.error.unableToDelete': 'Unable to delete {{name}}.',
  'resource.error.notFound': 'Not found.',
  'resource.error.badRequest': 'Bad request.',
  'resource.error.unauthorized': 'Unauthorized.',
{{#feature devices}}
  // Device errors
  'device.error.unauthorized': 'Unauthorized.',
  'device.error.badRequest': 'Bad request.',
  'device.error.notFound': 'Not found.',
{{/feature}}
{{#feature two-factor}}
  'settings.twoFactorOn': 'On',
  'settings.twoFactorEnable': 'Enable',
  'settings.twoFactorDisable': 'Disable',
  'settings.twoFactorEnableTitle': 'Enable two-factor authentication',
  'settings.twoFactorDisableTitle': 'Disable two-factor authentication',
  'settings.twoFactorScan':
    'Scan this QR code with your authenticator app, then enter the 6-digit code.',
  'settings.twoFactorQrAlt': 'Two-factor QR code',
  'settings.twoFactorCode': 'Authentication code',
  'settings.twoFactorVerify': 'Verify & enable',
  'settings.twoFactorInvalidCode': 'Invalid code',
  'settings.twoFactorUnavailable': 'Two-factor authentication is not available for this app.',
  'settings.twoFactorPassword': 'Current password',
  'settings.currentPasswordRequired': 'Enter your current password.',
  'settings.continue': 'Continue',
  'settings.twoFactorRecoveryCodesTitle': 'Recovery codes',
  'settings.twoFactorRecoveryCodes':
    'Save these recovery codes somewhere safe. Each code can be used once.',
  'settings.done': 'Done',
{{/feature}}
{{#feature billing}}
  'settings.billing.upgradeTitle': 'Upgrade your plan',
  'settings.billing.subscribe': 'Subscribe',
  'settings.billing.checkoutFailed': 'Could not start checkout.',
  'settings.billing.cancel': 'Cancel',
  'settings.billing.cancelConfirm': 'Cancel your subscription?',
  'settings.billing.cancelFailed': 'Could not cancel.',
{{/feature}}
{{#feature payments}}
  'planUpdated.verifyFailed': 'We could not confirm your payment yet.',
  'planUpdated.retry': 'Try again',
{{/feature}}
} satisfies UiTranslations
