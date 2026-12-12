name: {{PROJECT_NAME}}
publish_to: none
version: 0.1.0+1
environment:
  sdk: ^3.14.0
dependencies:
  material_ui: 1.13.0
  flutter:
    sdk: flutter
  molecule_core: 0.1.0
  molecule_auth: 0.1.0
  molecule_device: 0.1.0
  molecule_features:
    git:
      url: https://github.com/molecule-dev/molecule.git
      ref: {{MOLECULE_SHA}}
      path: flutter/packages/molecule_features
  molecule_providers:
    git:
      url: https://github.com/molecule-dev/molecule.git
      ref: {{MOLECULE_SHA}}
      path: flutter/packages/molecule_providers
  molecule_ui:
    git:
      url: https://github.com/molecule-dev/molecule.git
      ref: {{MOLECULE_SHA}}
      path: flutter/packages/molecule_ui
dev_dependencies:
  file_picker_platform_interface: 4.5.0
  flutter_test:
    sdk: flutter
flutter:
  uses-material-design: true
# Redirect transitive pub dependencies to the same repository revision.
dependency_overrides:
  molecule_core:
    git:
      url: https://github.com/molecule-dev/molecule.git
      ref: {{MOLECULE_SHA}}
      path: flutter/packages/molecule_core
  molecule_auth:
    git:
      url: https://github.com/molecule-dev/molecule.git
      ref: {{MOLECULE_SHA}}
      path: flutter/packages/molecule_auth
  molecule_device:
    git:
      url: https://github.com/molecule-dev/molecule.git
      ref: {{MOLECULE_SHA}}
      path: flutter/packages/molecule_device
  molecule_http:
    git:
      url: https://github.com/molecule-dev/molecule.git
      ref: {{MOLECULE_SHA}}
      path: flutter/packages/molecule_http
