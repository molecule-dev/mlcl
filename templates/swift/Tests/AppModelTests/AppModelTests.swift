import AppModel
import Foundation
import MoleculeAuth
import MoleculeCore
import XCTest

final class AppModelTests: XCTestCase {
  #if os(Linux)
    @MainActor func testCredentialProtection() async throws {
      let endpoint = try Account.endpoint(environment: [:])
      let name = UUID().uuidString
      let value = Data(UUID().uuidString.utf8)
      for environment in [[:], ["MOLECULE_STORAGE_KEY": "invalid"]] {
        let session = AppBonds.credentials(baseURL: endpoint, environment: environment)
        try await session.write(value, for: name)
        let disk = try await AppBonds.storage.read(name)
        XCTAssertNil(disk)
      }
      let key = Data((0..<32).map { _ in UInt8.random(in: .min ... .max) })
      let config = ["MOLECULE_STORAGE_KEY": key.base64EncodedString()]
      let first = AppBonds.credentials(baseURL: endpoint, environment: config)
      try await first.write(value, for: name)
      let encrypted = try await AppBonds.storage.read(name)
      XCTAssertNotNil(encrypted)
      XCTAssertNotEqual(encrypted, value)
      let next = AppBonds.credentials(baseURL: endpoint, environment: config)
      let restored = try await next.read(name)
      XCTAssertEqual(restored, value)
      try await next.write(nil, for: name)
    }
  #endif

  func testEndpoint() throws {
    XCTAssertEqual(
      try Account.endpoint(environment: [:]).absoluteString, "http://127.0.0.1:4000/api")
    let remote = "https://example.org/api"
    XCTAssertEqual(
      try Account.endpoint(environment: ["MOLECULE_API_URL": remote]).absoluteString, remote)
    for value in ["file:///tmp/api", "https://name@example.org/api", "http://example.org/api", ""] {
      XCTAssertThrowsError(try Account.endpoint(environment: ["MOLECULE_API_URL": value]))
    }
  }

  @MainActor
  func testSelectedProviders() async throws {
    let value = UUID().uuidString
    let previous = await AppBonds.state.getState()
    await AppBonds.state.setState(value)
    let selected = await AppBonds.state.getState()
    XCTAssertEqual(selected, value)
    await AppBonds.state.setState(previous)

    let payload = Data(value.utf8)
    try await AppBonds.storage.write(payload, for: value)
    let stored = try await AppBonds.storage.read(value)
    try await AppBonds.storage.write(nil, for: value)
    let cleared = try await AppBonds.storage.read(value)
    XCTAssertEqual(stored, payload)
    XCTAssertNil(cleared)

    let glass = AppBonds.packages.contains("@molecule/app-theme-css-variables-liquid-glass")
    XCTAssertEqual(AppBonds.theme, glass ? .glass : MoleculeTheme())
  }

  @MainActor
  func testFreshAccount() async throws {
    let model = Account.model(
      baseURL: try Account.endpoint(environment: [:]), storage: MemoryStorage())
    let user = await model.user
    XCTAssertNil(user)
  }
}

#if canImport(SwiftUI)
  import SwiftUI
  import MoleculeUI

  extension AppModelTests {
    @MainActor
    func testAccountScene() throws {
      let model = Account.model(baseURL: try Account.endpoint(environment: [:]))
      let scene = MoleculeAccountView(model: model)
      _ = scene.body.environment(\.moleculeTheme, AppBonds.theme)
    }
  }
#endif
