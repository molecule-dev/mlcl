package main

import (
	"context"
	"crypto/rand"
	"encoding/json"
	"errors"
	"fmt"
	"net/http"
	"net/http/httptest"
	"net/url"
	"os"
	"path/filepath"
	"strings"
	"testing"

	"github.com/molecule-dev/molecule/go/app"
	"github.com/molecule-dev/molecule/go/core/ai"
	"github.com/molecule-dev/molecule/go/core/database"
	"github.com/molecule-dev/molecule/go/infrastructure/bond"
	"github.com/molecule-dev/molecule/go/infrastructure/resource"
	"github.com/molecule-dev/molecule/go/resources/firmware"
	"github.com/molecule-dev/molecule/go/resources/share"
)

const scaffoldChatModel = "go-scaffold-model"
const scaffoldChatPrompt = "go-scaffold-prompt"
const scaffoldChatReply = "go-scaffold-reply"

type scaffoldChatProvider struct{ calls int }

func (*scaffoldChatProvider) Name() string { return "go-scaffold-chat" }

func (p *scaffoldChatProvider) Chat(_ context.Context, request ai.Chat, emit ai.Emit) error {
	p.calls++
	if request.Model != scaffoldChatModel || len(request.Messages) != 1 {
		return ai.ErrProvider
	}
	message := request.Messages[0]
	if message.Role != ai.User || message.Text == nil || *message.Text != scaffoldChatPrompt {
		return ai.ErrProvider
	}
	if err := emit(ai.Event{Type: "text", Content: scaffoldChatReply}); err != nil {
		return err
	}
	return emit(ai.Event{Type: "done", Usage: &ai.Usage{InputTokens: 4, OutputTokens: 2}})
}

func TestScaffoldHostPolicies(t *testing.T) {
	t.Setenv("JWT_SECRET", rand.Text()+rand.Text())
	connection := filepath.Join(t.TempDir(), "go-host-policies.sqlite")
	if databaseTestEnv != "" {
		connection = os.Getenv(databaseTestEnv)
		dsn, err := url.Parse(connection)
		if err != nil || dsn.Host == "" || !strings.HasPrefix(strings.TrimPrefix(dsn.Path, "/"), "go-") ||
			dsn.Query().Has("database") || dsn.Query().Has("dbname") {
			t.Fatal("configure a dedicated go- PostgreSQL test database")
		}
	}
	t.Setenv(databaseEnv, connection)
	const parentType = "go-share-document"
	const team = "go-share-editors"
	const device = "c88d3592-07fd-4f22-b935-332369830ba0"
	const otherDevice = "8e52caaf-b858-4271-9e04-86a78fcb9491"
	const absentRollout = "7501968a-b2bb-4941-bfae-fbc1b8e32f87"
	label := "go-share-" + strings.ToLower(rand.Text()[:10])
	var ownerID, memberID string
	deviceToken := rand.Text()
	chat := &scaffoldChatProvider{}
	ctx := t.Context()
	application, err := newApplication(ctx, func(_ context.Context, config *app.Config) error {
		config.FirmwareInventory = firmware.SQLInventory{}
		config.FirmwareDeviceAuth = func(request *http.Request) (firmware.DeviceIdentity, error) {
			if ownerID == "" || request.Header.Get("Authorization") != "Bearer "+deviceToken {
				return firmware.DeviceIdentity{}, errors.New("unrecognized fixture device")
			}
			return firmware.DeviceIdentity{OwnerID: ownerID, DeviceID: device}, nil
		}
		config.ShareOwners = map[string]resource.AccessPolicy{parentType: func(_ context.Context, store database.DataStore, request resource.AccessRequest) (bool, error) {
			return store != nil && ownerID != "" && request.ViewerID == ownerID && request.ResourceID == label && request.Action == resource.Moderate, nil
		}}
		config.ShareTeams = func(_ context.Context, user string) ([]string, error) {
			if memberID != "" && user == memberID {
				return []string{team}, nil
			}
			return nil, nil
		}
		config.ChatProvider = chat
		config.ConversationModels = []string{scaffoldChatModel}
		return nil
	})
	if err != nil {
		t.Fatal("could not start the generated host policy fixture")
	}
	t.Cleanup(func() {
		if err := application.Close(); err != nil {
			t.Error("could not close the generated host policy fixture")
		}
	})
	request := func(status int, method, path, body, token string) *httptest.ResponseRecorder {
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
			t.Fatalf("host policy fixture %s returned status %d, want %d", method, response.Code, status)
		}
		return response
	}
	signup := func(name string) (id, token string) {
		t.Helper()
		var user struct {
			AccessToken string
			Props       struct{ ID string }
		}
		credentials := fmt.Sprintf(`{"username":%q,"password":%q}`, label+"-"+name, rand.Text())
		if json.Unmarshal(request(201, "POST", "/api/users", credentials, "").Body.Bytes(), &user) != nil || user.Props.ID == "" || user.AccessToken == "" {
			t.Fatal("could not authenticate the generated host policy fixture")
		}
		return user.Props.ID, user.AccessToken
	}
	ownerID, ownerToken := signup("owner")
	memberID, memberToken := signup("member")
	outsiderID, outsiderToken := signup("outsider")
	statusPath := "/api/firmware/rollouts/" + absentRollout + "/devices/"
	const completed = `{"status":"completed"}`
	request(401, "POST", statusPath+device+"/status", completed, ownerToken)
	request(403, "POST", statusPath+otherDevice+"/status", completed, deviceToken)
	request(404, "POST", statusPath+device+"/status", completed, deviceToken)

	service, err := bond.Require[*share.Service](application.Registry(), share.Category)
	if err != nil {
		t.Fatal("the generated scaffold did not register the Share service")
	}
	ref := share.Ref{Type: parentType, ID: label}
	if _, err := service.AuthorizeEditor(ctx, outsiderID, ref); !errors.Is(err, share.ErrForbidden) {
		t.Fatal("an outsider could administer shares")
	}
	editor, err := service.AuthorizeEditor(ctx, ownerID, ref)
	if err != nil {
		t.Fatal("the trusted parent policy could not authorize its owner")
	}
	grant, err := editor.Grant(ctx, share.GrantInput{Principal: share.Principal{Type: share.Team, ID: team}, Role: share.EditorRole})
	if err != nil || grant.ID == "" || grant.GrantedBy == nil || *grant.GrantedBy != ownerID {
		t.Fatal("the trusted editor could not record the scoped team grant")
	}
	grantPath := "/api/resource-shares/" + ref.Type + "/" + ref.ID
	request(200, "GET", grantPath, "", ownerToken)
	request(403, "GET", grantPath, "", memberToken)
	if response := request(200, "GET", grantPath+"/role", "", memberToken); response.Body.String() != `{"role":"editor"}` {
		t.Fatal("the role route omitted trusted team membership")
	}
	if response := request(200, "GET", grantPath+"/role?teamIds="+team, "", outsiderToken); response.Body.String() != `{"role":null}` {
		t.Fatal("request-supplied team membership changed an outsider's role")
	}
	link, err := editor.CreateLink(ctx, share.Viewer, nil)
	if err != nil || link.Slug == "" {
		t.Fatal("the trusted editor could not create a share link")
	}
	linkPath := "/api/resource-share-links/resolve/" + link.Slug
	resolved := request(200, "GET", linkPath, "", "")
	if resolved.Header().Get("Cache-Control") != "no-store" || resolved.Header().Get("Referrer-Policy") != "no-referrer" {
		t.Fatal("the resolved share link did not set its protective headers")
	}
	if _, err := editor.RevokeLink(ctx, link.ID); err != nil {
		t.Fatal("the trusted editor could not revoke the share link")
	}
	request(404, "GET", linkPath, "", "")
	if err := editor.RevokeGrant(ctx, grant.ID); err != nil {
		t.Fatal("the trusted editor could not remove the team grant")
	}

	var project struct{ ID string }
	projectInput := fmt.Sprintf(`{"name":%q,"projectType":"api"}`, label+"-chat")
	if json.Unmarshal(request(201, "POST", "/api/projects", projectInput, ownerToken).Body.Bytes(), &project) != nil || project.ID == "" {
		t.Fatal("could not create the generated conversation project")
	}
	projectPath := "/api/projects/" + project.ID
	chatPath := projectPath + "/chat"
	prompt := fmt.Sprintf(`{"message":%q,"model":%q}`, scaffoldChatPrompt, scaffoldChatModel)
	request(403, "POST", chatPath, prompt, outsiderToken)
	request(400, "POST", chatPath, `{"message":"go-unknown-model","model":"go-unapproved"}`, ownerToken)
	if chat.calls != 0 {
		t.Fatal("an unauthorized request or model reached the trusted chat provider")
	}
	stream := request(200, "POST", chatPath, prompt, ownerToken)
	if chat.calls != 1 || !stream.Flushed || !strings.Contains(stream.Body.String(), `"content":"`+scaffoldChatReply+`"`) ||
		strings.Count(stream.Body.String(), `"type":"done"`) != 1 {
		t.Fatal("the scaffold did not stream the configured provider's reply")
	}
	var history struct {
		Messages []struct {
			Role    ai.Role
			Content string
		}
	}
	if json.Unmarshal(request(200, "GET", chatPath, "", ownerToken).Body.Bytes(), &history) != nil || len(history.Messages) != 2 ||
		history.Messages[0].Role != ai.User || history.Messages[0].Content != scaffoldChatPrompt ||
		history.Messages[1].Role != ai.Assistant || history.Messages[1].Content != scaffoldChatReply {
		t.Fatal("the configured conversation did not persist both turns")
	}
	request(204, "DELETE", chatPath, "", ownerToken)
	request(204, "DELETE", projectPath, "", ownerToken)
}
