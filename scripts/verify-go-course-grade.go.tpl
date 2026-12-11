package main

import (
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

	"github.com/molecule-dev/molecule/go/core/permissions"
	"github.com/molecule-dev/molecule/go/infrastructure/bond"
	"github.com/molecule-dev/molecule/go/resources/course"
	"github.com/molecule-dev/molecule/go/resources/grade"
)

func TestScaffoldCourseAndGrade(t *testing.T) {
	t.Setenv("JWT_SECRET", rand.Text()+rand.Text())
	connection := filepath.Join(t.TempDir(), "go-course-grade.sqlite")
	if databaseTestEnv != "" {
		connection = os.Getenv(databaseTestEnv)
		dsn, err := url.Parse(connection)
		if err != nil || dsn.Host == "" || !strings.HasPrefix(strings.TrimPrefix(dsn.Path, "/"), "go-") ||
			dsn.Query().Has("database") || dsn.Query().Has("dbname") {
			t.Fatal("configure a dedicated go- PostgreSQL test database")
		}
	}
	t.Setenv(databaseEnv, connection)
	ctx := t.Context()
	application, err := newApplication(ctx)
	if err != nil {
		t.Fatal("could not start the generated course and grade fixture")
	}
	t.Cleanup(func() {
		if err := application.Close(); err != nil {
			t.Error("could not close the generated course and grade fixture")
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
			t.Fatalf("course and grade fixture %s returned status %d, want %d", method, response.Code, status)
		}
		return response.Body.Bytes()
	}
	signup := func() (id, token string) {
		t.Helper()
		credentials := fmt.Sprintf(`{"username":%q,"password":%q}`, "go-grade-"+strings.ToLower(rand.Text()[:10]), rand.Text())
		var user struct {
			AccessToken string
			Props       struct{ ID string }
		}
		if json.Unmarshal(request(201, "POST", "/api/users", credentials, ""), &user) != nil || user.Props.ID == "" || user.AccessToken == "" {
			t.Fatal("could not authenticate the generated education fixture")
		}
		return user.Props.ID, user.AccessToken
	}
	fixtureID := func() string {
		var id [16]byte
		rand.Read(id[:])
		id[6], id[8] = (id[6]&15)|64, (id[8]&63)|128
		return fmt.Sprintf("%x-%x-%x-%x-%x", id[:4], id[4:6], id[6:8], id[8:10], id[10:])
	}

	managerID, manager := signup()
	studentID, student := signup()
	_, outsider := signup()
	service, err := bond.Require[*course.Service](application.Registry(), course.Category)
	if err != nil {
		t.Fatal("the generated scaffold did not register the Course service")
	}
	orgID := fixtureID()
	organization, err := service.Organization(orgID)
	if err != nil {
		t.Fatal("could not open the trusted Course organization")
	}
	otherOrganization, err := service.Organization(fixtureID())
	if err != nil {
		t.Fatal("could not open the separate Course organization")
	}
	title := "go-scaffold-course-" + strings.ToLower(rand.Text()[:10])
	created, err := organization.CreateCourse(ctx, managerID, course.CreateCourse{Title: title, Slug: &title})
	if err != nil || created.ID == "" || created.OrgID != orgID || created.CreatedBy != managerID || created.Title != title {
		t.Fatal("the scaffolded Course service did not persist the trusted organization and author")
	}
	if _, err := otherOrganization.ReadCourse(ctx, created.ID); !errors.Is(err, course.ErrNotFound) {
		t.Fatal("the Course service disclosed a course across organizations")
	}
	enrollment, err := organization.Enroll(ctx, created.ID, studentID, course.Student, course.Active)
	if err != nil || enrollment.ID == "" || enrollment.UserID != studentID || enrollment.CourseID != created.ID {
		t.Fatal("the scaffolded Course service did not persist the student enrollment")
	}
	if err := organization.RequireEnrolled(ctx, created.ID, studentID); err != nil {
		t.Fatal("the student enrollment could not be resolved by trusted course code")
	}

	const grades = "/api/grades"
	input := fmt.Sprintf(`{"userId":%q,"enrollmentId":%q,"courseId":%q,"assignmentId":%q,"scorePoints":82,"maxPoints":100}`,
		studentID, enrollment.ID, created.ID, fixtureID())
	request(403, "POST", grades, input, manager)
	access, err := bond.Require[permissions.Provider](application.Registry(), permissions.Category)
	if err != nil {
		t.Fatal("the generated scaffold did not register the selected permissions provider")
	}
	role, err := access.CreateRole(ctx, permissions.CreateRole{
		Name: title, Permissions: []permissions.Permission{{Action: "manage", Resource: "grade"}},
	})
	if err != nil || access.Assign(ctx, "user:"+managerID, role.Name, "") != nil {
		t.Fatal("could not grant the fixture's grade management role")
	}
	request(403, "POST", grades, input, student)
	var posted grade.Grade
	if json.Unmarshal(request(201, "POST", grades, input, manager), &posted) != nil || posted.ID == "" ||
		posted.UserID != studentID || posted.EnrollmentID != enrollment.ID || posted.ScorePoints != 82 {
		t.Fatal("the explicitly authorized grade did not retain the Course references")
	}
	path := grades + "/" + posted.ID
	request(200, "GET", path, "", student)
	request(403, "GET", path, "", outsider)
	request(403, "PATCH", path, `{"scorePoints":99}`, student)
	request(200, "PATCH", path, `{"scorePoints":95}`, manager)
	var average grade.Average
	if json.Unmarshal(request(200, "GET", "/api/enrollments/"+enrollment.ID+"/grade-average", "", student), &average) != nil ||
		average.GradeCount != 1 || average.Percent == nil || *average.Percent != 95 || average.Letter == nil || *average.Letter != "A" {
		t.Fatal("the student's course average did not reflect the authorized update")
	}
	transcriptPath := "/api/users/" + studentID + "/transcript"
	request(403, "GET", transcriptPath, "", outsider)
	var transcript grade.Transcript
	if json.Unmarshal(request(200, "GET", transcriptPath, "", student), &transcript) != nil ||
		transcript.UserID != studentID || len(transcript.Lines) != 1 || transcript.Lines[0].EnrollmentID != enrollment.ID {
		t.Fatal("the student's transcript did not retain the scoped enrollment")
	}
	request(204, "DELETE", path, "", manager)
	request(404, "GET", path, "", student)
	if deleted, err := organization.DeleteCourse(ctx, created.ID); err != nil || !deleted {
		t.Fatal("could not remove the fixture course")
	}
}
