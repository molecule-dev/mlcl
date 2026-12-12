/** Outbound webhook delivery bonds for generated Rust backends. */

import { z } from 'zod'

export const WEBHOOK_HTTP = '@molecule/api-webhook-http'
export const WEBHOOK_QUEUE = '@molecule/api-webhook-queue'
export const webhookProviders = z.enum([WEBHOOK_HTTP, WEBHOOK_QUEUE])
export const webhookCrates = [
  [WEBHOOK_HTTP, 'molecule-api-webhook-dispatch', 'HTTP webhook delivery'],
  [WEBHOOK_QUEUE, 'molecule-api-webhook-dispatch', 'queued webhook delivery'],
] as const

export const webhookWiring = `
use molecule_api::webhook::{WEBHOOK, WebhookProvider};
use molecule_api_webhook_dispatch::{Http as HttpWebhook, Options as WebhookOptions, Queue as WebhookQueue};

enum WebhookProviderChoice {
    Http,
    Queue,
}

impl Config {
    fn webhook_providers(&self) -> impl Iterator<Item = WebhookProviderChoice> + '_ {
        self.injected.iter().filter_map(|name| match name.as_str() {
            "${WEBHOOK_HTTP}" => Some(WebhookProviderChoice::Http),
            "${WEBHOOK_QUEUE}" => Some(WebhookProviderChoice::Queue),
            _ => None,
        })
    }

    fn bond_webhook(&self, bonds: &Registry) -> Result<(), Box<dyn std::error::Error>> {
        let mut providers = self.webhook_providers();
        let Some(selected) = providers.next() else { return Ok(()); };
        if providers.next().is_some() {
            return Err(io::Error::other("Select one Rust webhook provider").into());
        }
        if bonds.is_bonded(WEBHOOK) {
            return Ok(());
        }
        let provider: Arc<dyn WebhookProvider> = match selected {
            WebhookProviderChoice::Http => Arc::new(HttpWebhook::new(WebhookOptions::default())?),
            WebhookProviderChoice::Queue => Arc::new(WebhookQueue::standard()?),
        };
        bonds.bond(WEBHOOK, provider);
        Ok(())
    }
}

#[cfg(test)]
mod webhook_tests {
    use super::*;
    use molecule_api::webhook::{RegistrationOptions, WebhookError};

    #[tokio::test]
    async fn selected_webhook_provider_bonds_with_public_destinations_and_isolated_state() {
        for provider in ["${WEBHOOK_HTTP}", "${WEBHOOK_QUEUE}"] {
            let config = Config {
                database: DatabaseProvider::Sqlite,
                injected: vec![provider.to_owned()],
            };
            let bonds = Registry::default();
            config.expect_bonds(&bonds);
            assert!(bonds.validate_bonds().unwrap_err().missing.contains(&WEBHOOK.name()));
            config.bond_webhook(&bonds).unwrap();
            let delivery = bonds.require(WEBHOOK).unwrap();
            assert!(matches!(delivery.register(
                "http://127.0.0.1/rust-webhook", vec!["rust-webhook".into()], RegistrationOptions::default(),
            ).await, Err(WebhookError::InvalidInput)));
            let registration = delivery.register(
                "https://example.invalid/rust-webhook", vec!["rust-webhook".into()], RegistrationOptions::default(),
            ).await.unwrap();
            config.bond_webhook(&bonds).unwrap();
            assert_eq!(bonds.require(WEBHOOK).unwrap().list().await.unwrap()[0].id, registration.id);
            delivery.unregister(&registration.id).await.unwrap();
            assert!(delivery.list().await.unwrap().is_empty());
        }
        let duplicate = Config {
            database: DatabaseProvider::Sqlite,
            injected: vec!["${WEBHOOK_HTTP}".to_owned(), "${WEBHOOK_QUEUE}".to_owned()],
        };
        assert!(duplicate.bond_webhook(&Registry::default()).is_err());
    }
}
`
