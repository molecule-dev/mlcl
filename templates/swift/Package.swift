// swift-tools-version: 6.0
import PackageDescription

let molecule: [Target.Dependency] = [
  "MoleculeCore", "MoleculeAuth", "MoleculeUI", "MoleculeFeatures",
].map {
  .product(name: $0, package: "Molecule")
}

let package = Package(
  name: "NativeApp",
  platforms: [.macOS(.v14), .iOS(.v17)],
  dependencies: [.package(path: "Vendor/Molecule")],
  targets: [
    .target(name: "AppModel", dependencies: molecule),
    .executableTarget(name: "NativeApp", dependencies: ["AppModel"] + molecule),
    .testTarget(name: "AppModelTests", dependencies: ["AppModel"] + molecule),
  ]
)
