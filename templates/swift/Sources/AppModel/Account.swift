import Foundation
import MoleculeAuth
import MoleculeCore

/// Application entry point shared by the SwiftUI scene and headless tests.
public enum Account {
  public enum ConfigurationError: Error { case invalidEndpoint }

  public static func endpoint(environment: [String: String] = ProcessInfo.processInfo.environment)
    throws -> URL
  {
    let value = environment["MOLECULE_API_URL"] ?? "http://127.0.0.1:4000/api"
    guard let url = URL(string: value),
      let host = url.host, !host.isEmpty,
      url.scheme == "https"
        || (url.scheme == "http" && ["localhost", "127.0.0.1", "[::1]"].contains(host)),
      url.user == nil, url.password == nil, url.fragment == nil, url.query == nil
    else { throw ConfigurationError.invalidEndpoint }
    return url
  }

  public static func model(
    baseURL: URL, storage: (any Storage)? = nil, mode: SessionMode = .cookie
  ) -> AuthViewModel {
    AuthViewModel(
      baseURL: baseURL, storage: storage ?? AppBonds.credentials(baseURL: baseURL), mode: mode)
  }
}
