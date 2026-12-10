/** Search providers backed by a generated Rust application's current database or search service. */

import { z } from 'zod'

export const SEARCH_SQLITE = '@molecule/api-search-sqlite'
export const SEARCH_POSTGRES = '@molecule/api-search-postgres'
export const SEARCH_MEILISEARCH = '@molecule/api-search-meilisearch'
export const SEARCH_TYPESENSE = '@molecule/api-search-typesense'
export const searchProviders = z.enum([
  SEARCH_SQLITE,
  SEARCH_POSTGRES,
  SEARCH_MEILISEARCH,
  SEARCH_TYPESENSE,
])

export const searchWiring = `
use molecule_api::analytics::BondFailures;
use molecule_api::database::SqlDialect;
use molecule_api::search::{SEARCH, SearchProvider};
use molecule_api_search::{Meilisearch, Typesense, database::{DatabaseSearch, PostgresSearchOptions}};

enum SearchProviderChoice {
    Sqlite,
    Postgres,
    Meilisearch,
    Typesense,
}

impl Config {
    fn search_providers(&self) -> impl Iterator<Item = SearchProviderChoice> + '_ {
        self.injected.iter().filter_map(|name| match name.as_str() {
            "${SEARCH_SQLITE}" => Some(SearchProviderChoice::Sqlite),
            "${SEARCH_POSTGRES}" => Some(SearchProviderChoice::Postgres),
            "${SEARCH_MEILISEARCH}" => Some(SearchProviderChoice::Meilisearch),
            "${SEARCH_TYPESENSE}" => Some(SearchProviderChoice::Typesense),
            _ => None,
        })
    }

    fn bond_search(&self, bonds: &Arc<Registry>) -> Result<(), Box<dyn std::error::Error>> {
        let mut providers = self.search_providers();
        let Some(selected) = providers.next() else { return Ok(()); };
        if providers.next().is_some() {
            return Err(io::Error::other("Select one Rust search provider").into());
        }
        let provider: Arc<dyn SearchProvider> = match selected {
            SearchProviderChoice::Sqlite => Arc::new(DatabaseSearch::sqlite_from_registry(bonds)?
                .with_sqlite_failure_tracking(Arc::new(BondFailures::attached(bonds)))),
            SearchProviderChoice::Postgres => {
                let database = bonds.require(DATABASE)?;
                if database.sql_dialect() != SqlDialect::Postgres {
                    return Err(io::Error::other("Rust PostgreSQL search requires PostgreSQL").into());
                }
                Arc::new(DatabaseSearch::postgres(database, PostgresSearchOptions::default())?)
            }
            SearchProviderChoice::Meilisearch => Arc::new(Meilisearch::from_environment()?),
            SearchProviderChoice::Typesense => Arc::new(Typesense::from_environment()?),
        };
        bonds.bond(SEARCH, provider);
        Ok(())
    }
}

#[cfg(test)]
mod database_search_tests {
    use super::*;
    use molecule_api::analytics::{Analytics, AnalyticsError, Event, PageView, User};
    use molecule_api::search::{Document, SearchQuery};
    use tokio::sync::mpsc;

    struct SearchEvents(mpsc::UnboundedSender<Event>);

    #[async_trait::async_trait]
    impl Analytics for SearchEvents {
        async fn identify(&self, _user: User) -> Result<(), AnalyticsError> { Ok(()) }

        async fn track(&self, event: Event) -> Result<(), AnalyticsError> {
            self.0.send(event).unwrap();
            Ok(())
        }

        async fn page(&self, _page: PageView) -> Result<(), AnalyticsError> { Ok(()) }
    }

    async fn check_index_operations(bonds: &Registry) {
        let search = bonds.require(SEARCH).unwrap();
        let index = format!("rust-{}", Uuid::new_v4().simple());
        let document = Document::from_iter([("title".into(), serde_json::json!("Rust native search"))]);
        search.create_index(&index, None).await.unwrap();
        search.index(&index, "rust-fixture", &document).await.unwrap();
        let result = search.search(&index, &SearchQuery { text: "native".into(), ..SearchQuery::default() }).await;
        search.delete_index(&index).await.unwrap();
        assert_eq!(result.unwrap().total, 1);
    }

    #[tokio::test]
    async fn database_search_uses_the_application_pool() {
        let bonds = Arc::new(Registry::default());
        let database = Sqlite::open("sqlite::memory:", FailureReporter::default()).await.unwrap();
        bonds.bond(DATABASE, Arc::new(database));
        let (sender, mut events) = mpsc::unbounded_channel();
        bonds.bond(ANALYTICS, Arc::new(SearchEvents(sender)));
        let config = Config {
            database: DatabaseProvider::Sqlite,
            injected: vec!["${SEARCH_SQLITE}".to_owned()],
        };
        config.expect_bonds(&bonds);
        assert!(bonds.validate_bonds().unwrap_err().missing.contains(&SEARCH.name()));
        config.bond_search(&bonds).unwrap();
        check_index_operations(&bonds).await;
        let provider = bonds.require(SEARCH).unwrap();
        assert!(provider.get_document("rust-missing-index", "rust-missing-document").await.is_err());
        let event = tokio::time::timeout(std::time::Duration::from_secs(2), events.recv()).await.unwrap().unwrap();
        assert_eq!(event.name, "bond.failure");
        let properties = event.properties.unwrap();
        assert_eq!(properties.len(), 3);
        assert_eq!(properties["bond"], "search-sqlite");
        assert_eq!(properties["operation"], "getDocument");
        assert_eq!(properties["errorName"], "SqliteSearchFailed");

        let wrong = Config { database: DatabaseProvider::Sqlite, injected: vec!["${SEARCH_POSTGRES}".to_owned()] };
        assert!(wrong.bond_search(&bonds).is_err());
        let duplicate = Config { database: DatabaseProvider::Sqlite, injected: vec!["${SEARCH_POSTGRES}".to_owned(), "${SEARCH_SQLITE}".to_owned()] };
        assert!(duplicate.bond_search(&bonds).is_err());
    }

    #[tokio::test]
    #[ignore = "requires the disposable PostgreSQL database supplied by the scaffold verifier"]
    async fn postgres_search_uses_the_application_pool() {
        let url = std::env::var("MOLECULE_RUST_TEST_DATABASE_SEARCH_POSTGRES").expect("configure isolated PostgreSQL search");
        let parsed = url::Url::parse(&url).expect("configure a PostgreSQL URL");
        assert!(matches!(parsed.scheme(), "postgres" | "postgresql"));
        assert!(parsed.path().strip_prefix("/rust-").is_some_and(|name| !name.is_empty() && !name.contains('/')));
        assert!(!parsed.query_pairs().any(|(key, _)| matches!(key.to_ascii_lowercase().as_str(), "host" | "hostaddr" | "port" | "database" | "dbname" | "service" | "servicefile")));
        let bonds = Arc::new(Registry::default());
        let database = Postgres::open(&url, FailureReporter::default()).await.expect("open isolated PostgreSQL search database");
        bonds.bond(DATABASE, Arc::new(database));
        let config = Config {
            database: DatabaseProvider::PostgreSql,
            injected: vec!["${SEARCH_POSTGRES}".to_owned()],
        };
        config.bond_search(&bonds).unwrap();
        check_index_operations(&bonds).await;
    }
}
`
