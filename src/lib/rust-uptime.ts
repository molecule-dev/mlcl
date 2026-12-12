/** Application-scoped uptime providers for generated Rust backends. */

import { z } from 'zod'

export const UPTIME_FETCH = '@molecule/api-uptime-fetch'
export const UPTIME_MOLECULE = '@molecule/api-uptime-molecule'
export const uptimeProviders = z.enum([UPTIME_FETCH, UPTIME_MOLECULE])
export const uptimeCrates = [
  [UPTIME_FETCH, 'molecule-api-uptime-providers', 'local uptime'],
  [UPTIME_MOLECULE, 'molecule-api-uptime-providers', 'hosted uptime'],
] as const

export const uptimeWiring = `
use molecule_api::uptime::{UPTIME, UptimeProvider};
use molecule_api_uptime_providers::{FetchOptions, FetchUptime, HostedOptions, MoleculeUptime};

enum UptimeProviderChoice {
    Fetch,
    Molecule,
}

impl Config {
    fn uptime_providers(&self) -> impl Iterator<Item = UptimeProviderChoice> + '_ {
        self.injected.iter().filter_map(|name| match name.as_str() {
            "${UPTIME_FETCH}" => Some(UptimeProviderChoice::Fetch),
            "${UPTIME_MOLECULE}" => Some(UptimeProviderChoice::Molecule),
            _ => None,
        })
    }

    fn bond_uptime(
        &self,
        bonds: &Registry,
        settings: &dyn ConfigProvider,
    ) -> Result<(), Box<dyn std::error::Error>> {
        let mut providers = self.uptime_providers();
        let Some(selected) = providers.next() else { return Ok(()); };
        if providers.next().is_some() {
            return Err(io::Error::other("Select one Rust uptime provider").into());
        }
        if bonds.is_bonded(UPTIME) {
            return Ok(());
        }
        let provider: Arc<dyn UptimeProvider> = match selected {
            UptimeProviderChoice::Fetch => Arc::new(FetchUptime::new(FetchOptions::default())?),
            UptimeProviderChoice::Molecule => {
                let api_key = settings.get("MOLECULE_API_KEY")
                    .filter(|key| !key.expose().trim().is_empty())
                    .ok_or_else(|| io::Error::other("set MOLECULE_API_KEY for the Rust hosted uptime provider"))?;
                let defaults = HostedOptions::default();
                Arc::new(MoleculeUptime::new(HostedOptions {
                    api_key: Some(api_key),
                    endpoint: settings.get("MOLECULE_SERVICES_URL")
                        .map_or(defaults.endpoint, |endpoint| endpoint.expose().to_owned()),
                    ..defaults
                })?)
            }
        };
        bonds.bond(UPTIME, provider);
        Ok(())
    }
}

#[cfg(test)]
mod uptime_tests {
    use super::*;
    use molecule_api::uptime::{ProbeSpec, Status};

    #[tokio::test]
    async fn uptime_providers_use_scoped_settings_and_require_the_selected_bond() {
        let settings = molecule_api_config_env::Env::from_values(Default::default()).unwrap();
        let fetch = Config { database: DatabaseProvider::Sqlite, injected: vec!["${UPTIME_FETCH}".to_owned()] };
        let bonds = Registry::default();
        fetch.expect_bonds(&bonds);
        assert!(bonds.validate_bonds().unwrap_err().missing.contains(&UPTIME.name()));
        fetch.bond_uptime(&bonds, &settings).unwrap();
        let provider = bonds.require(UPTIME).unwrap();
        let blocked = provider.probe(&ProbeSpec { url: "http://127.0.0.1/rust-private".into(), ..ProbeSpec::default() }).await.unwrap();
        assert_eq!(blocked.status, Status::Down);
        assert!(blocked.http_status.is_none());

        let hosted = Config { database: DatabaseProvider::Sqlite, injected: vec!["${UPTIME_MOLECULE}".to_owned()] };
        let bonds = Registry::default();
        assert!(hosted.bond_uptime(&bonds, &settings).unwrap_err().to_string().contains("MOLECULE_API_KEY"));
        assert!(!bonds.is_bonded(UPTIME));
        let server = axum::Router::new().route("/services/uptime/probe", axum::routing::post(
            |headers: axum::http::HeaderMap, axum::Json(body): axum::Json<serde_json::Value>| async move {
                assert_eq!(headers[axum::http::header::AUTHORIZATION], "Bearer rust-uptime-fixture");
                assert_eq!(body["url"], "https://example.invalid/rust-uptime");
                axum::Json(serde_json::json!({"url":body["url"],"status":"operational","checkedAt":"2026-01-05T09:00:00.000Z","httpStatus":200}))
            },
        ));
        let listener = tokio::net::TcpListener::bind("127.0.0.1:0").await.unwrap();
        let endpoint = format!("http://{}/services", listener.local_addr().unwrap());
        let task = tokio::spawn(async move { axum::serve(listener, server).await.unwrap() });
        let scoped = molecule_api_config_env::Env::from_values([
            ("MOLECULE_API_KEY".to_owned(), SecretValue::new("rust-uptime-fixture")),
            ("MOLECULE_SERVICES_URL".to_owned(), SecretValue::new(endpoint)),
        ].into_iter().collect()).unwrap();
        hosted.bond_uptime(&bonds, &scoped).unwrap();
        let provider = bonds.require(UPTIME).unwrap();
        let verdict = provider.probe(&ProbeSpec { url: "https://example.invalid/rust-uptime".into(), ..ProbeSpec::default() }).await.unwrap();
        task.abort();
        let _ = task.await;
        assert_eq!(verdict.status, Status::Operational);
        assert_eq!(verdict.http_status, Some(200));

        let duplicate = Config {
            database: DatabaseProvider::Sqlite,
            injected: vec!["${UPTIME_FETCH}".to_owned(), "${UPTIME_MOLECULE}".to_owned()],
        };
        assert!(duplicate.bond_uptime(&bonds, &scoped).is_err());
    }
}
`
