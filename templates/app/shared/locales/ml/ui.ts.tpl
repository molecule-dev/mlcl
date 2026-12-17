/**
 * Malayalam translations.
 */

import { brandText } from '../brand.js'
import type { UiTranslations } from '../types.js'

export const ui = {
  ...brandText,
  'auth.sessionUnavailable': 'നിങ്ങളുടെ സെഷൻ സ്ഥിരീകരിക്കാനായില്ല.',
  'about.visitWebsite': 'ഞങ്ങളുടെ വെബ്‌സൈറ്റ് സന്ദർശിക്കുക →',
  'notFound.title': 'പേജ് കണ്ടെത്തിയില്ല',

  // Common
  'common.loading': 'ലോഡ് ചെയ്യുന്നു...',
  'common.saving': 'സേവ് ചെയ്യുന്നു...',
  'common.close': 'അടയ്ക്കുക',
  'common.goBack': 'തിരികെ പോകുക',
  'common.skipToContent': 'ഉള്ളടക്കത്തിലേക്ക് പോകുക',
  'common.submit': 'സമര്‍പ്പിക്കുക',
  'common.continue': 'തുടരുക',
  'common.cancel': 'റദ്ദാക്കുക',
  'common.retry': 'വീണ്ടും ശ്രമിക്കുക',

  // Auth - Login
  'auth.login.email': 'ഇമെയില്‍',
  'auth.login.password': 'പാസ്‌വേഡ്',
  'auth.login.twoFactor': 'ടു-ഫാക്ടര്‍ ടോക്കണ്‍ (പ്രവര്‍ത്തനക്ഷമമെങ്കില്‍)',
  'auth.login.signUp': 'സൈന്‍ അപ്പ് ചെയ്യുക',
  'auth.login.loggingIn': 'ലോഗിന്‍ ചെയ്യുന്നു...',
  'auth.login.logIn': 'ലോഗിന്‍ ചെയ്യുക',
  'auth.login.forgotPassword': 'പാസ്‌വേഡ് മറന്നോ?',

  // Auth - Signup
  'auth.signup.email': 'ഇമെയില്‍ (ആവശ്യമാണ്)',
  'auth.signup.password': 'പാസ്‌വേഡ് (ആവശ്യമാണ്)',
  'auth.signup.name': 'നിങ്ങളുടെ പേര്',
  'auth.signup.signingUp': 'സൈന്‍ അപ്പ് ചെയ്യുന്നു...',
  'auth.signup.signUp': 'സൈന്‍ അപ്പ് ചെയ്യുക',

  // Auth - Forgot Password
  'auth.forgotPassword.success':
    'ആ ഇമെയിലില്‍ ഒരു അക്കൗണ്ട് ഉണ്ടെങ്കില്‍, പാസ്‌വേഡ് റീസെറ്റ് ലിങ്ക് അയച്ചിട്ടുണ്ട്.',
  'auth.forgotPassword.email': 'ഇമെയില്‍',
  'auth.forgotPassword.submitting': 'സമര്‍പ്പിക്കുന്നു...',

  // Auth - Reset Password
  'auth.resetPassword.email': 'ഇമെയില്‍',
  'auth.resetPassword.token': 'പാസ്‌വേഡ് റീസെറ്റ് ടോക്കണ്‍',
  'auth.resetPassword.newPassword': 'പുതിയ പാസ്‌വേഡ് നല്‍കുക',
  'auth.resetPassword.twoFactor': 'ടു-ഫാക്ടര്‍ ടോക്കണ്‍ (പ്രവര്‍ത്തനക്ഷമമെങ്കില്‍)',
  'auth.resetPassword.loggingIn': 'ലോഗിന്‍ ചെയ്യുന്നു...',
  'auth.resetPassword.submit': 'പാസ്‌വേഡ് സെറ്റ് ചെയ്ത് ലോഗിന്‍ ചെയ്യുക',

  // Home
  'home.greeting': 'ഹലോ, ',
  'home.world': 'ലോകം',

  // Settings
  'settings.account': 'അക്കൗണ്ട്',
  'settings.email': 'ഇമെയില്‍',
  'settings.authentication': 'പ്രാമാണീകരണം',
  'settings.changePassword': 'പാസ്‌വേഡ് മാറ്റുക',
  'settings.twoFactor': 'ടു-ഫാക്ടര്‍ പ്രാമാണീകരണം',
  'settings.notifications': 'അറിയിപ്പുകള്‍',
  'settings.pushNotifications': 'പുഷ് അറിയിപ്പുകള്‍',
  'settings.billing': 'ബില്ലിംഗ്',
  'settings.plan': 'പ്ലാന്‍: ',
  'settings.upgrade': 'അപ്‌ഗ്രേഡ് ചെയ്യുക',
  'settings.devices': 'ഉപകരണങ്ങള്‍',
  'settings.noDevices': 'ഉപകരണങ്ങള്‍ ഒന്നും കണ്ടെത്തിയില്ല',
  'settings.thisDevice': 'ഈ ഉപകരണം',
  'settings.platform': 'പ്ലാറ്റ്‌ഫോം',
  'settings.browser': 'ബ്രൗസര്‍',
  'settings.network': 'നെറ്റ്‌വര്‍ക്ക്',
  'settings.online': 'ഓണ്‍ലൈന്‍',
  'settings.offline': 'ഓഫ്‌ലൈന്‍',
  'settings.unknown': 'അജ്ഞാതം',
  'settings.logOut': 'ലോഗ് ഔട്ട്',
  'userMenu.logOut': 'ലോഗ് ഔട്ട്',
  'settings.deleteAccount': 'അക്കൗണ്ട് ഇല്ലാതാക്കുക',
  'settings.changePasswordModal.title': 'പാസ്‌വേഡ് മാറ്റുക',
  'settings.changePasswordModal.error': 'പാസ്‌വേഡ് മാറ്റുന്നതില്‍ പരാജയപ്പെട്ടു.',
  'settings.changePasswordModal.currentPassword': 'നിലവിലെ പാസ്‌വേഡ്',
  'settings.changePasswordModal.newPassword': 'പുതിയ പാസ്‌വേഡ്',
  'settings.changePasswordModal.changing': 'മാറ്റുന്നു...',
  'settings.deleteAccountModal.title': 'അക്കൗണ്ട് ഇല്ലാതാക്കുക',
  'settings.deleteAccountModal.warning':
    'ഈ പ്രവര്‍ത്തനം പഴയപടിയാക്കാനാവില്ല. സ്ഥിരീകരിക്കാന്‍ നിങ്ങളുടെ പാസ്‌വേഡ് നല്‍കുക.',
  'settings.deleteAccountModal.password': 'പാസ്‌വേഡ്',
  'settings.deleteAccountModal.deleting': 'ഇല്ലാതാക്കുന്നു...',
  'settings.changePasswordModal.submit': 'പാസ്‌വേഡ് മാറ്റുക',
  'settings.deleteAccountModal.submit': 'അക്കൗണ്ട് ഇല്ലാതാക്കുക',
  'settings.failedToUpdateEmail': 'ഇമെയിൽ അപ്ഡേറ്റ് ചെയ്യുന്നതിൽ പരാജയപ്പെട്ടു.',
  'settings.failedToDeleteAccount': 'അക്കൗണ്ട് ഇല്ലാതാക്കുന്നതിൽ പരാജയപ്പെട്ടു.',
  'settings.toggleTwoFactor': 'ടു-ഫാക്ടർ ഓതന്റിക്കേഷൻ ടോഗിൾ ചെയ്യുക',
  'settings.togglePushNotifications': 'പുഷ് നോട്ടിഫിക്കേഷനുകൾ ടോഗിൾ ചെയ്യുക',

  // Footer
  'footer.about': '{{appName}}-നെ കുറിച്ച്',
  'footer.privacyPolicy': 'സ്വകാര്യതാ നയം',
  'footer.termsOfService': 'സേവന നിബന്ധനകള്‍',
  'footer.language': 'ഭാഷ',

  // OAuth
  'oauth.orContinueWith': 'അല്ലെങ്കില്‍ ഇതുപയോഗിച്ച് തുടരുക',
  'oauth.continueWith': '{{provider}} ഉപയോഗിച്ച് തുടരുക',
  'oauth.github': 'GitHub',
  'oauth.google': 'Google',
  'oauth.gitlab': 'GitLab',
  'oauth.twitter': 'Twitter',

  // Theme
  'theme.toggle': 'തീം മാറ്റുക',

  // User Menu
  'userMenu.open': 'ഉപയോക്തൃ മെനു തുറക്കുക',

  // Plan Updated
  'planUpdated.message': 'നിങ്ങളുടെ പ്ലാന്‍ അപ്‌ഡേറ്റ് ചെയ്തു.',
  'planUpdated.thankYou': 'നന്ദി!',
  'planUpdated.returnHome': 'ഹോമിലേക്ക് മടങ്ങുക',

  // PWA
  'pwa.updateAvailable': 'പുതിയ പതിപ്പ് ലഭ്യമാണ്!',
  'pwa.update': 'അപ്ഡേറ്റ്',
  'pwa.updating': 'അപ്ഡേറ്റ് ചെയ്യുന്നു...',

  // User API errors
  'user.error.badRequest': 'മോശം അഭ്യർത്ഥന.',
  'user.error.notFound': 'കണ്ടെത്തിയില്ല.',
  'user.error.failedToCreateSession': 'സെഷൻ സൃഷ്‌ടിക്കുന്നതിൽ പരാജയപ്പെട്ടു.',
  'user.error.usernameRequired': 'ഉപയോക്തൃനാമം ആവശ്യമാണ്.',
  'user.error.passwordRequired': 'പാസ്‌വേഡ് ആവശ്യമാണ്.',
  'user.error.emailInvalid': 'ഇമെയിൽ അസാധുവാണ്.',
  'user.error.usernameUnavailable': 'ഉപയോക്തൃനാമം ലഭ്യമല്ല.',
  'user.error.emailAlreadyRegistered': 'ഇമെയിൽ ഇതിനകം രജിസ്റ്റർ ചെയ്തിട്ടുണ്ട്.',
  'user.error.failedToHashPassword': 'പാസ്‌വേഡ് ഹാഷ് ചെയ്യുന്നതിൽ പരാജയപ്പെട്ടു.',
  'user.error.invalidCredentials': 'അസാധുവായ ക്രെഡൻഷ്യലുകൾ.',
  'user.error.invalidTwoFactorToken': 'അസാധുവായ ടു-ഫാക്ടർ ടോക്കൺ.',
  'user.error.twoFactorVerificationUnavailable': 'ടു-ഫാക്ടർ സ്ഥിരീകരണം ലഭ്യമല്ല.',
  'user.error.loginFailed': 'ലോഗിൻ പരാജയപ്പെട്ടു.',
  'user.error.usernameCannotBeEmpty': 'ഉപയോക്തൃനാമം ശൂന്യമാകരുത്.',
  'user.error.failedToUpdateUser': 'ഉപയോക്താവിനെ അപ്‌ഡേറ്റ് ചെയ്യുന്നതിൽ പരാജയപ്പെട്ടു.',
  'user.error.failedToDeleteUser': 'ഉപയോക്താവിനെ ഇല്ലാതാക്കുന്നതിൽ പരാജയപ്പെട്ടു.',
  'user.error.failedToReadUser': 'ഉപയോക്താവിനെ വായിക്കുന്നതിൽ പരാജയപ്പെട്ടു.',
  'user.error.emailRequired': 'ഇമെയിൽ ആവശ്യമാണ്.',
  'user.error.failedToProcessPasswordReset':
    'പാസ്‌വേഡ് റീസെറ്റ് പ്രോസസ്സ് ചെയ്യുന്നതിൽ പരാജയപ്പെട്ടു.',
  'user.error.newPasswordRequired': 'പുതിയ പാസ്‌വേഡ് ആവശ്യമാണ്.',
  'user.error.currentPasswordRequired': 'നിലവിലെ പാസ്‌വേഡ് ആവശ്യമാണ്.',
  'user.error.currentPasswordIncorrect': 'നിലവിലെ പാസ്‌വേഡ് തെറ്റാണ്.',
  'user.error.failedToUpdatePassword': 'പാസ്‌വേഡ് അപ്‌ഡേറ്റ് ചെയ്യുന്നതിൽ പരാജയപ്പെട്ടു.',
  'user.error.planKeyRequired': 'planKey ആവശ്യമാണ്.',
  'user.error.invalidPlan': 'അസാധുവായ പ്ലാൻ.',
  'user.error.failedToUpdateSubscription': 'സബ്‌സ്‌ക്രിപ്ഷൻ അപ്‌ഡേറ്റ് ചെയ്യുന്നതിൽ പരാജയപ്പെട്ടു.',
  'user.error.failedToUpdatePlan': 'പ്ലാൻ അപ്‌ഡേറ്റ് ചെയ്യുന്നതിൽ പരാജയപ്പെട്ടു.',
  'user.error.twoFactorNotAvailable': 'ടു-ഫാക്ടർ ഓതന്റിക്കേഷൻ ലഭ്യമല്ല.',
  'user.error.tokenRequired': 'ടോക്കൺ ആവശ്യമാണ്.',
  'user.error.noPendingTwoFactorSetup':
    'തീർപ്പാകാത്ത ടു-ഫാക്ടർ സെറ്റപ്പ് ഇല്ല. ആദ്യം "setup" ആക്ഷൻ ഉപയോഗിച്ച് വിളിക്കുക.',
  'user.error.invalidToken': 'അസാധുവായ ടോക്കൺ.',
  'user.error.twoFactorNotEnabled': 'ടു-ഫാക്ടർ സജീവമല്ല.',
  'user.error.invalidAction':
    'അസാധുവായ ആക്ഷൻ. "setup", "enable", അല്ലെങ്കിൽ "disable" ഉപയോഗിക്കുക.',
  'user.error.twoFactorOperationFailed': 'ടു-ഫാക്ടർ ഓപ്പറേഷൻ പരാജയപ്പെട്ടു.',
  'user.error.oauthServerNotConfigured': 'OAuth സെർവർ "{{server}}" കോൺഫിഗർ ചെയ്തിട്ടില്ല.',
  'user.error.oauthVerificationFailed': 'OAuth സ്ഥിരീകരണം പരാജയപ്പെട്ടു.',
  'user.error.failedToCreateUser': 'ഉപയോക്താവിനെ സൃഷ്‌ടിക്കുന്നതിൽ പരാജയപ്പെട്ടു.',
  'user.error.oauthLoginFailed': 'OAuth ലോഗിൻ പരാജയപ്പെട്ടു.',

  // Auth client errors
  'auth.error.requestFailed': 'അഭ്യർത്ഥന പരാജയപ്പെട്ടു',
  'auth.error.loginFailed': 'ലോഗിൻ പരാജയപ്പെട്ടു',
  'auth.error.registrationFailed': 'രജിസ്‌ട്രേഷൻ പരാജയപ്പെട്ടു',
  'auth.error.noRefreshToken': 'റിഫ്രഷ് ടോക്കൺ ലഭ്യമല്ല',

  // Form validation
  'forms.required': 'ഈ ഫീൽഡ് ആവശ്യമാണ്',
  'forms.min': 'മൂല്യം കുറഞ്ഞത് {{min}} ആയിരിക്കണം',
  'forms.max': 'മൂല്യം പരമാവധി {{max}} ആയിരിക്കണം',
  'forms.minLength': 'കുറഞ്ഞത് {{minLength}} അക്ഷരങ്ങൾ ഉണ്ടായിരിക്കണം',
  'forms.maxLength': 'പരമാവധി {{maxLength}} അക്ഷരങ്ങൾ ഉണ്ടായിരിക്കണം',
  'forms.invalidFormat': 'അസാധുവായ ഫോർമാറ്റ്',
  'forms.invalidEmail': 'അസാധുവായ ഇമെയിൽ വിലാസം',
  'forms.invalidUrl': 'അസാധുവായ URL',
  'forms.invalidValue': 'അസാധുവായ മൂല്യം',

  // HTTP client errors
  'http.error.requestFailed': 'സ്റ്റാറ്റസ് {{status}} ഉള്ള അഭ്യർത്ഥന പരാജയപ്പെട്ടു.',
  'http.error.networkError': 'നെറ്റ്‌വർക്ക് പിശക്.',

  // Routing errors
  'routing.error.missingParam': '"{{pattern}}" പാതയ്ക്ക് "{{name}}" പാരാമീറ്റർ കാണുന്നില്ല',
  'routing.error.routeNotFound': '"{{name}}" റൂട്ട് കണ്ടെത്തിയില്ല',
  'routing.error.useMoleculeRouterOutsideProvider':
    'useMoleculeRouter ഒരു MoleculeRouterProvider-നുള്ളിൽ ഉപയോഗിക്കണം',

  // Push notification errors
  'push.error.notSupported': 'പുഷ് അറിയിപ്പുകൾ പിന്തുണയ്ക്കുന്നില്ല',
  'push.error.permissionNotGranted': 'അറിയിപ്പ് അനുമതി നൽകിയിട്ടില്ല',

  // Utility errors
  'error.networkError': 'നെറ്റ്‌വർക്ക് പിശക്. നിങ്ങളുടെ കണക്ഷൻ പരിശോധിക്കുക.',
  'error.timeout': 'അഭ്യർത്ഥന സമയപരിധി കഴിഞ്ഞു. വീണ്ടും ശ്രമിക്കുക.',
  'error.unauthorized': 'ഈ പ്രവർത്തനം നടത്താൻ നിങ്ങൾക്ക് അധികാരമില്ല.',
  'error.forbidden': 'പ്രവേശനം നിഷേധിച്ചു.',
  'error.notFound': 'റിസോഴ്‌സ് കണ്ടെത്തിയില്ല.',
  'error.validationError': 'നിങ്ങളുടെ ഇൻപുട്ട് പരിശോധിച്ച് വീണ്ടും ശ്രമിക്കുക.',
  'error.serverError': 'സെർവർ പിശക്. പിന്നീട് വീണ്ടും ശ്രമിക്കുക.',
  'error.unknown': 'ഒരു അപ്രതീക്ഷിത പിശക് സംഭവിച്ചു.',

  // AI conversation errors
  'conversation.error.messageRequired': 'message ആവശ്യമാണ്',
  'conversation.error.aiNotConfigured': 'AI പ്രൊവൈഡർ കോൺഫിഗർ ചെയ്തിട്ടില്ല',
  'conversation.error.unknownAiError': 'അജ്ഞാത AI പിശക്',
  'conversation.error.notFound': 'സംഭാഷണം കണ്ടെത്തിയില്ല',
  'conversation.error.streamError': 'AI സ്ട്രീമിംഗ് പിശക്',

  // Resource errors
  'resource.error.unknownError': 'അജ്ഞാത പിശക്.',
  'resource.error.unableToCreate': '{{name}} സൃഷ്‌ടിക്കാൻ കഴിയുന്നില്ല.',
  'resource.error.unableToUpdate': '{{name}} അപ്‌ഡേറ്റ് ചെയ്യാൻ കഴിയുന്നില്ല.',
  'resource.error.unableToDelete': '{{name}} ഇല്ലാതാക്കാൻ കഴിയുന്നില്ല.',
  'resource.error.notFound': 'കണ്ടെത്തിയില്ല.',
  'resource.error.badRequest': 'മോശം അഭ്യർത്ഥന.',
  'resource.error.unauthorized': 'അനധികൃതം.',

  // Project errors
  'project.error.nameAndTypeRequired': 'name, projectType എന്നിവ ആവശ്യമാണ്',
  'project.error.notFound': 'കണ്ടെത്തിയില്ല',

  // Device errors
  'device.error.unauthorized': 'അനധികൃതം.',
  'device.error.badRequest': 'മോശം അഭ്യർത്ഥന.',
  'device.error.notFound': 'കണ്ടെത്തിയില്ല.',

  // Code sandbox errors
  'codeSandbox.docker.error.readFailed': '{{path}} വായിക്കുന്നത് പരാജയപ്പെട്ടു: {{error}}',
  'codeSandbox.docker.error.writeFailed': '{{path}} എഴുതുന്നത് പരാജയപ്പെട്ടു: {{error}}',
  'codeSandbox.docker.error.deleteFailed': '{{path}} ഇല്ലാതാക്കുന്നത് പരാജയപ്പെട്ടു: {{error}}',
  'codeSandbox.docker.error.apiError': 'Docker API {{method}} {{path}}: {{status}} {{error}}',

  // Payment errors
  'user.payment.providerRequired': 'പേയ്‌മെന്റ് പ്രൊവൈഡർ ആവശ്യമാണ്.',
  'user.payment.subscriptionIdRequired': 'subscriptionId ആവശ്യമാണ്.',
  'user.payment.receiptAndPlanRequired': 'receipt, planKey എന്നിവ ആവശ്യമാണ്.',
  'user.payment.verificationNotConfigured':
    '{{provider}}-ന് പേയ്‌മെന്റ് സ്ഥിരീകരണം കോൺഫിഗർ ചെയ്തിട്ടില്ല.',
  'user.payment.invalidPlan': 'അസാധുവായ പ്ലാൻ.',
  'user.payment.verificationFailed': 'സബ്‌സ്‌ക്രിപ്ഷൻ സ്ഥിരീകരിക്കുന്നതിൽ പരാജയപ്പെട്ടു.',
  'user.payment.unknownPlan': 'അജ്ഞാത പ്ലാൻ.',
  'user.payment.invalidWebhookEvent': 'അസാധുവായ വെബ്‌ഹുക്ക് ഇവന്റ്.',
{{#feature two-factor}}
  'settings.twoFactorOn': 'ഓൺ',
  'settings.twoFactorEnable': 'പ്രാപ്തമാക്കുക',
  'settings.twoFactorDisable': 'പ്രവർത്തനരഹിതമാക്കുക',
  'settings.twoFactorEnableTitle': 'രണ്ട്-ഘടക പ്രാമാണീകരണം പ്രാപ്തമാക്കുക',
  'settings.twoFactorDisableTitle': 'ടു-ഫാക്ടർ പ്രാമാണീകരണം പ്രവർത്തനരഹിതമാക്കുക',
  'settings.twoFactorScan':
    'നിങ്ങളുടെ ഓതന്റിക്കേറ്റർ ആപ്പ് ഉപയോഗിച്ച് ഈ QR കോഡ് സ്കാൻ ചെയ്യുക, തുടർന്ന് 6 അക്ക കോഡ് നൽകുക.',
  'settings.twoFactorQrAlt': 'ടു-ഫാക്ടർ QR കോഡ്',
  'settings.twoFactorCode': 'പ്രാമാണീകരണ കോഡ്',
  'settings.twoFactorVerify': 'പരിശോധിച്ചുറപ്പിക്കുക, പ്രാപ്തമാക്കുക',
  'settings.twoFactorInvalidCode': 'കോഡ് അസാധുവാണ്',
  'settings.twoFactorUnavailable': 'ഈ ആപ്പിന് ടു-ഫാക്ടർ പ്രാമാണീകരണം ലഭ്യമല്ല.',
  'settings.twoFactorPassword': 'നിലവിലെ പാസ്വേഡ്',
  'settings.currentPasswordRequired': 'നിങ്ങളുടെ നിലവിലെ പാസ്‌വേഡ് നൽകുക.',
  'settings.continue': 'തുടരുക',
  'settings.twoFactorRecoveryCodesTitle': 'വീണ്ടെടുക്കൽ കോഡുകൾ',
  'settings.twoFactorRecoveryCodes':
    'ഈ വീണ്ടെടുക്കൽ കോഡുകൾ എവിടെയെങ്കിലും സുരക്ഷിതമായി സൂക്ഷിക്കുക. ഓരോ കോഡും ഒരിക്കൽ ഉപയോഗിക്കാം.',
  'settings.done': 'ചെയ്തുകഴിഞ്ഞു',
{{/feature}}
{{#feature billing}}
  'settings.billing.upgradeTitle': 'നിങ്ങളുടെ പ്ലാൻ അപ്‌ഗ്രേഡ് ചെയ്യുക',
  'settings.billing.subscribe': 'സബ്സ്ക്രൈബ് ചെയ്യുക',
  'settings.billing.checkoutFailed': 'ചെക്ക്ഔട്ട് ആരംഭിക്കാൻ കഴിഞ്ഞില്ല.',
  'settings.billing.cancel': 'റദ്ദാക്കുക',
  'settings.billing.cancelConfirm': 'നിങ്ങളുടെ സബ്‌സ്‌ക്രിപ്‌ഷൻ റദ്ദാക്കണോ?',
  'settings.billing.cancelFailed': 'റദ്ദാക്കാൻ കഴിഞ്ഞില്ല.',
{{/feature}}
{{#feature payments}}
  'planUpdated.verifyFailed': 'നിങ്ങളുടെ പേയ്‌മെന്റ് ഞങ്ങൾക്ക് ഇതുവരെ സ്ഥിരീകരിക്കാൻ കഴിഞ്ഞില്ല.',
  'planUpdated.retry': 'വീണ്ടും ശ്രമിക്കുക',
{{/feature}}
} satisfies UiTranslations
