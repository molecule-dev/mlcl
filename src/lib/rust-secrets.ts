/** Application-local secret provider selection for generated Rust backends. */

import { z } from 'zod'

const SECRETS_DOPPLER = '@molecule/api-secrets-doppler'
const SECRETS_ENV = '@molecule/api-secrets-env'
const SECRETS_MOLECULE = '@molecule/api-secrets-molecule'

export const secretsProviders = z.enum([SECRETS_DOPPLER, SECRETS_ENV, SECRETS_MOLECULE])

export const secretsCrates = [
  [SECRETS_DOPPLER, 'molecule-api-secrets-doppler', 'Doppler secrets'],
  [SECRETS_ENV, 'molecule-api-secrets-env', 'environment secrets'],
  [SECRETS_MOLECULE, 'molecule-api-secrets-molecule', 'Molecule vault secrets'],
] as const

export const secretsWiring = `
#[derive(Clone, Copy)]
enum SecretsChoice {
    Doppler,
    Env,
    Molecule,
}

fn required_secret_setting(settings: &dyn ConfigProvider, name: &str) -> Result<SecretValue, SecretError> {
    settings.get(name)
        .filter(|value| !value.expose().trim().is_empty())
        .ok_or_else(|| SecretError::Missing(name.to_owned()))
}

fn secret_option(settings: &dyn ConfigProvider, name: &str) -> Option<String> {
    settings.get(name).filter(|value| !value.expose().trim().is_empty())
        .map(|value| value.expose().to_owned())
}

impl Config {
    fn secret_providers(&self) -> impl Iterator<Item = SecretsChoice> + '_ {
        self.injected.iter().filter_map(|name| match name.as_str() {
            "${SECRETS_DOPPLER}" => Some(SecretsChoice::Doppler),
            "${SECRETS_ENV}" => Some(SecretsChoice::Env),
            "${SECRETS_MOLECULE}" => Some(SecretsChoice::Molecule),
            _ => None,
        })
    }

    fn bond_secrets(
        &self,
        bonds: &Registry,
        settings: Arc<dyn ConfigProvider>,
    ) -> Result<(), Box<dyn std::error::Error>> {
        let mut selected = self.secret_providers();
        let Some(choice) = selected.next() else { return Ok(()); };
        if selected.next().is_some() {
            return Err(io::Error::other("Select one Rust secrets provider").into());
        }
        if bonds.is_bonded(SECRETS) {
            return Ok(());
        }

        let provider: Arc<dyn SecretsProvider> = match choice {
            SecretsChoice::Doppler => {
                let token = required_secret_setting(settings.as_ref(), "DOPPLER_TOKEN")?;
                let options = DopplerSecretsConfig {
                    project: secret_option(settings.as_ref(), "DOPPLER_PROJECT"),
                    config: secret_option(settings.as_ref(), "DOPPLER_CONFIG"),
                    fallback_to_environment: Some(false),
                    ..DopplerSecretsConfig::default()
                };
                Arc::new(DopplerSecrets::new(Some(token.expose()), options)?)
            }
            SecretsChoice::Env => Arc::new(EnvSecrets::with_environment(
                Default::default(), Arc::new(move |name| settings.get(name)),
            )?),
            SecretsChoice::Molecule => {
                let token = required_secret_setting(settings.as_ref(), "MOLECULE_VAULT_TOKEN")?;
                let app = required_secret_setting(settings.as_ref(), "MOLECULE_APP_ID")?;
                let mut options = MoleculeVaultOptions::default();
                if let Some(url) = secret_option(settings.as_ref(), "MOLECULE_VAULT_URL") {
                    options.vault_url = url;
                }
                Arc::new(MoleculeVault::with_environment(
                    Some(&token), Some(app.expose()), options, Arc::new(move |name| settings.get(name)),
                )?)
            }
        };
        bonds.bond(SECRETS, provider);
        Ok(())
    }
}

#[cfg(test)]
mod secrets_tests {
    use super::*;

    #[tokio::test]
    async fn one_secrets_provider_uses_only_application_settings_at_startup() {
        struct Fixture {
            package: &'static str,
            provider: &'static str,
            settings: &'static [(&'static str, &'static str)],
        }
        let fixtures = [
            Fixture { package: "${SECRETS_ENV}", provider: "env", settings: &[("RUST_SCOPED_FIXTURE", "rust-scoped-value")] },
            Fixture { package: "${SECRETS_DOPPLER}", provider: "doppler", settings: &[("DOPPLER_TOKEN", "rust-doppler-fixture"), ("DOPPLER_PROJECT", "rust-fixture")] },
            Fixture { package: "${SECRETS_MOLECULE}", provider: "molecule", settings: &[("MOLECULE_VAULT_TOKEN", "rust-vault-fixture"), ("MOLECULE_APP_ID", "rust-sandbox")] },
        ];
        for fixture in fixtures {
            let bonds = Registry::default();
            let config = Config { database: DatabaseProvider::Sqlite, injected: vec![fixture.package.to_owned()] };
            config.expect_bonds(&bonds);
            assert!(bonds.validate_bonds().unwrap_err().missing.contains(&SECRETS.name()));
            if fixture.provider != "env" {
                let settings = Arc::new(molecule_api_config_env::Env::from_values(Default::default()).unwrap());
                let error = config.bond_secrets(&bonds, settings).unwrap_err();
                assert!(error.to_string().contains(fixture.settings[0].0));
                assert!(!bonds.is_bonded(SECRETS));
            }
            let settings = Arc::new(molecule_api_config_env::Env::from_values(
                fixture.settings.iter().map(|(name, value)| ((*name).to_owned(), SecretValue::new(*value))).collect(),
            ).unwrap());
            config.bond_secrets(&bonds, settings.clone()).unwrap();
            let provider = bonds.require(SECRETS).unwrap();
            assert_eq!(provider.name(), fixture.provider);
            if fixture.provider == "env" {
                let value = provider.get("RUST_SCOPED_FIXTURE").await.unwrap().unwrap();
                assert!(value.expose() == "rust-scoped-value");
                assert_eq!(format!("{value:?}"), "[REDACTED]");
            }
            config.bond_secrets(&bonds, settings).unwrap();
            assert!(Arc::ptr_eq(&provider, &bonds.require(SECRETS).unwrap()));
        }
        let duplicate = Config {
            database: DatabaseProvider::Sqlite,
            injected: vec!["${SECRETS_ENV}".to_owned(), "${SECRETS_DOPPLER}".to_owned()],
        };
        assert!(duplicate.bond_secrets(&Registry::default(), Arc::new(molecule_api_config_env::Env::default())).is_err());
    }
}
`
