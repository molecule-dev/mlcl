/** Application-scoped vector store bonds for generated Rust backends. */

import { z } from 'zod'

export const VECTOR_MEMORY = '@molecule/api-ai-vector-store-memory'
export const VECTOR_CHROMA = '@molecule/api-ai-vector-store-chroma'
export const VECTOR_PGVECTOR = '@molecule/api-ai-vector-store-pgvector'
export const VECTOR_PINECONE = '@molecule/api-ai-vector-store-pinecone'
export const vectorProviders = z.enum([
  VECTOR_MEMORY,
  VECTOR_CHROMA,
  VECTOR_PGVECTOR,
  VECTOR_PINECONE,
])
export const vectorCrates = [
  [VECTOR_MEMORY, 'molecule-api-vector', 'in-memory vector store'],
  [VECTOR_CHROMA, 'molecule-api-vector', 'Chroma vector store'],
  [VECTOR_PGVECTOR, 'molecule-api-vector', 'pgvector store'],
  [VECTOR_PINECONE, 'molecule-api-vector', 'Pinecone vector store'],
] as const

export const vectorWiring = `
use molecule_api::vector::{VECTOR_STORE, VectorStore};
use molecule_api_vector::{Chroma, ChromaOptions, Memory as MemoryVector, Pgvector, PgvectorOptions, pinecone::{Cloud, Pinecone, PineconeOptions}};

enum VectorProviderChoice {
    Memory,
    Chroma,
    Pgvector,
    Pinecone,
}

impl Config {
    fn vector_providers(&self) -> impl Iterator<Item = VectorProviderChoice> + '_ {
        self.injected.iter().filter_map(|name| match name.as_str() {
            "${VECTOR_MEMORY}" => Some(VectorProviderChoice::Memory),
            "${VECTOR_CHROMA}" => Some(VectorProviderChoice::Chroma),
            "${VECTOR_PGVECTOR}" => Some(VectorProviderChoice::Pgvector),
            "${VECTOR_PINECONE}" => Some(VectorProviderChoice::Pinecone),
            _ => None,
        })
    }

    async fn bond_vector(&self, bonds: &Registry, settings: &dyn ConfigProvider) -> Result<(), Box<dyn std::error::Error>> {
        let mut providers = self.vector_providers();
        let Some(selected) = providers.next() else { return Ok(()); };
        if providers.next().is_some() {
            return Err(io::Error::other("Select one Rust vector store provider").into());
        }
        if bonds.is_bonded(VECTOR_STORE) {
            return Ok(());
        }
        let setting = |key| settings.get(key).filter(|value| !value.expose().trim().is_empty());
        let provider: Arc<dyn VectorStore> = match selected {
            VectorProviderChoice::Memory => Arc::new(MemoryVector::default()),
            VectorProviderChoice::Chroma => {
                let defaults = ChromaOptions::default();
                let endpoint = setting("CHROMA_URL");
                let key = setting("CHROMA_API_KEY");
                Arc::new(Chroma::new(
                    endpoint.as_ref().map_or("http://localhost:8000", |value| value.expose()),
                    key.as_ref().map(|value| value.expose()),
                    ChromaOptions {
                        tenant: setting("CHROMA_TENANT").map_or(defaults.tenant, |value| value.expose().to_owned()),
                        database: setting("CHROMA_DATABASE").map_or(defaults.database, |value| value.expose().to_owned()),
                        collection_prefix: setting("CHROMA_COLLECTION_PREFIX")
                            .map_or(defaults.collection_prefix, |value| value.expose().to_owned()),
                        ..defaults
                    },
                )?)
            }
            VectorProviderChoice::Pgvector => {
                let database = bonds.require(DATABASE)?;
                if database.sql_dialect() != molecule_api::database::SqlDialect::Postgres {
                    return Err(io::Error::other("The Rust pgvector store requires PostgreSQL").into());
                }
                let defaults = PgvectorOptions::default();
                Arc::new(Pgvector::open(database, PgvectorOptions {
                    schema: setting("PGVECTOR_SCHEMA").map_or(defaults.schema, |value| value.expose().to_owned()),
                    table_prefix: setting("PGVECTOR_TABLE_PREFIX").map_or(defaults.table_prefix, |value| value.expose().to_owned()),
                    ..defaults
                }).await?)
            }
            VectorProviderChoice::Pinecone => {
                let key = setting("PINECONE_API_KEY")
                    .ok_or_else(|| io::Error::other("set PINECONE_API_KEY for the Rust Pinecone vector store"))?;
                let defaults = PineconeOptions::default();
                let cloud = match setting("PINECONE_CLOUD").as_ref().map(|value| value.expose()) {
                    None => defaults.cloud,
                    Some("aws") => Cloud::Aws,
                    Some("azure") => Cloud::Azure,
                    Some("gcp") => Cloud::Gcp,
                    Some(_) => return Err(io::Error::other("PINECONE_CLOUD must be aws, azure, or gcp").into()),
                };
                Arc::new(Pinecone::new(Some(key), PineconeOptions {
                    endpoint: setting("PINECONE_ENDPOINT").map_or(defaults.endpoint, |value| value.expose().to_owned()),
                    prefix: setting("PINECONE_INDEX_PREFIX").map_or(defaults.prefix, |value| value.expose().to_owned()),
                    region: setting("PINECONE_REGION").map_or(defaults.region, |value| value.expose().to_owned()),
                    cloud,
                    ..defaults
                })?)
            }
        };
        bonds.bond(VECTOR_STORE, provider);
        Ok(())
    }
}

#[cfg(test)]
mod vector_tests {
    use super::*;
    use molecule_api::vector::{Collection, Embedding, Query, Record};
    use std::num::NonZeroUsize;

    async fn verify_collection(store: &dyn VectorStore) {
        let name = format!("rust-{}", Uuid::new_v4().simple());
        store.create_collection(&Collection {
            name: name.clone(), dimension: NonZeroUsize::new(3).unwrap(), metric: None,
        }).await.unwrap();
        let embedding = Embedding::try_from(vec![1.0, 0.0, 0.0]).unwrap();
        let record = Record {
            id: "rust-vector-sample".into(), embedding: embedding.clone(), metadata: Default::default(),
            content: Some("rust scaffold vector".into()),
        };
        store.upsert(&name, std::slice::from_ref(&record)).await.unwrap();
        let result = store.query(&name, &Query::new(embedding)).await;
        store.delete_collection(&name).await.unwrap();
        assert_eq!(result.unwrap()[0].record, record);
    }

    #[tokio::test]
    async fn vector_bonds_require_exclusive_selection_and_database_compatibility() {
        let settings = molecule_api_config_env::Env::from_values(Default::default()).unwrap();
        let bonds = Registry::default();
        let database = Sqlite::open("sqlite::memory:", FailureReporter::default()).await.unwrap();
        bonds.bond(DATABASE, Arc::new(database));
        for names in [vec!["${VECTOR_PGVECTOR}"], vec!["${VECTOR_PINECONE}"], vec!["${VECTOR_MEMORY}", "${VECTOR_CHROMA}"]] {
            let config = Config { database: DatabaseProvider::Sqlite, injected: names.into_iter().map(str::to_owned).collect() };
            config.expect_bonds(&bonds);
            assert!(bonds.validate_bonds().unwrap_err().missing.contains(&VECTOR_STORE.name()));
            assert!(config.bond_vector(&bonds, &settings).await.is_err());
        }
        let config = Config { database: DatabaseProvider::Sqlite, injected: vec!["${VECTOR_MEMORY}".into()] };
        config.bond_vector(&bonds, &settings).await.unwrap();
        let store = bonds.require(VECTOR_STORE).unwrap();
        assert_eq!(store.name(), "memory");
        verify_collection(store.as_ref()).await;
    }

    #[tokio::test]
    #[ignore = "requires a verifier-owned Chroma service or dedicated PostgreSQL database"]
    async fn generated_vector_store_reads_live_records() {
        let config: Config = serde_json::from_str(include_str!("../molecule.rust.json")).unwrap();
        let settings = molecule_api_config_env::Env::default();
        let bonds = Registry::default();
        let expected = if config.includes("${VECTOR_PGVECTOR}") {
            let database_url = std::env::var("DATABASE_URL").expect("configure the isolated pgvector database");
            let url = url::Url::parse(&database_url).unwrap();
            assert!(matches!(url.scheme(), "postgres" | "postgresql"));
            assert!(url.path().strip_prefix("/rust-").is_some_and(|name| !name.is_empty() && !name.contains('/')));
            assert!(!url.query_pairs().any(|(key, _)| matches!(key.to_ascii_lowercase().as_str(), "host" | "hostaddr" | "port" | "database" | "dbname" | "service" | "servicefile")));
            let database = Postgres::open(&database_url, FailureReporter::default()).await.expect("open the isolated pgvector database");
            bonds.bond(DATABASE, Arc::new(database));
            "pgvector"
        } else {
            assert!(config.includes("${VECTOR_CHROMA}"));
            "chroma"
        };
        config.bond_vector(&bonds, &settings).await.unwrap();
        let store = bonds.require(VECTOR_STORE).unwrap();
        assert_eq!(store.name(), expected);
        verify_collection(store.as_ref()).await;
    }
}
`
