import AppModel
import MoleculeAuth
import MoleculeCore
import MoleculeUI

#if canImport(SwiftUI)
  import SwiftUI

  @main
  struct NativeApp: App {
    private let model = try? Account.model(baseURL: Account.endpoint())

    var body: some Scene {
      WindowGroup {
        if let model {
          MoleculeAccountView(model: model)
            .moleculeTheme(
              light: AppBonds.theme, dark: AppBonds.theme == .glass ? .glassDark : .dark)
        } else {
          Text(
            t(
              "app.invalidEndpoint",
              defaultValue: "Check MOLECULE_API_URL. Use HTTPS or a local API."))
        }
      }
    }
  }
#else
  @main
  enum NativeApp {
    static func main() async throws {
      let model = Account.model(baseURL: try Account.endpoint())
      if try await model.restore() == nil {
        print(t("app.signedOut", defaultValue: "Signed out"))
      } else {
        print(t("app.signedIn", defaultValue: "Signed in"))
      }
    }
  }
#endif
