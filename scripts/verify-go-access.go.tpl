package main

import (
	"context"
	"crypto/rand"
	"encoding/json"
	"errors"
	"fmt"
	"net/http/httptest"
	"net/url"
	"os"
	"path/filepath"
	"strings"
	"testing"

	"github.com/molecule-dev/molecule/go/app"
	"github.com/molecule-dev/molecule/go/core/database"
	"github.com/molecule-dev/molecule/go/core/permissions"
	"github.com/molecule-dev/molecule/go/resources/tag"
	"github.com/molecule-dev/molecule/go/resources/trash"
	"github.com/molecule-dev/molecule/go/resources/versionhistory"
)

func TestScaffoldAccess(t *testing.T) {
	t.Setenv("JWT_SECRET", rand.Text()+rand.Text())
	connection := filepath.Join(t.TempDir(), "go-access.sqlite")
	if databaseTestEnv != "" {
		connection = os.Getenv(databaseTestEnv)
		dsn, err := url.Parse(connection)
		if err != nil || dsn.Host == "" ||
			!strings.HasPrefix(strings.TrimPrefix(dsn.Path, "/"), "go-") ||
			dsn.Query().Has("database") || dsn.Query().Has("dbname") {
			t.Fatal("configure a dedicated go- PostgreSQL test database")
		}
	}
	t.Setenv(databaseEnv, connection)
	const parentType, table = "go-scaffold-documents", "go_access_parents"
	const originalTitle, restoredTitle = "go-fixture-document", "go-restored-document"
	var id [16]byte
	rand.Read(id[:])
	id[6], id[8] = (id[6]&15)|64, (id[8]&63)|128
	parentID := fmt.Sprintf("%x-%x-%x-%x-%x", id[:4], id[4:6], id[6:8], id[8:10], id[10:])
	var access permissions.Provider
	var store database.DataStore
	cfgAccess := func(ctx context.Context, cfg *app.Config) error {
		access = cfg.Permissions
		pool, ok := cfg.Database.(database.Stores)
		if !ok || access == nil {
			return errors.New("the scaffold did not supply the database store and permissions provider")
		}
		store = pool.DataStore()
		if _, err := cfg.Database.Exec(ctx, `CREATE TABLE IF NOT EXISTS "go_access_parents" ("id" TEXT PRIMARY KEY, "owner_id" TEXT NOT NULL, "title" TEXT NOT NULL)`); err != nil {
			return errors.New("could not create the isolated access fixture table")
		}
		owner := func(ctx context.Context, req tag.OwnerContext) (bool, error) {
			if req.ResourceType != parentType || req.ResourceID != parentID {
				return false, nil
			}
			row, err := store.FindByID(ctx, table, req.ResourceID)
			return row != nil && row["owner_id"] == req.UserID, err
		}
		cfg.TagOwners = map[string]tag.OwnerResolver{parentType: owner}
		cfg.VersionOwners = map[string]versionhistory.OwnerResolver{parentType: owner}
		cfg.TrashOwners = map[string]trash.OwnerResolver{parentType: owner}
		cfg.TrashRestore = map[string]trash.RestoreCallback{parentType: func(ctx context.Context, tx database.DataStore, item trash.TrashedItem) error {
			var snapshot struct{ Title string }
			if item.ResourceType != parentType || item.ResourceID != parentID || item.UserID == nil ||
				json.Unmarshal(item.Snapshot, &snapshot) != nil || snapshot.Title != restoredTitle {
				return errors.New("invalid fixture snapshot")
			}
			_, err := tx.Create(ctx, table, database.Record{"id": item.ResourceID, "owner_id": *item.UserID, "title": snapshot.Title})
			return err
		}}
		return nil
	}
	application, err := newApplication(t.Context(), cfgAccess)
	if err != nil {
		t.Fatal("could not initialize the isolated access fixture")
	}
	t.Cleanup(func() {
		if err := application.Close(); err != nil {
			t.Error("could not close the access fixture")
		}
	})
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
			t.Fatalf("access fixture %s returned status %d, want %d", method, response.Code, status)
		}
		return response.Body.Bytes()
	}
	signup := func() (string, string) {
		t.Helper()
		credentials := fmt.Sprintf(`{"username":%q,"password":%q}`, "go-access-"+strings.ToLower(rand.Text()[:10]), rand.Text())
		var session struct {
			AccessToken string
			Props       struct{ ID string }
		}
		body := request(201, "POST", "/api/users", credentials, "")
		if json.Unmarshal(body, &session) != nil || session.AccessToken == "" || session.Props.ID == "" {
			t.Fatal("could not authenticate the isolated access fixture")
		}
		return session.Props.ID, session.AccessToken
	}
	ownerID, ownerToken := signup()
	adminID, adminToken := signup()
	if _, err := store.Create(t.Context(), table, database.Record{"id": parentID, "owner_id": ownerID, "title": originalTitle}); err != nil {
		t.Fatal("could not seed the access fixture parent")
	}
	const tagPath = "/api/tags"
	tagBody := fmt.Sprintf(`{"name":%q}`, "go-access-"+strings.ToLower(rand.Text()[:10]))
	request(403, "POST", tagPath, tagBody, adminToken)
	role, err := access.CreateRole(t.Context(), permissions.CreateRole{
		Name: "go-tag-" + strings.ToLower(rand.Text()[:10]), Permissions: []permissions.Permission{{Action: "manage", Resource: "tag"}},
	})
	if err != nil || access.Assign(t.Context(), "user:"+adminID, role.Name, "") != nil {
		t.Fatal("could not grant the fixture's exact tag administration role")
	}
	request(403, "POST", tagPath, tagBody, ownerToken)
	var item tag.Tag
	if json.Unmarshal(request(201, "POST", tagPath, tagBody, adminToken), &item) != nil || item.ID == "" {
		t.Fatal("the explicitly authorized taxonomy write did not create its tag")
	}
	parent := "/api/" + parentType + "/" + parentID
	association := fmt.Sprintf(`{"tagId":%q}`, item.ID)
	request(404, "POST", parent+"/tags", association, adminToken)
	request(404, "POST", "/api/go-unknown/"+parentID+"/tags", association, ownerToken)
	request(201, "POST", parent+"/tags", association, ownerToken)
	request(200, "POST", parent+"/tags", association, ownerToken)
	request(204, "DELETE", parent+"/tags/"+item.ID, "", ownerToken)
	var project struct{ ID string }
	projectBody := fmt.Sprintf(`{"name":%q,"projectType":"api"}`, "go-access-project-"+strings.ToLower(rand.Text()[:10]))
	if json.Unmarshal(request(201, "POST", "/api/projects", projectBody, ownerToken), &project) != nil || project.ID == "" {
		t.Fatal("could not create the fixture project")
	}
	projectPath := "/api/projects/" + project.ID
	request(404, "POST", projectPath+"/tags", association, adminToken)
	request(201, "POST", projectPath+"/tags", association, ownerToken)
	request(204, "DELETE", projectPath+"/tags/"+item.ID, "", ownerToken)
	request(204, "DELETE", projectPath, "", ownerToken)
	request(204, "DELETE", tagPath+"/"+item.ID, "", adminToken)

	snapshot := fmt.Sprintf(`{"snapshot":{"title":%q},"userId":%q}`, restoredTitle, adminID)
	request(404, "GET", parent+"/versions", "", adminToken)
	var version versionhistory.Version
	if json.Unmarshal(request(201, "POST", parent+"/versions", snapshot, ownerToken), &version) != nil ||
		version.ID == "" || version.Number != 1 || version.UserID == nil || *version.UserID != ownerID {
		t.Fatal("the version did not use the authenticated parent owner")
	}
	request(200, "GET", "/api/versions/"+version.ID, "", ownerToken)
	request(404, "GET", "/api/versions/"+version.ID, "", adminToken)
	versionRestore := "/api/versions/" + version.ID + "/restore"
	request(404, "POST", versionRestore, "", adminToken)
	var restored versionhistory.Version
	if json.Unmarshal(request(201, "POST", versionRestore, "", ownerToken), &restored) != nil ||
		restored.ID == version.ID || restored.Number != 2 || string(restored.Snapshot) != string(version.Snapshot) {
		t.Fatal("version restore did not append the authorized snapshot")
	}

	request(404, "POST", parent+"/trash", snapshot, adminToken)
	var discarded trash.TrashedItem
	if json.Unmarshal(request(201, "POST", parent+"/trash", snapshot, ownerToken), &discarded) != nil ||
		discarded.ID == "" || discarded.UserID == nil || *discarded.UserID != ownerID {
		t.Fatal("trash did not use the authenticated parent owner")
	}
	if _, err := store.DeleteByID(t.Context(), table, parentID); err != nil {
		t.Fatal("could not remove the live access fixture parent")
	}
	request(404, "GET", "/api/versions/"+version.ID, "", ownerToken)
	path := "/api/trash/" + discarded.ID
	request(404, "GET", path, "", adminToken)
	request(200, "GET", path, "", ownerToken)
	request(404, "POST", path+"/restore", "", adminToken)
	request(200, "POST", path+"/restore", "", ownerToken)
	request(409, "POST", path+"/restore", "", ownerToken)
	if row, err := store.FindByID(t.Context(), table, parentID); err != nil || row == nil ||
		row["owner_id"] != ownerID || row["title"] != restoredTitle {
		t.Fatal("the restore callback did not recreate the correct fixture parent")
	}
}
