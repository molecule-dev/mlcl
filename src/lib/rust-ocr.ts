/** Optical character recognition providers for generated Rust backends. */

import { z } from 'zod'

const OCR_LLM = '@molecule/api-ocr-llm'
const OCR_MOLECULE = '@molecule/api-ocr-molecule'
const OCR_TELEOCR = '@molecule/api-ocr-teleocr'
const OCR_TESSERACT = '@molecule/api-ocr-tesseract'
const OCR_TEXTRACT = '@molecule/api-ocr-textract'

export const ocrProviders = z.enum([
  OCR_LLM,
  OCR_MOLECULE,
  OCR_TELEOCR,
  OCR_TESSERACT,
  OCR_TEXTRACT,
])
export const ocrCrates = [
  [OCR_LLM, 'molecule-api-ai-text', 'LLM OCR'],
  [OCR_MOLECULE, 'molecule-api-hosted-ai', 'hosted OCR'],
  [OCR_TELEOCR, 'molecule-api-ai-text', 'TeleOCR'],
  [OCR_TESSERACT, 'molecule-api-ocr-tesseract', 'Tesseract OCR'],
  [OCR_TEXTRACT, 'molecule-api-aws-services', 'Textract OCR'],
] as const

export const ocrWiring = `
use molecule_api::{ai::AiProvider, ocr::{OCR, OcrProvider}};
use molecule_api_ai_text::{ocr::{Config as LlmOcrConfig, LlmOcr}, teleocr::{Config as TeleOcrConfig, TeleOcr}};
use molecule_api_aws_services::Textract;
use molecule_api_hosted_ai::{GatewayConfig, Ocr as HostedOcr};
use molecule_api_ocr_tesseract::{Config as TesseractConfig, Tesseract};

enum OcrProviderChoice {
    Llm,
    Molecule,
    TeleOcr,
    Tesseract,
    Textract,
}

impl Config {
    fn ocr_providers(&self) -> impl Iterator<Item = OcrProviderChoice> + '_ {
        self.injected.iter().filter_map(|name| match name.as_str() {
            "${OCR_LLM}" => Some(OcrProviderChoice::Llm),
            "${OCR_MOLECULE}" => Some(OcrProviderChoice::Molecule),
            "${OCR_TELEOCR}" => Some(OcrProviderChoice::TeleOcr),
            "${OCR_TESSERACT}" => Some(OcrProviderChoice::Tesseract),
            "${OCR_TEXTRACT}" => Some(OcrProviderChoice::Textract),
            _ => None,
        })
    }

    fn bond_ocr(&self, bonds: &Arc<Registry>, settings: &dyn ConfigProvider) -> Result<(), Box<dyn std::error::Error>> {
        let mut providers = self.ocr_providers();
        let Some(selected) = providers.next() else { return Ok(()); };
        if providers.next().is_some() {
            return Err(io::Error::other("Select one Rust OCR provider").into());
        }
        if bonds.is_bonded(OCR) {
            return Ok(());
        }
        let setting = |key| settings.get(key).filter(|value| !value.expose().trim().is_empty());
        let provider: Arc<dyn OcrProvider> = match selected {
            OcrProviderChoice::Llm => Arc::new(LlmOcr::new(bonds, LlmOcrConfig {
                provider: Some(ocr_ai_provider(bonds, settings)?),
                model: setting("MOLECULE_OCR_MODEL").map(|model| model.expose().to_owned()),
                ..LlmOcrConfig::default()
            })?),
            OcrProviderChoice::Molecule => {
                let key = setting("MOLECULE_API_KEY")
                    .ok_or_else(|| io::Error::other("set MOLECULE_API_KEY for the Rust hosted OCR provider"))?;
                let defaults = GatewayConfig::default();
                let services_url = setting("MOLECULE_SERVICES_URL")
                    .map_or(defaults.services_url, |url| url.expose().to_owned());
                Arc::new(HostedOcr::new(Some(key.expose()), GatewayConfig {
                    services_url,
                    timeout: Duration::from_secs(60),
                })?)
            }
            OcrProviderChoice::TeleOcr => Arc::new(TeleOcr::new(bonds, TeleOcrConfig {
                provider: Some(ocr_ai_provider(bonds, settings)?),
                model: setting("TELEOCR_MODEL").map(|model| model.expose().to_owned()),
                ..TeleOcrConfig::default()
            })),
            OcrProviderChoice::Tesseract => {
                let defaults = TesseractConfig::default();
                Arc::new(Tesseract::new(TesseractConfig {
                    binary: setting("TESSERACT_PATH").map_or(defaults.binary, |path| path.expose().into()),
                    traineddata: setting("TESSDATA_PREFIX").map(|path| path.expose().into()),
                    language: setting("TESSERACT_LANGUAGE").map_or(defaults.language, |language| language.expose().into()),
                    ..defaults
                })?)
            }
            OcrProviderChoice::Textract => Arc::new(Textract::from_env()?
                .with_failure_tracking(Arc::new(molecule_api::analytics::BondFailures::attached(bonds)))),
        };
        let shutdown_ocr = Arc::downgrade(&provider);
        let _shutdown = LifecycleClient::new(bonds).register_shutdown_hook(Hook {
            name: "ocr".into(),
            timeout: Some(Duration::from_secs(5)),
            order: 20,
            run: Arc::new(move |_| {
                let provider = shutdown_ocr.upgrade();
                Box::pin(async move {
                    if let Some(provider) = provider {
                        provider.dispose().await.map_err(|error| error.to_string())?;
                    }
                    Ok(())
                })
            }),
        });
        bonds.bond(OCR, provider);
        Ok(())
    }
}

fn ocr_ai_provider(bonds: &Registry, settings: &dyn ConfigProvider) -> Result<Arc<dyn AiProvider>, io::Error> {
    let configured = settings.get("MOLECULE_OCR_AI_PROVIDER");
    let named = configured.as_ref().map(|name| name.expose().trim()).filter(|name| !name.is_empty());
    let provider = match named {
        Some(name) => bonds.get_named(AI, name),
        None => bonds.get(AI).or_else(|| {
            let mut providers = bonds.named_in_order(AI).into_iter();
            let (_, only) = providers.next()?;
            providers.next().is_none().then_some(only)
        }),
    };
    provider.ok_or_else(|| io::Error::other("inject a compatible AI provider and set MOLECULE_OCR_AI_PROVIDER when several are available"))
}

#[cfg(test)]
mod ocr_tests {
    use super::*;
    use molecule_api::{http::HttpError, ocr::{Input, Options}};

    #[tokio::test]
    async fn ocr_bonds_exclusively_and_checks_required_configuration() {
        let settings = molecule_api_config_env::Env::from_values(Default::default()).unwrap();
        let bonds = Arc::new(Registry::default());
        for name in ["${OCR_LLM}", "${OCR_TELEOCR}", "${OCR_MOLECULE}"] {
            let config = Config { database: DatabaseProvider::Sqlite, injected: vec![name.into()] };
            config.expect_bonds(&bonds);
            assert!(bonds.validate_bonds().unwrap_err().missing.contains(&OCR.name()));
            assert!(config.bond_ocr(&bonds, &settings).is_err());
            assert!(!bonds.is_bonded(OCR));
        }
        let config = Config {
            database: DatabaseProvider::Sqlite,
            injected: vec!["${OCR_TESSERACT}".into(), "${OCR_TEXTRACT}".into()],
        };
        assert!(config.bond_ocr(&bonds, &settings).is_err());
        let config = Config { database: DatabaseProvider::Sqlite, injected: vec!["${OCR_TESSERACT}".into()] };
        config.bond_ocr(&bonds, &settings).unwrap();
        let provider = bonds.require(OCR).unwrap();
        assert_eq!(provider.name(), "tesseract");
        config.bond_ocr(&bonds, &settings).unwrap();
        assert!(Arc::ptr_eq(&provider, &bonds.require(OCR).unwrap()));
        assert!(matches!(provider.recognize(Input { data: b"rust-invalid", mime_type: "image/png" }, &Options::default()).await, Err(HttpError::InvalidRequest)));
    }

    #[tokio::test]
    #[ignore = "requires native Tesseract, English traineddata, and a verifier image"]
    async fn generated_ocr_recognizes_the_live_tesseract_fixture() {
        let config: Config = serde_json::from_str(include_str!("../molecule.rust.json")).unwrap();
        let settings = molecule_api_config_env::Env::from_values([
            ("TESSERACT_PATH".to_owned(), SecretValue::new(std::env::var("MOLECULE_TEST_TESSERACT").unwrap())),
        ].into_iter().collect()).unwrap();
        let bonds = Arc::new(Registry::default());
        config.bond_ocr(&bonds, &settings).unwrap();
        let input = tokio::fs::read(std::env::var_os("MOLECULE_RUST_TEST_OCR_IMAGE").unwrap()).await.unwrap();
        let recognized = bonds.require(OCR).unwrap().recognize(Input { data: &input, mime_type: "image/png" }, &Options::default()).await.unwrap();
        assert_eq!(recognized.text.trim(), "RUST OCR FIXTURE");
        assert_eq!(recognized.pages.len(), 1);
        assert_eq!(recognized.pages[0].text, recognized.text);
    }
}
`
