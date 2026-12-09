package main

import (
	"errors"
	"io"
	"net/http"
	"net/http/httptest"
	"net/url"
	"os"
	"strings"
	"sync/atomic"
	"testing"

	"github.com/molecule-dev/molecule/go/core/geolocation"
)

type geolocationFixtureTransport func(*http.Request) (*http.Response, error)

func (transport geolocationFixtureTransport) RoundTrip(request *http.Request) (*http.Response, error) {
	return transport(request)
}

const (
	geoTokenKey      = "MAPBOX_ACCESS_TOKEN"
	geoFixtureToken  = "go-mapbox-fixture-key"
	geoForward       = "go-geolocation-forward"
	geoSuggest       = "go-geolocation-suggest"
	geoThrottle      = "go-geolocation-throttle"
	geoRedirect      = "go-geolocation-redirect"
	geoRedirectPath  = "/go-geolocation-forbidden"
	geoPrivateBody   = "go-geolocation-private-response"
	geoMapboxForward = "/search/geocode/v6/forward"
	geoMapboxReverse = "/search/geocode/v6/reverse"
	geoMapboxSuggest = "/search/searchbox/v1/suggest"
)

func TestGeolocationProvider(t *testing.T) {
	mode := os.Getenv("GO_MLCL_GEOLOCATION_MODE")
	switch mode {
	case "":
		t.Skip("geolocation verifier mode was not set")
	case "core", "mapbox", "photon":
	default:
		t.Fatal("unknown geolocation verifier mode")
	}
	t.Setenv(geoTokenKey, "")
	t.Setenv("PHOTON_BASE_URL", "")
	t.Setenv("PHOTON_LANG", "")
	if mode == "core" {
		application, err := newApplication(t.Context())
		if err != nil {
			t.Fatal("core-only geolocation app did not start")
		}
		t.Cleanup(func() { _ = application.Close() })
		service := geolocation.New(application.Registry())
		if _, err := service.GetProvider(); !errors.Is(err, geolocation.ErrUnbonded) {
			t.Fatal("core-only app installed a geolocation provider")
		}
		return
	}

	var requests, unexpectedOutbound atomic.Int32
	stub := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		requests.Add(1)
		verifyGeolocationRequest(t, mode, w, r)
	}))
	t.Cleanup(stub.Close)
	target, err := url.Parse(stub.URL)
	if err != nil {
		t.Fatal("invalid geolocation loopback fixture")
	}
	original := http.DefaultTransport
	http.DefaultTransport = geolocationFixtureTransport(func(request *http.Request) (*http.Response, error) {
		path := request.URL.Path
		allowed := request.URL.Scheme == target.Scheme && request.URL.Host == target.Host && (path == "/api" || path == "/reverse")
		if mode == "mapbox" {
			allowed = request.URL.Scheme == "https" && request.URL.Host == "api.mapbox.com" &&
				(path == geoMapboxForward || path == geoMapboxReverse || path == geoMapboxSuggest)
		}
		if !allowed {
			unexpectedOutbound.Add(1)
			return nil, errors.New("unexpected geolocation request")
		}
		local := request.Clone(request.Context())
		local.URL.Scheme, local.URL.Host, local.Host = target.Scheme, target.Host, target.Host
		return stub.Client().Transport.RoundTrip(local)
	})
	t.Cleanup(func() { http.DefaultTransport = original })

	key, invalid := "PHOTON_BASE_URL", "http://go-geolocation.invalid"
	if mode == "mapbox" {
		key, invalid = geoTokenKey, "go-mapbox-malformed token"
		t.Setenv("MAPBOX_BASE_URL", stub.URL)
	}
	for _, value := range []string{"", invalid} {
		t.Setenv(key, value)
		application, err := newApplication(t.Context())
		if err == nil {
			_ = application.Close()
			t.Fatal("geolocation app started with missing or invalid configuration")
		}
		if !strings.Contains(err.Error(), key) || strings.Contains(err.Error(), invalid) {
			t.Fatal("geolocation startup error did not identify its setting safely")
		}
	}
	if mode == "mapbox" {
		// Remove the process override so the scaffold's secrets provider reads the fixture .env.
		if err := os.Unsetenv(geoTokenKey); err != nil {
			t.Fatal("could not clear the geolocation token override")
		}
	} else {
		t.Setenv("PHOTON_BASE_URL", stub.URL)
	}
	application, err := newApplication(t.Context())
	if err != nil {
		t.Fatal("configured geolocation app did not start")
	}
	t.Cleanup(func() { _ = application.Close() })
	definitions := application.Secrets().Definitions([]string{geoTokenKey})
	if mode == "mapbox" {
		if len(definitions) != 1 || definitions[0].Key != geoTokenKey || definitions[0].Required == nil ||
			!*definitions[0].Required || definitions[0].HelpURL == "" || definitions[0].Default != nil {
			t.Fatal("Mapbox did not declare a required server-side credential")
		}
		if token, err := application.Secrets().GetRequired(t.Context(), geoTokenKey); err != nil || token != geoFixtureToken {
			t.Fatal("Mapbox secrets provider did not read the private dotenv fixture")
		}
	} else if len(definitions) != 0 {
		t.Fatal("Photon installed a Mapbox secret declaration")
	}

	verifyGeolocationContract(t, mode, geolocation.New(application.Registry()))
	if requests.Load() != 5 || unexpectedOutbound.Load() != 0 {
		t.Fatal("geolocation attempted an unexpected outbound request")
	}
}

func verifyGeolocationContract(t *testing.T, mode string, service *geolocation.Service) {
	t.Helper()
	ctx := t.Context()
	point := geolocation.Coordinates{Lat: 59.44, Lng: 24.75}
	placeID, address, secondary := "go-geolocation-place", "go-geolocation address", "go-geolocation-city"
	if mode == "photon" {
		placeID = "photon:n42"
		address = "go-geolocation-title, go-geolocation-city, go-geolocation-country"
		secondary = "go-geolocation-city, go-geolocation-country"
	}
	assertMatch := func(operation string, results []geolocation.Result, err error) {
		t.Helper()
		if err != nil || len(results) != 1 || results[0].Coordinates != point || results[0].PlaceID != placeID ||
			results[0].FormattedAddress != address || results[0].Components.CountryCode != "EE" ||
			results[0].Components.City != "go-geolocation-city" {
			t.Fatalf("geolocation %s did not normalize the vendor response", operation)
		}
	}
	forward, err := service.Geocode(ctx, geoForward)
	assertMatch("forward lookup", forward, err)
	reverse, err := service.ReverseGeocode(ctx, point)
	assertMatch("reverse lookup", reverse, err)
	options := geolocation.AutocompleteOptions{
		Location: &point, RadiusMetres: 5000, Countries: []string{"ee"}, Limit: 3, Language: "en",
		SessionToken: "go-geolocation-session",
	}
	suggestions, err := service.Autocomplete(ctx, geoSuggest, options)
	if err != nil || len(suggestions) != 1 || suggestions[0].PlaceID != placeID ||
		suggestions[0].MainText != "go-geolocation-title" || suggestions[0].SecondaryText != secondary ||
		suggestions[0].Description != address {
		t.Fatal("geolocation autocomplete did not normalize the vendor response")
	}
	location := suggestions[0].Location
	if (mode == "mapbox" && location != nil) || (mode == "photon" && (location == nil || *location != point)) {
		t.Fatal("geolocation autocomplete returned unexpected location data")
	}
	for query, expected := range map[string]error{geoRedirect: geolocation.ErrUpstream, geoThrottle: geolocation.ErrRateLimit} {
		if _, err := service.Geocode(ctx, query); !errors.Is(err, expected) || strings.Contains(err.Error(), geoFixtureToken) ||
			strings.Contains(err.Error(), geoPrivateBody) {
			t.Fatal("geolocation failed to classify or redact the upstream error")
		}
	}
	distance, err := service.Distance(geolocation.Coordinates{}, geolocation.Coordinates{Lng: 1}, geolocation.Kilometres)
	if err != nil || !(distance > 111 && distance < 112) {
		t.Fatal("geolocation did not calculate distance")
	}
	if _, err := service.Timezone(ctx, point); !errors.Is(err, geolocation.ErrTimezone) {
		t.Fatal("geolocation did not return an unsupported timezone capability")
	}
}

func verifyGeolocationRequest(t *testing.T, mode string, w http.ResponseWriter, r *http.Request) {
	query := r.URL.Query()
	term := query.Get("q")
	valid := r.Method == http.MethodGet && r.Header.Get("Accept") == "application/json" && r.Header.Get("Authorization") == ""
	forward := term == geoForward || term == geoThrottle || term == geoRedirect
	var body string
	if mode == "mapbox" {
		valid = valid && query.Get("access_token") == geoFixtureToken
		body = `{"features":[{"geometry":{"coordinates":[24.75,59.44]},"properties":
			{"mapbox_id":"go-geolocation-place","full_address":"go-geolocation address","context":
			{"place":{"name":"go-geolocation-city"},"country":{"name":"go-geolocation-country","country_code":"ee"}}}}]}`
		switch r.URL.Path {
		case geoMapboxForward:
			valid = valid && forward
		case geoMapboxReverse:
			valid = valid && term == "" && query.Get("latitude") == "59.44" && query.Get("longitude") == "24.75"
		case geoMapboxSuggest:
			valid = valid && term == geoSuggest && query.Get("limit") == "3" && query.Get("proximity") == "24.75,59.44" &&
				query.Get("country") == "ee" && query.Get("language") == "en" && query.Get("session_token") == "go-geolocation-session"
			body = `{"suggestions":[{"mapbox_id":"go-geolocation-place","name":"go-geolocation-title",
				"place_formatted":"go-geolocation-city","full_address":"go-geolocation address"}]}`
		default:
			valid = false
		}
	} else {
		valid = valid && !query.Has("access_token") && !query.Has("countrycodes") && !query.Has("session_token")
		point := query.Get("lat") == "59.44" && query.Get("lon") == "24.75"
		valid = valid && ((r.URL.Path == "/reverse" && term == "" && point && query.Get("limit") == "1") ||
			(r.URL.Path == "/api" && forward && query.Get("limit") == "10") ||
			(r.URL.Path == "/api" && term == geoSuggest && point && query.Get("limit") == "3" && query.Get("zoom") == "13" && query.Get("lang") == "en"))
		body = `{"features":[{"geometry":{"coordinates":[24.75,59.44]},"properties":
			{"name":"go-geolocation-title","city":"go-geolocation-city","country":"go-geolocation-country",
			"countrycode":"ee","osm_id":42,"osm_type":"N"}}]}`
	}
	if !valid {
		t.Error("geolocation request did not match the expected provider protocol")
		w.WriteHeader(http.StatusBadRequest)
		return
	}
	switch term {
	case geoRedirect:
		http.Redirect(w, r, geoRedirectPath, http.StatusTemporaryRedirect)
	case geoThrottle:
		w.WriteHeader(http.StatusTooManyRequests)
		_, _ = io.WriteString(w, geoPrivateBody)
	default:
		w.Header().Set("Content-Type", "application/json")
		_, _ = io.WriteString(w, body)
	}
}
