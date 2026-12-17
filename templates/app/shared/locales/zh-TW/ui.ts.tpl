/**
 * Traditional Chinese translations.
 */

import { brandText } from '../brand.js'
import type { UiTranslations } from '../types.js'

export const ui = {
  ...brandText,
  'auth.sessionUnavailable': '無法確認您的工作階段。',
  'about.visitWebsite': '瀏覽我們的網站 →',
  'notFound.title': '找不到頁面',

  // Common
  'common.loading': '載入中...',
  'common.saving': '儲存中...',
  'common.close': '關閉',
  'common.goBack': '返回',
  'common.skipToContent': '跳至內容',
  'common.submit': '提交',
  'common.continue': '繼續',
  'common.cancel': '取消',
  'common.retry': '再試一次',

  // Auth - Login
  'auth.login.email': '電子郵件',
  'auth.login.password': '密碼',
  'auth.login.twoFactor': '雙重驗證碼（若已啟用）',
  'auth.login.signUp': '註冊',
  'auth.login.loggingIn': '登入中...',
  'auth.login.logIn': '登入',
  'auth.login.forgotPassword': '忘記密碼？',

  // Auth - Signup
  'auth.signup.email': '電子郵件（必填）',
  'auth.signup.password': '密碼（必填）',
  'auth.signup.name': '您的姓名',
  'auth.signup.signingUp': '註冊中...',
  'auth.signup.signUp': '註冊',

  // Auth - Forgot Password
  'auth.forgotPassword.success': '若該電子郵件地址有對應帳號，密碼重設連結已發送。',
  'auth.forgotPassword.email': '電子郵件',
  'auth.forgotPassword.submitting': '提交中...',

  // Auth - Reset Password
  'auth.resetPassword.email': '電子郵件',
  'auth.resetPassword.token': '密碼重設權杖',
  'auth.resetPassword.newPassword': '輸入新密碼',
  'auth.resetPassword.twoFactor': '雙重驗證碼（若已啟用）',
  'auth.resetPassword.loggingIn': '登入中...',
  'auth.resetPassword.submit': '設定密碼並登入',

  // Home
  'home.greeting': '您好，',
  'home.world': '世界',

  // Settings
  'settings.account': '帳號',
  'settings.email': '電子郵件',
  'settings.authentication': '身份驗證',
  'settings.changePassword': '變更密碼',
  'settings.twoFactor': '雙重驗證',
  'settings.notifications': '通知',
  'settings.pushNotifications': '推播通知',
  'settings.billing': '帳單',
  'settings.plan': '方案：',
  'settings.upgrade': '升級',
  'settings.devices': '裝置',
  'settings.noDevices': '未找到裝置',
  'settings.thisDevice': '此裝置',
  'settings.platform': '平台',
  'settings.browser': '瀏覽器',
  'settings.network': '網路',
  'settings.online': '線上',
  'settings.offline': '離線',
  'settings.unknown': '未知',
  'settings.logOut': '登出',
  'userMenu.logOut': '登出',
  'settings.deleteAccount': '刪除帳號',
  'settings.changePasswordModal.title': '變更密碼',
  'settings.changePasswordModal.error': '密碼變更失敗。',
  'settings.changePasswordModal.currentPassword': '目前密碼',
  'settings.changePasswordModal.newPassword': '新密碼',
  'settings.changePasswordModal.changing': '變更中...',
  'settings.deleteAccountModal.title': '刪除帳號',
  'settings.deleteAccountModal.warning': '此操作無法復原。請輸入您的密碼以確認。',
  'settings.deleteAccountModal.password': '密碼',
  'settings.deleteAccountModal.deleting': '刪除中...',
  'settings.changePasswordModal.submit': '變更密碼',
  'settings.deleteAccountModal.submit': '刪除帳號',
  'settings.failedToUpdateEmail': '更新電子郵件失敗。',
  'settings.failedToDeleteAccount': '刪除帳戶失敗。',
  'settings.toggleTwoFactor': '切換雙因素驗證',
  'settings.togglePushNotifications': '切換推播通知',

  // Footer
  'footer.about': '關於 {{appName}}',
  'footer.privacyPolicy': '隱私權政策',
  'footer.termsOfService': '服務條款',
  'footer.language': '語言',

  // OAuth
  'oauth.orContinueWith': '或透過以下方式繼續',
  'oauth.continueWith': '透過 {{provider}} 繼續',
  'oauth.github': 'GitHub',
  'oauth.google': 'Google',
  'oauth.gitlab': 'GitLab',
  'oauth.twitter': 'Twitter',

  // Theme
  'theme.toggle': '切換主題',

  // User Menu
  'userMenu.open': '開啟使用者選單',

  // Plan Updated
  'planUpdated.message': '您的方案已更新。',
  'planUpdated.thankYou': '謝謝您！',
  'planUpdated.returnHome': '返回首頁',

  // PWA
  'pwa.updateAvailable': '新版本可用！',
  'pwa.update': '更新',
  'pwa.updating': '正在更新...',

  // User API errors
  'user.error.badRequest': '錯誤的請求。',
  'user.error.notFound': '找不到。',
  'user.error.failedToCreateSession': '建立工作階段失敗。',
  'user.error.usernameRequired': '使用者名稱為必填。',
  'user.error.passwordRequired': '密碼為必填。',
  'user.error.emailInvalid': '電子郵件無效。',
  'user.error.usernameUnavailable': '使用者名稱不可用。',
  'user.error.emailAlreadyRegistered': '該電子郵件已註冊。',
  'user.error.failedToHashPassword': '密碼雜湊處理失敗。',
  'user.error.invalidCredentials': '憑證無效。',
  'user.error.invalidTwoFactorToken': '雙重驗證權杖無效。',
  'user.error.twoFactorVerificationUnavailable': '雙重驗證不可用。',
  'user.error.loginFailed': '登入失敗。',
  'user.error.usernameCannotBeEmpty': '使用者名稱不能為空。',
  'user.error.failedToUpdateUser': '更新使用者失敗。',
  'user.error.failedToDeleteUser': '刪除使用者失敗。',
  'user.error.failedToReadUser': '讀取使用者失敗。',
  'user.error.emailRequired': '電子郵件為必填。',
  'user.error.failedToProcessPasswordReset': '密碼重設處理失敗。',
  'user.error.newPasswordRequired': '新密碼為必填。',
  'user.error.currentPasswordRequired': '目前密碼為必填。',
  'user.error.currentPasswordIncorrect': '目前密碼不正確。',
  'user.error.failedToUpdatePassword': '更新密碼失敗。',
  'user.error.planKeyRequired': 'planKey 為必填。',
  'user.error.invalidPlan': '無效的方案。',
  'user.error.failedToUpdateSubscription': '更新訂閱失敗。',
  'user.error.failedToUpdatePlan': '更新方案失敗。',
  'user.error.twoFactorNotAvailable': '雙重驗證不可用。',
  'user.error.tokenRequired': '權杖為必填。',
  'user.error.noPendingTwoFactorSetup': '沒有待處理的雙重驗證設定。請先呼叫 "setup" 操作。',
  'user.error.invalidToken': '無效的權杖。',
  'user.error.twoFactorNotEnabled': '雙重驗證未啟用。',
  'user.error.invalidAction': '無效的操作。請使用 "setup"、"enable" 或 "disable"。',
  'user.error.twoFactorOperationFailed': '雙重驗證操作失敗。',
  'user.error.oauthServerNotConfigured': 'OAuth 伺服器 "{{server}}" 未設定。',
  'user.error.oauthVerificationFailed': 'OAuth 驗證失敗。',
  'user.error.failedToCreateUser': '建立使用者失敗。',
  'user.error.oauthLoginFailed': 'OAuth 登入失敗。',

  // Auth client errors
  'auth.error.requestFailed': '請求失敗',
  'auth.error.loginFailed': '登入失敗',
  'auth.error.registrationFailed': '註冊失敗',
  'auth.error.noRefreshToken': '無可用的重新整理權杖',

  // Form validation
  'forms.required': '此欄位為必填',
  'forms.min': '值必須至少為 {{min}}',
  'forms.max': '值必須最多為 {{max}}',
  'forms.minLength': '至少需要 {{minLength}} 個字元',
  'forms.maxLength': '最多允許 {{maxLength}} 個字元',
  'forms.invalidFormat': '格式無效',
  'forms.invalidEmail': '電子郵件地址無效',
  'forms.invalidUrl': 'URL 無效',
  'forms.invalidValue': '值無效',

  // HTTP client errors
  'http.error.requestFailed': '請求失敗，狀態碼 {{status}}。',
  'http.error.networkError': '網路錯誤。',

  // Routing errors
  'routing.error.missingParam': '路徑 "{{pattern}}" 缺少參數 "{{name}}"',
  'routing.error.routeNotFound': '找不到路由 "{{name}}"',
  'routing.error.useMoleculeRouterOutsideProvider':
    'useMoleculeRouter 必須在 MoleculeRouterProvider 內部使用',

  // Push notification errors
  'push.error.notSupported': '不支援推播通知',
  'push.error.permissionNotGranted': '未授予通知權限',

  // Utility errors
  'error.networkError': '網路錯誤。請檢查您的連線。',
  'error.timeout': '請求逾時。請重試。',
  'error.unauthorized': '您無權執行此操作。',
  'error.forbidden': '存取被拒絕。',
  'error.notFound': '找不到資源。',
  'error.validationError': '請檢查您的輸入並重試。',
  'error.serverError': '伺服器錯誤。請稍後重試。',
  'error.unknown': '發生意外錯誤。',

  // AI conversation errors
  'conversation.error.messageRequired': '需要 message',
  'conversation.error.aiNotConfigured': 'AI 提供者未設定',
  'conversation.error.unknownAiError': '未知的 AI 錯誤',
  'conversation.error.notFound': '找不到對話',
  'conversation.error.streamError': 'AI 串流錯誤',

  // Resource errors
  'resource.error.unknownError': '未知錯誤。',
  'resource.error.unableToCreate': '無法建立 {{name}}。',
  'resource.error.unableToUpdate': '無法更新 {{name}}。',
  'resource.error.unableToDelete': '無法刪除 {{name}}。',
  'resource.error.notFound': '找不到。',
  'resource.error.badRequest': '錯誤的請求。',
  'resource.error.unauthorized': '未授權。',

  // Project errors
  'project.error.nameAndTypeRequired': '需要 name 和 projectType',
  'project.error.notFound': '找不到',

  // Device errors
  'device.error.unauthorized': '未授權。',
  'device.error.badRequest': '錯誤的請求。',
  'device.error.notFound': '未找到。',

  // Code sandbox errors
  'codeSandbox.docker.error.readFailed': '讀取 {{path}} 失敗: {{error}}',
  'codeSandbox.docker.error.writeFailed': '寫入 {{path}} 失敗: {{error}}',
  'codeSandbox.docker.error.deleteFailed': '刪除 {{path}} 失敗: {{error}}',
  'codeSandbox.docker.error.apiError': 'Docker API {{method}} {{path}}：{{status}} {{error}}',

  // Payment errors
  'user.payment.providerRequired': '需要付款提供商。',
  'user.payment.subscriptionIdRequired': '需要 subscriptionId。',
  'user.payment.receiptAndPlanRequired': '需要 receipt 和 planKey。',
  'user.payment.verificationNotConfigured': '{{provider}} 的付款驗證未設定。',
  'user.payment.invalidPlan': '無效的方案。',
  'user.payment.verificationFailed': '訂閱驗證失敗。',
  'user.payment.unknownPlan': '未知的方案。',
  'user.payment.invalidWebhookEvent': '無效的 Webhook 事件。',
{{#feature two-factor}}
  'settings.twoFactorOn': '已開啟',
  'settings.twoFactorEnable': '使能夠',
  'settings.twoFactorDisable': '停用',
  'settings.twoFactorEnableTitle': '啟用雙重認證',
  'settings.twoFactorDisableTitle': '禁用雙重認證',
  'settings.twoFactorScan': '使用您的身份驗證器應用程式掃描此二維碼，然後輸入 6 位數代碼。',
  'settings.twoFactorQrAlt': '雙因素二維碼',
  'settings.twoFactorCode': '驗證碼',
  'settings.twoFactorVerify': '驗證並啟用',
  'settings.twoFactorInvalidCode': '無效代碼',
  'settings.twoFactorUnavailable': '此應用程式不支援雙重身份驗證。',
  'settings.twoFactorPassword': '目前密碼',
  'settings.currentPasswordRequired': '請輸入您目前的密碼。',
  'settings.continue': '繼續',
  'settings.twoFactorRecoveryCodesTitle': '恢復程式碼',
  'settings.twoFactorRecoveryCodes': '請將這些恢復代碼保存在安全的地方。每個代碼只能使用一次。',
  'settings.done': '完畢',
{{/feature}}
{{#feature billing}}
  'settings.billing.upgradeTitle': '升級您的套餐',
  'settings.billing.subscribe': '訂閱',
  'settings.billing.checkoutFailed': '無法開始結帳。',
  'settings.billing.cancel': '取消',
  'settings.billing.cancelConfirm': '取消訂閱？',
  'settings.billing.cancelFailed': '無法取消。',
{{/feature}}
{{#feature payments}}
  'planUpdated.verifyFailed': '我們目前還無法確認您的付款。',
  'planUpdated.retry': '再試一次',
{{/feature}}
} satisfies UiTranslations
