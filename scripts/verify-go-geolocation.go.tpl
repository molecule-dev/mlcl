package main

import (
	"errors"
	"io"
	"net/http"
	"net/http/httptest"
	"net/url"
	"os"
	"strconv"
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
	geoNominatimURL  = "NOMINATIM_BASE_URL"
	geoNominatimUA   = "NOMINATIM_USER_AGENT"
	geoNominatimMail = "NOMINATIM_EMAIL"
	geoFixtureAgent  = "go-nominatim-fixture/1.0"
	geoFixtureEmail  = "go-nominatim-contact@example.invalid"
)

func TestGeolocationProvider(t *testing.T) {
	mode := os.Getenv("GO_MLCL_GEOLOCATION_MODE")
	switch mode {
	case "":
		t.Skip("geolocation verifier mode was not set")
	case "core", "mapbox", "photon", "nominatim":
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
		switch mode {
		case "mapbox":
			allowed = request.URL.Scheme == "https" && request.URL.Host == "api.mapbox.com" &&
				(path == geoMapboxForward || path == geoMapboxReverse || path == geoMapboxSuggest)
		case "nominatim":
			allowed = request.URL.Scheme == target.Scheme && request.URL.Host == target.Host && (path == "/search" || path == "/reverse")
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

	switch mode {
	case "mapbox":
		t.Setenv("MAPBOX_BASE_URL", stub.URL)
		verifyGeolocationStartupSetting(t, geoTokenKey, "go-mapbox-malformed token")
		// Remove the process override so the scaffold's secrets provider reads the fixture .env.
		if err := os.Unsetenv(geoTokenKey); err != nil {
			t.Fatal("could not clear the geolocation token override")
		}
	case "photon":
		verifyGeolocationStartupSetting(t, "PHOTON_BASE_URL", "http://go-geolocation.invalid")
		t.Setenv("PHOTON_BASE_URL", stub.URL)
	case "nominatim":
		t.Setenv(geoNominatimUA, geoFixtureAgent)
		t.Setenv(geoNominatimMail, geoFixtureEmail)
		verifyGeolocationStartupSetting(t, geoNominatimURL, "http://go-nominatim.invalid")
		t.Setenv(geoNominatimURL, stub.URL)
		verifyGeolocationStartupSetting(t, geoNominatimUA, "go-nominatim\r\ninvalid-agent")
		t.Setenv(geoNominatimUA, geoFixtureAgent)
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
		t.Fatal("geolocation provider installed a Mapbox secret declaration")
	}
	if requests.Load() != 0 || unexpectedOutbound.Load() != 0 {
		t.Fatal("geolocation attempted an outbound request during startup")
	}

	verifyGeolocationContract(t, mode, geolocation.New(application.Registry()))
	if requests.Load() != 5 || unexpectedOutbound.Load() != 0 {
		t.Fatal("geolocation attempted an unexpected outbound request")
	}
}

func verifyGeolocationStartupSetting(t *testing.T, key, invalid string) {
	t.Helper()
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
}

func verifyGeolocationContract(t *testing.T, mode string, service *geolocation.Service) {
	t.Helper()
	ctx := t.Context()
	point := geolocation.Coordinates{Lat: 59.44, Lng: 24.75}
	placeID, address, secondary := "go-geolocation-place", "go-geolocation address", "go-geolocation-city"
	switch mode {
	case "photon":
		placeID = "photon:n42"
		address = "go-geolocation-title, go-geolocation-city, go-geolocation-country"
		secondary = "go-geolocation-city, go-geolocation-country"
	case "nominatim":
		placeID = "42"
		secondary = "go-geolocation-city, go-geolocation-country"
	}
	assertMatch := func(operation string, results []geolocation.Result, count int, err error) {
		t.Helper()
		if err != nil || len(results) != count || results[0].Coordinates != point || results[0].PlaceID != placeID ||
			results[0].FormattedAddress != address || results[0].Components.CountryCode != "EE" ||
			results[0].Components.City != "go-geolocation-city" {
			t.Fatalf("geolocation %s did not normalize the vendor response", operation)
		}
	}
	count := 1
	if mode == "nominatim" {
		count = 2
	}
	secondPoint := geolocation.Coordinates{Lat: 58.2, Lng: 25.6}
	forward, err := service.Geocode(ctx, geoForward)
	assertMatch("forward lookup", forward, count, err)
	if mode == "nominatim" && (forward[1].PlaceID != "43" || forward[1].Coordinates != secondPoint) {
		t.Fatal("Nominatim geocode did not preserve provider result order")
	}
	reverse, err := service.ReverseGeocode(ctx, point)
	assertMatch("reverse lookup", reverse, 1, err)
	if mode == "nominatim" {
		want := geolocation.Bounds{
			Southwest: geolocation.Coordinates{Lat: 59.4, Lng: 24.7},
			Northeast: geolocation.Coordinates{Lat: 59.5, Lng: 24.8},
		}
		if reverse[0].Bounds == nil || *reverse[0].Bounds != want {
			t.Fatal("Nominatim reverse lookup did not normalize bounds")
		}
	}
	options := geolocation.AutocompleteOptions{
		Location: &point, RadiusMetres: 5000, Countries: []string{"ee"}, Limit: 3, Language: "en",
		SessionToken: "go-geolocation-session",
	}
	suggestions, err := service.Autocomplete(ctx, geoSuggest, options)
	if err != nil || len(suggestions) != count || suggestions[0].PlaceID != placeID ||
		suggestions[0].MainText != "go-geolocation-title" || suggestions[0].SecondaryText != secondary ||
		suggestions[0].Description != address {
		t.Fatal("geolocation autocomplete did not normalize the vendor response")
	}
	location := suggestions[0].Location
	if (mode == "mapbox" && location != nil) || (mode != "mapbox" && (location == nil || *location != point)) {
		t.Fatal("geolocation autocomplete returned unexpected location data")
	}
	if mode == "nominatim" && (suggestions[1].PlaceID != "43" || suggestions[1].MainText != "go-geolocation-second" ||
		suggestions[1].Location == nil || *suggestions[1].Location != secondPoint) {
		t.Fatal("Nominatim autocomplete did not preserve provider result order")
	}
	for query, expected := range map[string]error{geoRedirect: geolocation.ErrUpstream, geoThrottle: geolocation.ErrRateLimit} {
		if _, err := service.Geocode(ctx, query); !errors.Is(err, expected) || strings.Contains(err.Error(), geoFixtureToken) ||
			strings.Contains(err.Error(), geoPrivateBody) || strings.Contains(err.Error(), geoFixtureEmail) {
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
	switch mode {
	case "mapbox":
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
	case "photon":
		valid = valid && !query.Has("access_token") && !query.Has("countrycodes") && !query.Has("session_token")
		point := query.Get("lat") == "59.44" && query.Get("lon") == "24.75"
		valid = valid && ((r.URL.Path == "/reverse" && term == "" && point && query.Get("limit") == "1") ||
			(r.URL.Path == "/api" && forward && query.Get("limit") == "10") ||
			(r.URL.Path == "/api" && term == geoSuggest && point && query.Get("limit") == "3" && query.Get("zoom") == "13" && query.Get("lang") == "en"))
		body = `{"features":[{"geometry":{"coordinates":[24.75,59.44]},"properties":
			{"name":"go-geolocation-title","city":"go-geolocation-city","country":"go-geolocation-country",
			"countrycode":"ee","osm_id":42,"osm_type":"N"}}]}`
	case "nominatim":
		var matched bool
		body, matched = nominatimGeolocationResponse(r, forward)
		valid = valid && matched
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

func nominatimGeolocationResponse(r *http.Request, forward bool) (string, bool) {
	query := r.URL.Query()
	valid := r.Header.Get("User-Agent") == geoFixtureAgent && query.Get("email") == geoFixtureEmail &&
		query.Get("format") == "jsonv2" && query.Get("addressdetails") == "1" && !query.Has("access_token") && !query.Has("session_token")
	first := `{"place_id":42,"lat":"59.44","lon":"24.75","name":"go-geolocation-title","display_name":"go-geolocation address",
		"address":{"town":"go-geolocation-city","country":"go-geolocation-country","country_code":"ee"},
		"boundingbox":["59.4","59.5","24.7","24.8"]}`
	switch r.URL.Path {
	case "/reverse":
		return first, valid && !query.Has("q") && !query.Has("limit") &&
			query.Get("lat") == "59.44" && query.Get("lon") == "24.75"
	case "/search":
		body := `[` + first + `,{"place_id":99,"lat":"invalid","lon":"24.75"},
			{"place_id":43,"lat":"58.2","lon":"25.6","name":"go-geolocation-second","display_name":"go-geolocation second address"}]`
		if forward {
			return body, valid && query.Get("limit") == "10" && !query.Has("viewbox") && !query.Has("countrycodes")
		}
		return body, valid && query.Get("q") == geoSuggest && query.Get("limit") == "3" &&
			query.Get("accept-language") == "en" && query.Get("countrycodes") == "ee" && query.Get("bounded") == "0" &&
			geolocationFixtureViewbox(query.Get("viewbox"))
	default:
		return "", false
	}
}

func geolocationFixtureViewbox(raw string) bool {
	coordinates := strings.Split(raw, ",")
	want := []float64{24.662, 59.395, 24.838, 59.485}
	if len(coordinates) != len(want) {
		return false
	}
	for index, expected := range want {
		coordinate, err := strconv.ParseFloat(coordinates[index], 64)
		if err != nil || !(coordinate > expected-0.001 && coordinate < expected+0.001) {
			return false
		}
	}
	return true
}
