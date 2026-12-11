package main

import (
	"context"
	"crypto/rand"
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"errors"
	"net"
	"net/http"
	"net/http/httptest"
	"net/url"
	"os"
	"slices"
	"strings"
	"sync"
	"testing"
	"time"

	"github.com/molecule-dev/molecule/go/core/vectorstore"
)

const (
	vectorProbeFirst   = "go-vector-first"
	vectorProbeOther   = "go-vector-other"
	vectorProbeAtomic  = "go-vector-atomic"
	vectorProbeContent = "go-vector-content"
	vectorProbeMatch   = "go-vector-match"
	vectorProbeToken   = "go-vector-synthetic-bearer"
	vectorProbeID      = "go-vector-collection-id"
	vectorProbeTenant  = "go-vector-tenant"
	vectorProbeDB      = "go-vector-database"
	vectorProbeBase    = "/api/v2/tenants/" + vectorProbeTenant + "/databases/" + vectorProbeDB + "/collections"
)

func TestVectorStoreProvider(t *testing.T) {
	mode := os.Getenv("GO_MLCL_VECTOR_MODE")
	switch mode {
	case "":
		t.Skip("vector store verifier mode was not set")
	case "core":
		t.Setenv("PGVECTOR_URL", "sqlite://go-vector-unused")
		t.Setenv("CHROMA_URL", "http://go-vector-unused.invalid")
		application, err := newApplication(t.Context())
		if err != nil {
			t.Fatal("core-only vector app did not start")
		}
		t.Cleanup(func() { _ = application.Close() })
		if _, err := vectorstore.RequireProvider(application.Registry()); !errors.Is(err, vectorstore.ErrUnbonded) {
			t.Fatal("core-only app installed an implicit vector provider")
		}
		verifyVectorRoutes(t, application)
	case "memory", "pgvector":
		verifyLocalVectorStore(t, mode)
	case "chroma":
		verifyChromaStore(t)
	case "pinecone":
		verifyPineconeStore(t)
	default:
		t.Fatal("unknown vector store verifier mode")
	}
}

type vectorProbeApp interface{ Close() error }

func openVectorProbe(t *testing.T, mode string) (vectorProbeApp, vectorstore.Provider) {
	t.Helper()
	application, err := newApplication(t.Context())
	if err != nil {
		t.Fatal("configured vector app did not start")
	}
	provider, err := vectorstore.RequireProvider(application.Registry())
	if err != nil || provider.Name() != mode {
		_ = application.Close()
		t.Fatal("app did not bond the selected vector provider")
	}
	credentials := map[string]string{"chroma": "CHROMA_API_KEY", "pgvector": "PGVECTOR_URL", "pinecone": "PINECONE_API_KEY"}
	if credential, ok := credentials[mode]; ok {
		required := mode != "chroma"
		definitions := application.Secrets().Definitions([]string{credential})
		if len(definitions) != 1 || definitions[0].Key != credential || definitions[0].Required == nil ||
			*definitions[0].Required != required || definitions[0].Default != nil {
			_ = application.Close()
			t.Fatal("vector provider did not register its server-side credential metadata")
		}
	}
	verifyVectorRoutes(t, application)
	return application, provider
}

func verifyVectorRoutes(t *testing.T, app http.Handler) {
	t.Helper()
	for path, expected := range map[string]int{"/health/live": http.StatusOK, "/api/vector-store/collections": http.StatusNotFound} {
		response := httptest.NewRecorder()
		app.ServeHTTP(response, httptest.NewRequest(http.MethodGet, path, nil))
		if response.Code != expected {
			t.Fatal("vector fixture unexpectedly changed the application's public routes")
		}
	}
}

func vectorProbeName() string { return "go-vector-" + strings.ToLower(rand.Text()) }

func requireVectorProbeNamespace(t *testing.T) string {
	t.Helper()
	namespace := os.Getenv("VECTOR_STORE_NAMESPACE")
	if !strings.HasPrefix(namespace, "go-") || len(namespace) <= len("go-") {
		t.Fatal("vector verifier requires an isolated go-prefixed namespace")
	}
	return namespace
}

func verifyLocalVectorStore(t *testing.T, mode string) {
	t.Helper()
	if mode == "pgvector" {
		address := os.Getenv("PGVECTOR_URL")
		vectorDB, err := url.Parse(address)
		if err != nil || !strings.HasPrefix(strings.TrimPrefix(vectorDB.Path, "/"), "go-") {
			t.Fatal("pgvector verifier requires a dedicated go-prefixed database")
		}
		if appDB, err := url.Parse(os.Getenv("DATABASE_URL")); err != nil || appDB.Path == vectorDB.Path {
			t.Fatal("pgvector verifier requires a different database from the main app")
		}
		namespace := requireVectorProbeNamespace(t)
		t.Setenv("PGVECTOR_URL", "")
		expectVectorStartupFailure(t, "PGVECTOR_URL", "")
		const invalid = "sqlite://go-vector-unsafe"
		t.Setenv("PGVECTOR_URL", invalid)
		expectVectorStartupFailure(t, "PGVECTOR_URL", invalid)
		t.Setenv("PGVECTOR_URL", address)
		t.Setenv("VECTOR_STORE_NAMESPACE", "")
		expectVectorStartupFailure(t, "VECTOR_STORE_NAMESPACE", "")
		t.Setenv("VECTOR_STORE_NAMESPACE", namespace)
	}

	application, provider := openVectorProbe(t, mode)
	t.Cleanup(func() {
		if application != nil {
			_ = application.Close()
		}
	})
	name := vectorProbeName()
	createVectorProbe(t, provider, name)
	cleanupProvider := provider
	t.Cleanup(func() { removeVectorProbe(t, cleanupProvider, name) })
	verifyVectorData(t, provider, name)
	if names, err := provider.Collections(t.Context()); err != nil || !slices.Contains(names, name) {
		t.Fatal("vector collection was not visible in its own namespace")
	}
	if mode == "pgvector" {
		t.Run("other namespace", func(t *testing.T) {
			t.Setenv("VECTOR_STORE_NAMESPACE", vectorProbeName())
			otherApp, other := openVectorProbe(t, mode)
			t.Cleanup(func() { _ = otherApp.Close() })
			if names, err := other.Collections(t.Context()); err != nil || len(names) != 0 {
				t.Fatal("pgvector exposed data across two project namespaces")
			}
		})
	}
	if err := application.Close(); err != nil {
		t.Fatal("vector app did not close")
	}
	application = nil
	if mode == "pgvector" {
		if _, err := provider.Fetch(t.Context(), name, []string{vectorProbeFirst}); err == nil {
			t.Fatal("app close left the pgvector pool open")
		}
	}
	application, reopened := openVectorProbe(t, mode)
	rows, err := reopened.Fetch(t.Context(), name, []string{vectorProbeFirst})
	if mode == "memory" {
		if err != nil || len(rows) != 0 {
			t.Fatal("separate apps unexpectedly shared in-memory vectors")
		}
		return
	}
	cleanupProvider = reopened
	if err != nil || len(rows) != 1 || rows[0].ID != vectorProbeFirst || rows[0].Content == nil || *rows[0].Content != vectorProbeContent {
		t.Fatal("pgvector did not preserve the owned record across app reopen")
	}
}

func verifyChromaStore(t *testing.T) {
	t.Helper()
	namespace := requireVectorProbeNamespace(t)
	liveURL := os.Getenv("MOLECULE_TEST_CHROMA_URL")
	t.Run("loopback wire and bearer", func(t *testing.T) {
		name := vectorProbeName()
		hash := sha256.Sum256([]byte(namespace))
		prefix := "go-" + hex.EncodeToString(hash[:10]) + "-"
		fixture := &chromaVectorProbe{name: prefix + name, redirect: prefix + "go-vector-redirect"}
		stub := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) { fixture.serve(t, w, r) }))
		t.Cleanup(stub.Close)
		installChromaProbeTransport(t, stub.URL, stub.Client().Transport, func(r *http.Request) bool {
			return r.URL.Path != "/go-vector-forbidden"
		})
		t.Setenv("CHROMA_API_KEY", vectorProbeToken)
		t.Setenv("CHROMA_TENANT", vectorProbeTenant)
		t.Setenv("CHROMA_DATABASE", vectorProbeDB)
		for _, address := range []string{"", "http://go-vector-unsafe.invalid", "https://go-user:go-private@go-vector-unsafe.invalid"} {
			t.Setenv("CHROMA_URL", address)
			expectVectorStartupFailure(t, "CHROMA_URL", address)
		}
		t.Setenv("CHROMA_URL", stub.URL)
		for key, value := range map[string]string{"CHROMA_TENANT": vectorProbeTenant, "CHROMA_DATABASE": vectorProbeDB} {
			const invalid = "../go-vector-outside-scope"
			t.Setenv(key, invalid)
			expectVectorStartupFailure(t, key, invalid)
			t.Setenv(key, value)
		}
		const invalidToken = "go-vector invalid bearer"
		t.Setenv("CHROMA_API_KEY", invalidToken)
		expectVectorStartupFailure(t, "CHROMA_API_KEY", invalidToken)
		t.Setenv("CHROMA_API_KEY", vectorProbeToken)
		app, provider := openVectorProbe(t, "chroma")
		t.Cleanup(func() { _ = app.Close() })
		createVectorProbe(t, provider, name)
		t.Cleanup(func() { removeVectorProbe(t, provider, name) })
		verifyVectorData(t, provider, name)
		if _, err := provider.Fetch(t.Context(), "go-vector-redirect", []string{vectorProbeFirst}); err == nil ||
			strings.Contains(err.Error(), vectorProbeToken) || strings.Contains(err.Error(), "go-vector-forbidden") {
			t.Fatal("Chroma did not refuse its same-origin redirect safely")
		}
		fixture.mu.Lock()
		defer fixture.mu.Unlock()
		if fixture.redirects != 1 {
			t.Fatal("Chroma did not reach the intentional redirect fixture")
		}
	})
	if liveURL == "" {
		return
	}
	t.Run("live isolated collection", func(t *testing.T) {
		endpoint, err := url.Parse(liveURL)
		if err != nil || endpoint.User != nil || (endpoint.Scheme != "http" && endpoint.Scheme != "https") ||
			(!strings.EqualFold(endpoint.Hostname(), "localhost") && !net.ParseIP(endpoint.Hostname()).IsLoopback()) {
			t.Fatal("live Chroma verification requires an explicit loopback service")
		}
		t.Setenv("CHROMA_URL", liveURL)
		t.Setenv("CHROMA_API_KEY", "")
		t.Setenv("CHROMA_TENANT", "default_tenant")
		t.Setenv("CHROMA_DATABASE", "default_database")
		name := vectorProbeName()
		hash := sha256.Sum256([]byte(namespace))
		const base = "/api/v2/tenants/default_tenant/databases/default_database/collections"
		owned := base + "/go-" + hex.EncodeToString(hash[:10]) + "-" + name
		installChromaProbeTransport(t, endpoint.Scheme+"://"+endpoint.Host, http.DefaultTransport, func(r *http.Request) bool {
			if r.Header.Get("Authorization") != "" {
				return false
			}
			switch r.Method {
			case http.MethodGet, http.MethodDelete:
				return r.URL.Path == owned
			case http.MethodPost:
				return r.URL.Path == base || strings.HasPrefix(r.URL.Path, base+"/")
			default:
				return false
			}
		})
		app, provider := openVectorProbe(t, "chroma")
		t.Cleanup(func() { _ = app.Close() })
		createVectorProbe(t, provider, name)
		t.Cleanup(func() { removeVectorProbe(t, provider, name) })
		verifyVectorData(t, provider, name)
	})
}

func verifyPineconeStore(t *testing.T) {
	t.Helper()
	const (
		prefix = "go-vector-pinecone-"
		name   = "fixture"
		index  = prefix + name
		host   = "go-vector-pinecone.pinecone.io"
	)
	for key, setting := range map[string]string{
		"PINECONE_API_KEY": vectorProbeToken, "PINECONE_INDEX_PREFIX": prefix,
		"PINECONE_CLOUD": "gcp", "PINECONE_REGION": "us-central1",
	} {
		t.Setenv(key, setting)
	}
	t.Setenv("PINECONE_API_KEY", "")
	expectVectorStartupFailure(t, "PINECONE_API_KEY", "")
	t.Setenv("PINECONE_API_KEY", vectorProbeToken)
	t.Setenv("PINECONE_INDEX_PREFIX", "")
	expectVectorStartupFailure(t, "PINECONE_INDEX_PREFIX", "")
	t.Setenv("PINECONE_INDEX_PREFIX", "GO-INVALID")
	expectVectorStartupFailure(t, "PINECONE_INDEX_PREFIX", "GO-INVALID")
	t.Setenv("PINECONE_INDEX_PREFIX", prefix)
	var mu sync.Mutex
	var existed bool
	var stored json.RawMessage
	stub := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, request *http.Request) {
		mu.Lock()
		defer mu.Unlock()
		if request.Header.Get("Api-Key") != vectorProbeToken || request.Header.Get("X-Pinecone-Api-Version") != "2026-04" {
			t.Error("Pinecone did not send the expected credential and API version headers")
			w.WriteHeader(http.StatusUnauthorized)
			return
		}
		w.Header().Set("Content-Type", "application/json")
		write := func(value any) { _ = json.NewEncoder(w).Encode(value) }
		descriptor := map[string]any{
			"name": index, "dimension": 2, "metric": "cosine", "host": host, "status": map[string]bool{"ready": true},
		}
		switch request.Method + " " + request.URL.Path {
		case "GET /indexes":
			if existed {
				write(map[string]any{"indexes": []any{descriptor, map[string]string{"name": "outside-fixture"}}})
				return
			}
			write(map[string]any{"indexes": []any{}})
		case "GET /indexes/" + index:
			if existed {
				write(descriptor)
				return
			}
			w.WriteHeader(http.StatusNotFound)
		case "POST /indexes":
			var input struct {
				Name, Metric string
				Dimension    int
				Spec         struct {
					Serverless struct{ Cloud, Region string }
				}
			}
			if json.NewDecoder(request.Body).Decode(&input) != nil || input.Name != index || input.Metric != "cosine" ||
				input.Dimension != 2 || input.Spec.Serverless.Cloud != "gcp" || input.Spec.Serverless.Region != "us-central1" {
				t.Error("Pinecone create did not preserve the app prefix and serverless configuration")
				w.WriteHeader(http.StatusBadRequest)
				return
			}
			existed = true
			write(descriptor)
		case "POST /vectors/upsert":
			var body struct{ Vectors []json.RawMessage }
			if !existed || json.NewDecoder(request.Body).Decode(&body) != nil || len(body.Vectors) != 1 {
				t.Error("Pinecone did not upsert one record in its owned index")
				w.WriteHeader(http.StatusBadRequest)
				return
			}
			stored = body.Vectors[0]
			write(map[string]int{"upsertedCount": 1})
		case "GET /vectors/fetch":
			if request.URL.Query().Get("ids") != vectorProbeFirst || !existed || stored == nil {
				t.Error("Pinecone did not fetch its owned record")
				w.WriteHeader(http.StatusBadRequest)
				return
			}
			write(map[string]any{"vectors": map[string]json.RawMessage{vectorProbeFirst: stored}})
		case "DELETE /indexes/" + index:
			existed, stored = false, nil
			w.WriteHeader(http.StatusNoContent)
		default:
			t.Error("Pinecone sent an unexpected fixture operation or index")
			w.WriteHeader(http.StatusNotFound)
		}
	}))
	defer stub.Close()
	original := http.DefaultTransport
	defer func() { http.DefaultTransport = original }()
	local, err := url.Parse(stub.URL)
	if err != nil {
		t.Fatal(err)
	}
	http.DefaultTransport = chromaVectorProbeTransport(func(request *http.Request) (*http.Response, error) {
		if request.URL.Scheme != "https" || (request.URL.Host != "api.pinecone.io" && request.URL.Host != host) {
			t.Error("Pinecone attempted to send credentials outside the scoped fixture")
			return nil, errors.New("unexpected Pinecone fixture destination")
		}
		clone := request.Clone(request.Context())
		clone.URL.Scheme, clone.URL.Host, clone.Host = local.Scheme, local.Host, local.Host
		return original.RoundTrip(clone)
	})
	application, provider := openVectorProbe(t, "pinecone")
	defer application.Close()
	createVectorProbe(t, provider, name)
	defer removeVectorProbe(t, provider, name)
	if names, err := provider.Collections(t.Context()); err != nil || !slices.Equal(names, []string{name}) {
		t.Fatal("Pinecone did not scope the collection list to its own prefix")
	}
	content := vectorProbeContent
	if err := provider.Upsert(t.Context(), name, []vectorstore.Record{
		{ID: vectorProbeFirst, Embedding: []float64{1, 0}, Content: &content},
	}); err != nil {
		t.Fatal("Pinecone upsert failed")
	}
	if records, err := provider.Fetch(t.Context(), name, []string{vectorProbeFirst}); err != nil || len(records) != 1 ||
		records[0].ID != vectorProbeFirst || records[0].Content == nil || *records[0].Content != content {
		t.Fatal("Pinecone did not preserve the owned record")
	}
}

func expectVectorStartupFailure(t *testing.T, key, invalid string) {
	t.Helper()
	application, err := newApplication(t.Context())
	if err == nil {
		_ = application.Close()
		t.Fatal("vector app accepted invalid provider configuration")
	}
	if !strings.Contains(err.Error(), key) || strings.Contains(err.Error(), vectorProbeToken) ||
		(invalid != "" && strings.Contains(err.Error(), invalid)) {
		t.Fatal("vector startup error did not identify its setting safely")
	}
}

func createVectorProbe(t *testing.T, provider vectorstore.Provider, name string) {
	t.Helper()
	ctx := t.Context()
	if provider.Name() == "chroma" {
		if _, err := provider.Fetch(ctx, name, []string{vectorProbeFirst}); !errors.Is(err, vectorstore.ErrMissingCollection) {
			t.Fatal("cannot establish ownership of a fresh Chroma collection")
		}
	}
	if err := provider.Create(ctx, vectorstore.Collection{Name: name, Dimension: 2, Metric: vectorstore.Cosine}); err != nil {
		t.Fatal("could not create the owned vector collection")
	}
}

func removeVectorProbe(t *testing.T, provider vectorstore.Provider, name string) {
	t.Helper()
	ctx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
	defer cancel()
	if err := provider.DeleteCollection(ctx, name); err != nil {
		t.Error("could not remove the owned vector fixture collection")
		return
	}
	if _, err := provider.Query(ctx, vectorstore.Query{Collection: name, Embedding: []float64{1, 0}}); !errors.Is(err, vectorstore.ErrMissingCollection) {
		t.Error("deleted vector collection remained accessible")
	}
}

func verifyVectorData(t *testing.T, provider vectorstore.Provider, name string) {
	t.Helper()
	ctx := t.Context()
	if err := provider.Create(ctx, vectorstore.Collection{Name: name, Dimension: 2, Metric: vectorstore.Cosine}); err != nil {
		t.Fatal("vector collection creation was not idempotent")
	}
	if err := provider.Create(ctx, vectorstore.Collection{Name: name, Dimension: 3, Metric: vectorstore.Cosine}); !errors.Is(err, vectorstore.ErrDimension) {
		t.Fatal("vector collection accepted a conflicting dimension")
	}
	content := vectorProbeContent
	records := []vectorstore.Record{
		{ID: vectorProbeFirst, Embedding: []float64{1, 0}, Content: &content, Metadata: map[string]any{"kind": vectorProbeMatch}},
		{ID: vectorProbeOther, Embedding: []float64{0, 1}, Metadata: map[string]any{"kind": "go-vector-excluded"}},
	}
	if err := provider.Upsert(ctx, name, records); err != nil {
		t.Fatal("vector upsert failed")
	}
	if err := provider.Upsert(ctx, name, []vectorstore.Record{
		{ID: vectorProbeAtomic, Embedding: []float64{1, 0}}, {ID: "go-vector-wrong-size", Embedding: []float64{1}},
	}); !errors.Is(err, vectorstore.ErrDimension) {
		t.Fatal("vector batch did not reject an incompatible embedding")
	}
	rows, err := provider.Fetch(ctx, name, []string{vectorProbeAtomic, vectorProbeFirst})
	if err != nil || len(rows) != 1 || rows[0].ID != vectorProbeFirst || !slices.Equal(rows[0].Embedding, []float64{1, 0}) ||
		rows[0].Content == nil || *rows[0].Content != content || rows[0].Metadata["kind"] != vectorProbeMatch {
		t.Fatal("vector fetch changed stored data or committed an invalid batch")
	}
	minimum := 0.99
	results, err := provider.Query(ctx, vectorstore.Query{Collection: name, Embedding: []float64{1, 0}, TopK: 2, MinScore: &minimum,
		Filters: []vectorstore.Filter{{Field: "kind", Operator: "eq", Value: vectorProbeMatch}},
	})
	if err != nil || len(results) != 1 || results[0].Record.ID != vectorProbeFirst || results[0].Score < minimum {
		t.Fatal("vector similarity query did not return the filtered match")
	}
	if err := provider.Delete(ctx, name, []string{vectorProbeOther}); err != nil {
		t.Fatal("could not delete the owned vector record")
	}
	if rows, err := provider.Fetch(ctx, name, []string{vectorProbeOther}); err != nil || len(rows) != 0 {
		t.Fatal("deleted vector record remained visible")
	}
}

type chromaVectorProbeTransport func(*http.Request) (*http.Response, error)

func (transport chromaVectorProbeTransport) RoundTrip(request *http.Request) (*http.Response, error) {
	return transport(request)
}

func installChromaProbeTransport(t *testing.T, origin string, transport http.RoundTripper, allow func(*http.Request) bool) {
	t.Helper()
	original := http.DefaultTransport
	http.DefaultTransport = chromaVectorProbeTransport(func(request *http.Request) (*http.Response, error) {
		if request.URL.Scheme+"://"+request.URL.Host != origin || !allow(request) {
			t.Error("Chroma attempted a request outside its expected origin or path")
			return nil, errors.New("unexpected Chroma fixture destination")
		}
		return transport.RoundTrip(request)
	})
	t.Cleanup(func() { http.DefaultTransport = original })
}

type chromaVectorProbe struct {
	mu             sync.Mutex
	name, redirect string
	dimension      int
	redirects      int
	records        map[string]chromaVectorProbeRecord
}

type chromaVectorProbeRecord struct {
	embedding []float64
	metadata  map[string]any
}

func (probe *chromaVectorProbe) serve(t *testing.T, w http.ResponseWriter, r *http.Request) {
	probe.mu.Lock()
	defer probe.mu.Unlock()
	bad := func() {
		t.Error("Chroma sent an unexpected v2 operation, scope, or payload")
		w.WriteHeader(http.StatusBadRequest)
	}
	if r.Header.Get("Authorization") != "Bearer "+vectorProbeToken {
		bad()
		return
	}
	if r.Method == http.MethodGet && r.URL.Path == vectorProbeBase+"/"+probe.redirect {
		probe.redirects++
		w.Header().Set("Location", "/go-vector-forbidden")
		w.WriteHeader(http.StatusTemporaryRedirect)
		return
	}
	w.Header().Set("Content-Type", "application/json")
	collection := func() {
		_ = json.NewEncoder(w).Encode(map[string]any{"id": vectorProbeID, "name": probe.name,
			"metadata": map[string]any{"_mol_dimension": probe.dimension, "_mol_metric": "cosine"}})
	}
	switch {
	case r.Method == http.MethodPost && r.URL.Path == vectorProbeBase:
		var input struct {
			Name        string
			GetOrCreate bool `json:"get_or_create"`
			Metadata    struct {
				Dimension int    `json:"_mol_dimension"`
				Metric    string `json:"_mol_metric"`
			}
		}
		if json.NewDecoder(r.Body).Decode(&input) != nil || input.Name != probe.name || !input.GetOrCreate ||
			(input.Metadata.Dimension != 2 && input.Metadata.Dimension != 3) || input.Metadata.Metric != "cosine" {
			bad()
			return
		}
		if probe.dimension == 0 {
			probe.dimension = input.Metadata.Dimension
			probe.records = make(map[string]chromaVectorProbeRecord)
		}
		collection()
	case r.Method == http.MethodGet && r.URL.Path == vectorProbeBase+"/"+probe.name:
		if probe.dimension == 0 {
			w.WriteHeader(http.StatusNotFound)
			return
		}
		collection()
	case r.Method == http.MethodDelete && r.URL.Path == vectorProbeBase+"/"+probe.name && probe.dimension != 0:
		probe.dimension, probe.records = 0, nil
		w.WriteHeader(http.StatusNoContent)
	case r.Method == http.MethodPost && strings.HasPrefix(r.URL.Path, vectorProbeBase+"/"+vectorProbeID+"/") && probe.dimension != 0:
		if !probe.command(w, r) {
			bad()
		}
	default:
		bad()
	}
}

func (probe *chromaVectorProbe) command(w http.ResponseWriter, r *http.Request) bool {
	var body struct {
		IDs        []string
		Embeddings [][]float64
		Metadatas  []map[string]any
		Query      [][]float64 `json:"query_embeddings"`
		TopK       int         `json:"n_results"`
		Where      map[string]map[string]any
	}
	if json.NewDecoder(r.Body).Decode(&body) != nil {
		return false
	}
	for _, id := range body.IDs {
		if !strings.HasPrefix(id, "go-vector-") {
			return false
		}
	}
	switch strings.TrimPrefix(r.URL.Path, vectorProbeBase+"/"+vectorProbeID+"/") {
	case "upsert":
		if len(body.IDs) != 2 || len(body.Embeddings) != 2 || len(body.Metadatas) != 2 ||
			body.IDs[0] != vectorProbeFirst || body.IDs[1] != vectorProbeOther || body.Metadatas[0]["_content"] != vectorProbeContent {
			return false
		}
		for i, id := range body.IDs {
			probe.records[id] = chromaVectorProbeRecord{embedding: body.Embeddings[i], metadata: body.Metadatas[i]}
		}
	case "get":
		ids, embeddings, metadata := []string{}, [][]float64{}, []map[string]any{}
		for _, id := range body.IDs {
			if record, ok := probe.records[id]; ok {
				ids = append(ids, id)
				embeddings = append(embeddings, record.embedding)
				metadata = append(metadata, record.metadata)
			}
		}
		_ = json.NewEncoder(w).Encode(map[string]any{"ids": ids, "embeddings": embeddings, "metadatas": metadata})
		return true
	case "query":
		if body.TopK != 2 || len(body.Query) != 1 || !slices.Equal(body.Query[0], []float64{1, 0}) || body.Where["kind"]["$eq"] != vectorProbeMatch {
			return false
		}
		record := probe.records[vectorProbeFirst]
		_ = json.NewEncoder(w).Encode(map[string]any{"ids": [][]string{{vectorProbeFirst}}, "embeddings": [][][]float64{{record.embedding}},
			"metadatas": [][]map[string]any{{record.metadata}}, "distances": [][]float64{{0}}})
		return true
	case "delete":
		if !slices.Equal(body.IDs, []string{vectorProbeOther}) {
			return false
		}
		delete(probe.records, vectorProbeOther)
	default:
		return false
	}
	w.WriteHeader(http.StatusNoContent)
	return true
}
