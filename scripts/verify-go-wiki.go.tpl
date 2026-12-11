package main

import (
	"crypto/rand"
	"encoding/json"
	"fmt"
	"net/http/httptest"
	"net/url"
	"os"
	"path/filepath"
	"strings"
	"testing"

	"github.com/molecule-dev/molecule/go/infrastructure/bond"
	"github.com/molecule-dev/molecule/go/resources/wikipage"
)

func TestScaffoldWikiPages(t *testing.T) {
	t.Setenv("JWT_SECRET", rand.Text()+rand.Text())
	connection := filepath.Join(t.TempDir(), "go-wiki.sqlite")
	if databaseTestEnv != "" {
		connection = os.Getenv(databaseTestEnv)
		dsn, err := url.Parse(connection)
		if err != nil || dsn.Host == "" || !strings.HasPrefix(strings.TrimPrefix(dsn.Path, "/"), "go-") ||
			dsn.Query().Has("database") || dsn.Query().Has("dbname") {
			t.Fatal("configure a dedicated go- PostgreSQL test database")
		}
	}
	t.Setenv(databaseEnv, connection)
	application, err := newApplication(t.Context())
	if err != nil {
		t.Fatal("could not start the Wiki fixture")
	}
	t.Cleanup(func() {
		if err := application.Close(); err != nil {
			t.Error("could not close the Wiki fixture")
		}
	})
	service, err := bond.Require[*wikipage.Service](application.Registry(), wikipage.Category)
	if err != nil {
		t.Fatal("the scaffold did not register the Wiki Page service")
	}
	request := func(status int, method, path, body, token string) []byte {
		t.Helper()
		req := httptest.NewRequest(method, path, strings.NewReader(body))
		if body != "" {
			req.Header.Set("Content-Type", "application/json")
		}
		if token != "" {
			req.Header.Set("Authorization", "Bearer "+token)
		}
		response := httptest.NewRecorder()
		application.ServeHTTP(response, req)
		if response.Code != status {
			t.Fatalf("Wiki fixture %s returned status %d, want %d", method, response.Code, status)
		}
		return response.Body.Bytes()
	}
	signup := func(name string) (id, token string) {
		t.Helper()
		var user struct {
			AccessToken string
			Props       struct{ ID string }
		}
		credentials := fmt.Sprintf(`{"username":%q,"password":%q}`, name, rand.Text())
		if json.Unmarshal(request(201, "POST", "/api/users", credentials, ""), &user) != nil ||
			user.AccessToken == "" || user.Props.ID == "" {
			t.Fatal("could not authenticate the isolated Wiki fixture")
		}
		return user.Props.ID, user.AccessToken
	}
	label := "go-wiki-" + strings.ToLower(rand.Text()[:10])
	ownerID, owner := signup(label)
	_, reader := signup(label + "-reader")
	space, err := service.CreateSpace(t.Context(), ownerID, label, label, false)
	if err != nil || space == "" {
		t.Fatal("could not provision the private Wiki space through the trusted service")
	}
	const pages = "/api/pages"
	const unknownSpace = "00000000-0000-4000-8000-000000000000"
	list := pages + "?space_id=" + space
	input := fmt.Sprintf(`{"space_id":%q,"title":%q}`, space, label)
	request(401, "GET", list, "", "")
	request(401, "POST", pages, input, "")
	for _, data := range [][]byte{
		request(404, "GET", pages+"?space_id="+unknownSpace, "", owner),
		request(404, "GET", list, "", reader),
		request(404, "POST", pages, input, reader),
	} {
		var problem map[string]string
		if json.Unmarshal(data, &problem) != nil || len(problem) != 1 || problem["error"] != "Space not found" {
			t.Fatal("Wiki exposes different details for missing and inaccessible spaces")
		}
	}
	readPage := func(data []byte) wikipage.Page {
		t.Helper()
		var result wikipage.Page
		if json.Unmarshal(data, &result) != nil || result.ID == "" || result.SpaceID != space {
			t.Fatal("the scaffold did not return the authorized Wiki page")
		}
		return result
	}
	root := readPage(request(201, "POST", pages, input, owner))
	childInput := fmt.Sprintf(`{"space_id":%q,"title":%q,"parent_id":%q}`, space, label+"-child", root.ID)
	child := readPage(request(201, "POST", pages, childInput, owner))
	if root.Slug != label || child.ParentID == nil || *child.ParentID != root.ID {
		t.Fatal("Wiki creation lost its slug or parent")
	}
	childPath := pages + "/" + child.ID
	request(404, "GET", childPath, "", reader)
	request(404, "PUT", childPath, `{"body":"go-denied"}`, reader)
	if page := readPage(request(200, "GET", pages+"/by-slug/"+space+"/"+child.Slug, "", owner)); page.ID != child.ID {
		t.Fatal("Wiki slug lookup returned a different page")
	}
	var trail []wikipage.Breadcrumb
	if json.Unmarshal(request(200, "GET", childPath+"/breadcrumbs", "", owner), &trail) != nil ||
		len(trail) != 2 || trail[0].ID != root.ID || trail[1].ID != child.ID {
		t.Fatal("Wiki breadcrumbs did not preserve the page hierarchy")
	}
	update := `{"body":"go-updated","is_published":true}`
	page := readPage(request(200, "PUT", childPath, update, owner))
	if page.Body != "go-updated" || !page.IsPublished || page.Slug != child.Slug {
		t.Fatal("Wiki update lost the body, publish state or slug")
	}
	var listed []wikipage.Page
	if json.Unmarshal(request(200, "GET", list+"&is_published=true", "", owner), &listed) != nil ||
		len(listed) != 1 || listed[0].ID != child.ID {
		t.Fatal("Wiki listing did not filter published pages inside the authorized space")
	}
	request(204, "DELETE", pages+"/"+root.ID, "", owner)
	request(404, "GET", childPath, "", owner)

	for _, collection := range []string{"/api/spaces", "/api/wiki-spaces"} {
		request(404, "GET", collection, "", owner)
		request(404, "POST", collection, `{"name":"go-denied-space"}`, owner)
		request(404, "PUT", collection+"/"+space, `{"name":"go-denied-space"}`, owner)
		request(404, "DELETE", collection+"/"+space, "", owner)
	}
}
