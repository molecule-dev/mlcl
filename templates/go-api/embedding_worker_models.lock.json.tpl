{
  "schemaVersion": 1,
  "transformersVersion": "4.3.1",
  "models": {
    "local": {
      "repository": "Xenova/bge-small-en-v1.5",
      "revision": "ea104dacec62c0de699686887e3f920caeb4f3e3",
      "precision": "fp32",
      "files": {
        "config.json": {
          "sha256": "fa73f90bf92c8cace1fbcb709626306f2bdbc9ea3e5b5f94b440df9b6aa56350",
          "size": 683
        },
        "onnx/model.onnx": {
          "sha256": "828e1496d7fabb79cfa4dcd84fa38625c0d3d21da474a00f08db0f559940cf35",
          "size": 133093490
        },
        "special_tokens_map.json": {
          "sha256": "b6d346be366a7d1d48332dbc9fdf3bf8960b5d879522b7799ddba59e76237ee3",
          "size": 125
        },
        "tokenizer.json": {
          "sha256": "d241a60d5e8f04cc1b2b3e9ef7a4921b27bf526d9f6050ab90f9267a1f9e5c66",
          "size": 711396
        },
        "tokenizer_config.json": {
          "sha256": "9261e7d79b44c8195c1cada2b453e55b00aeb81e907a6664974b4d7776172ab3",
          "size": 366
        },
        "vocab.txt": {
          "sha256": "07eced375cec144d27c900241f3e339478dec958f92fddbc551f295c992038a3",
          "size": 231508
        }
      }
    },
    "embeddinggemma": {
      "repository": "onnx-community/embeddinggemma-2-ONNX",
      "revision": "daa72c51243991dfcaf9f9137d2c573d8f7790c0",
      "precision": "q8",
      "files": {
        "config.json": {
          "sha256": "8d011bfe08b5e345bbe0b81e5c6fd02c381920b345b986047bc2a33ce7b90d1d",
          "size": 5031
        },
        "config_sentence_transformers.json": {
          "sha256": "031e56a498d33c349ab489a21885bcfe25b4fcba841149dc99e1e90d4a7c28f5",
          "size": 1565
        },
        "onnx/model_quantized.onnx": {
          "sha256": "d06edd601f851c633a2519304cbeb8dc6170d7ceb61b436625c17fb9b6e74953",
          "size": 495165
        },
        "onnx/model_quantized.onnx_data": {
          "sha256": "278a7ff1248c3618e4bd11a607fc54f7bdc7778854230f3956d3f86bd9db4f3b",
          "size": 313724928
        },
        "preprocessor_config.json": {
          "sha256": "9344893f8d0573a46ebb2ca54c03f56d044cea194c8dcfb1f4d652240ac21daa",
          "size": 560
        },
        "processor_config.json": {
          "sha256": "168f6a08522f3ce5dea596d94d003af2fd691742d4f41fe1f9d8cce76bfbf69c",
          "size": 1788
        },
        "tokenizer.json": {
          "sha256": "4d777ef5bdc1aa36227abdfb77c3e49e7b9c892d16e1b6bda41c393504828be4",
          "size": 32170510
        },
        "tokenizer_config.json": {
          "sha256": "17bd5d6e9364ca49a534e1502076593317c298d4a663623091ed45388f004874",
          "size": 1599
        }
      }
    }
  }
}
