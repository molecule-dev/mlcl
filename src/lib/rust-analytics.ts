/** Application-scoped analytics providers for generated Rust backends. */

import { z } from 'zod'

export const ANALYTICS_AXIOM = '@molecule/api-analytics-axiom'
export const ANALYTICS_MIXPANEL = '@molecule/api-analytics-mixpanel'
export const ANALYTICS_POSTHOG = '@molecule/api-analytics-posthog'

export const analyticsProviders = z.enum([ANALYTICS_AXIOM, ANALYTICS_MIXPANEL, ANALYTICS_POSTHOG])

export const analyticsWiring = `
#[derive(Clone, Copy)]
enum AnalyticsProviderChoice {
    Axiom,
    Mixpanel,
    PostHog,
}

fn require_analytics_setting(
    settings: &dyn ConfigProvider,
    key: &'static str,
) -> Result<String, io::Error> {
    settings.get(key)
        .filter(|value| !value.expose().trim().is_empty())
        .map(|value| value.expose().to_owned())
        .ok_or_else(|| io::Error::other(format!("set {key} for the Rust analytics provider")))
}

fn register_analytics_shutdown<P, F, Fut>(bonds: &Registry, provider: &Arc<P>, shutdown: F)
where
    P: Analytics + 'static,
    F: Fn(Arc<P>) -> Fut + Send + Sync + 'static,
    Fut: std::future::Future<Output = Result<(), AnalyticsError>> + Send + 'static,
{
    let provider = Arc::downgrade(provider);
    let shutdown = Arc::new(shutdown);
    let _registered = LifecycleClient::new(bonds).register_shutdown_hook(Hook {
        name: "analytics".into(),
        timeout: Some(Duration::from_secs(8)),
        order: 30,
        run: Arc::new(move |_| {
            let provider = provider.upgrade();
            let shutdown = shutdown.clone();
            Box::pin(async move {
                if let Some(provider) = provider {
                    shutdown(provider).await.map_err(|error| error.to_string())?;
                }
                Ok(())
            })
        }),
    });
}

impl Config {
    fn analytics_providers(&self) -> impl Iterator<Item = AnalyticsProviderChoice> + '_ {
        self.injected.iter().filter_map(|name| match name.as_str() {
            "${ANALYTICS_AXIOM}" => Some(AnalyticsProviderChoice::Axiom),
            "${ANALYTICS_MIXPANEL}" => Some(AnalyticsProviderChoice::Mixpanel),
            "${ANALYTICS_POSTHOG}" => Some(AnalyticsProviderChoice::PostHog),
            _ => None,
        })
    }

    fn bond_analytics(
        &self,
        bonds: &Registry,
        settings: &dyn ConfigProvider,
    ) -> Result<(), Box<dyn std::error::Error>> {
        let mut providers = self.analytics_providers();
        let Some(provider) = providers.next() else { return Ok(()); };
        if providers.next().is_some() {
            return Err(io::Error::other("Select one Rust analytics provider").into());
        }
        if bonds.is_bonded(ANALYTICS) {
            return Ok(());
        }
        let provider: Arc<dyn Analytics> = match provider {
            AnalyticsProviderChoice::Axiom => {
                let options = AxiomOptions {
                    token: require_analytics_setting(settings, "AXIOM_TOKEN")?,
                    dataset: require_analytics_setting(settings, "AXIOM_DATASET")?,
                    ..AxiomOptions::from_registry(bonds)
                };
                let (provider, _worker) = Axiom::start(options)?;
                let provider = Arc::new(provider);
                register_analytics_shutdown(bonds, &provider, |provider| async move {
                    provider.shutdown(Duration::from_secs(5)).await
                });
                provider
            }
            AnalyticsProviderChoice::Mixpanel => {
                let token = require_analytics_setting(settings, "MIXPANEL_TOKEN")?;
                let mut options = MixpanelOptions::default();
                if let Some(group) = settings.get("MIXPANEL_GROUP_TYPE") {
                    options.group_type = group.expose().to_owned();
                }
                Arc::new(Mixpanel::new(Some(token), options)?)
            }
            AnalyticsProviderChoice::PostHog => {
                let key = require_analytics_setting(settings, "POSTHOG_API_KEY")?;
                let mut options = PostHogOptions::default();
                if let Some(host) = settings.get("POSTHOG_HOST") {
                    options.host = host.expose().to_owned();
                }
                if let Some(group) = settings.get("POSTHOG_GROUP_TYPE") {
                    options.group_type = group.expose().to_owned();
                }
                let provider = Arc::new(PostHog::buffered(Some(key), options, PostHogBuffer::default())?);
                register_analytics_shutdown(bonds, &provider, |provider| async move {
                    provider.shutdown().await
                });
                provider
            }
        };
        bonds.bond(ANALYTICS, provider);
        Ok(())
    }
}

#[cfg(test)]
mod analytics_tests {
    use super::*;

    #[tokio::test]
    async fn one_analytics_provider_uses_scoped_credentials_and_drains() {
        struct Fixture {
            package: &'static str,
            credentials: &'static [(&'static str, &'static str)],
            drains: bool,
        }
        let cases = [
            Fixture {
                package: "${ANALYTICS_AXIOM}",
                credentials: &[("AXIOM_TOKEN", "rust-axiom-fixture"), ("AXIOM_DATASET", "rust-fixture")],
                drains: true,
            },
            Fixture {
                package: "${ANALYTICS_MIXPANEL}",
                credentials: &[("MIXPANEL_TOKEN", "rust-mixpanel-fixture")],
                drains: false,
            },
            Fixture {
                package: "${ANALYTICS_POSTHOG}",
                credentials: &[("POSTHOG_API_KEY", "rust-posthog-fixture")],
                drains: true,
            },
        ];
        for Fixture { package, credentials, drains } in cases {
            let config = Config { database: DatabaseProvider::Sqlite, injected: vec![package.to_owned()] };
            let bonds = Registry::default();
            config.expect_bonds(&bonds);
            assert!(bonds.validate_bonds().unwrap_err().missing.contains(&ANALYTICS.name()));
            let empty = molecule_api_config_env::Env::from_values(Default::default()).unwrap();
            assert!(config.bond_analytics(&bonds, &empty).unwrap_err().to_string().contains(credentials[0].0));
            assert!(!bonds.is_bonded(ANALYTICS));
            let settings = Arc::new(molecule_api_config_env::Env::from_values(
                credentials.iter().map(|(key, value)| ((*key).to_owned(), SecretValue::new(*value))).collect(),
            ).unwrap());
            bonds.bond(CONFIG, settings.clone());
            config.bond_analytics(&bonds, settings.as_ref()).unwrap();
            let before = bonds.require(ANALYTICS).unwrap();
            config.bond_analytics(&bonds, &empty).unwrap();
            assert!(Arc::ptr_eq(&before, &bonds.require(ANALYTICS).unwrap()));
            let lifecycle = Arc::new(Lifecycle::new(Default::default()));
            LifecycleClient::new(&bonds).set_provider(lifecycle.clone()).unwrap();
            let report = lifecycle.run_shutdown_hooks(None).await;
            assert_eq!(report.hooks.iter().find(|hook| hook.name == "analytics").map(|hook| hook.ok), drains.then_some(true));
        }
        let config = Config {
            database: DatabaseProvider::Sqlite,
            injected: vec!["${ANALYTICS_AXIOM}".to_owned(), "${ANALYTICS_POSTHOG}".to_owned()],
        };
        assert!(config.bond_analytics(&Registry::default(), &molecule_api_config_env::Env::default()).is_err());
    }
}
`
