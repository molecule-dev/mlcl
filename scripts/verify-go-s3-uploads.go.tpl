package main

import (
	"context"
	"errors"
	"flag"
	"fmt"
	"io"
	"net/url"
	"os"
	"path/filepath"
	"strings"
	"testing"
	"time"

	"github.com/aws/aws-sdk-go-v2/aws"
	native "github.com/aws/aws-sdk-go-v2/service/s3"

	"github.com/molecule-dev/molecule/go/bonds/uploads/filesystem"
	"github.com/molecule-dev/molecule/go/bonds/uploads/mirror"
	providerS3 "github.com/molecule-dev/molecule/go/bonds/uploads/s3"
	"github.com/molecule-dev/molecule/go/core/uploads"
	"github.com/molecule-dev/molecule/go/utilities/validation"
)

type minIOUploadFixture struct {
	client        *native.Client
	bucket        string
	prefix        string
	outsidePrefix string
}

var minIOUploads minIOUploadFixture

func TestMain(m *testing.M) {
	flag.Parse()
	// mlcl's typecheck compiles and invokes the test binary with no tests selected.
	phase := os.Getenv("GO_MLCL_UPLOAD_PHASE")
	if (phase != "s3" && phase != "mirror") || flag.Lookup("test.run").Value.String() == "^$" {
		os.Exit(m.Run())
	}
	os.Exit(runMinIOFixture(m))
}

func runMinIOFixture(m *testing.M) int {
	const bucketStem = "go-mlcl-uploads-"
	bucket := os.Getenv("AWS_S3_BUCKET")
	nonce, matches := strings.CutPrefix(bucket, bucketStem)
	prefix := "go-mlcl-objects-" + nonce
	endpoint, err := url.Parse(os.Getenv("AWS_S3_ENDPOINT"))
	if !matches || !validation.IsUUID(nonce) || os.Getenv("AWS_S3_PREFIX") != prefix ||
		err != nil || endpoint.User != nil || endpoint.RawQuery != "" || endpoint.Fragment != "" ||
		(endpoint.Path != "" && endpoint.Path != "/") || (endpoint.Scheme != "http" && endpoint.Scheme != "https") {
		fmt.Fprintln(os.Stderr, "Refusing MinIO setup outside the uploads fixture scope.")
		return 1
	}
	switch endpoint.Hostname() {
	case "127.0.0.1", "localhost", "::1":
	default:
		fmt.Fprintln(os.Stderr, "The MinIO fixture requires a loopback endpoint.")
		return 1
	}
	ctx, cancel := context.WithTimeout(context.Background(), 15*time.Second)
	client, err := providerS3.Client(ctx, providerS3.Config{
		Endpoint: endpoint.String(), Region: os.Getenv("AWS_S3_REGION"), PathStyle: true,
		AccessKeyID: os.Getenv("AWS_ACCESS_KEY_ID"), SecretAccessKey: os.Getenv("AWS_SECRET_ACCESS_KEY"),
	})
	if err != nil {
		cancel()
		fmt.Fprintln(os.Stderr, "Could not initialize the isolated MinIO fixture client.")
		return 1
	}
	_, err = client.CreateBucket(ctx, &native.CreateBucketInput{Bucket: aws.String(bucket)})
	cancel()
	if err != nil {
		fmt.Fprintln(os.Stderr, "Could not create the isolated MinIO fixture bucket.")
		return 1
	}
	minIOUploads = minIOUploadFixture{client, bucket, prefix + "/", "go-mlcl-outside-" + nonce + "/"}
	status := m.Run()
	ctx, cancel = context.WithTimeout(context.Background(), 15*time.Second)
	defer cancel()
	if _, err := client.DeleteBucket(ctx, &native.DeleteBucketInput{Bucket: aws.String(bucket)}); err != nil {
		fmt.Fprintln(os.Stderr, "Could not remove the isolated MinIO fixture bucket.")
		return 1
	}
	return status
}

func TestScaffoldUploadsProvider(t *testing.T) {
	t.Setenv("DATABASE_PATH", filepath.Join(t.TempDir(), "go-uploads.sqlite"))
	t.Setenv("FILE_UPLOAD_PATH", filepath.Join(t.TempDir(), "go-uploads"))
	application, err := newApplication(t.Context())
	if err != nil {
		t.Fatal("could not start the generated uploads app")
	}
	t.Cleanup(func() {
		if err := application.Close(); err != nil {
			t.Error("could not close the generated uploads app")
		}
	})
	provider, err := uploads.GetProvider(application.Registry())
	if err != nil {
		t.Fatal("the app did not bind the selected uploads provider")
	}
	switch os.Getenv("GO_MLCL_UPLOAD_PHASE") {
	case "filesystem":
		if _, ok := provider.(*filesystem.Provider); !ok {
			t.Fatal("the generated app did not select filesystem uploads")
		}
		verifyUploadRoundTrip(t, provider, "")
	case "mirror":
		mirrored, ok := provider.(*mirror.Provider)
		if !ok {
			t.Fatal("the generated app did not select mirrored uploads")
		}
		verifyMirroredUpload(t, mirrored)
	case "s3":
		if _, ok := provider.(*providerS3.Provider); !ok {
			t.Fatal("the generated app did not select S3 uploads")
		}
		verifyUploadRoundTrip(t, provider, minIOUploads.prefix)
		t.Run("prefix required", func(t *testing.T) {
			t.Setenv("AWS_S3_PREFIX", "")
			unscoped, err := newApplication(t.Context())
			if unscoped != nil {
				_ = unscoped.Close()
			}
			if err == nil || !strings.Contains(err.Error(), "AWS_S3_PREFIX") {
				t.Fatal("the app did not require an explicit S3 uploads prefix")
			}
		})
	default:
		t.Fatal("select the scoped uploads fixture provider")
	}
}

func verifyMirroredUpload(t *testing.T, provider *mirror.Provider) {
	t.Helper()
	const payload = "go-generated-mirror-copy"
	ctx := t.Context()
	file, err := provider.Upload(ctx, uploads.Input{
		Body: strings.NewReader(payload), Filename: "go-mirror.txt", Field: "go-fixture", MIMEType: "text/plain",
	})
	if err != nil || !file.Uploaded || file.Size != int64(len(payload)) {
		t.Fatal("the generated mirror did not commit the upload")
	}
	locations, err := provider.Locate(ctx, file.ID)
	if err != nil || len(locations) != 2 || locations[0].Target != "filesystem" || locations[1].Target != "s3" ||
		locations[0].Present == nil || !*locations[0].Present || locations[1].Present == nil || !*locations[1].Present ||
		!strings.HasPrefix(locations[1].ID, minIOUploads.prefix) {
		t.Fatal("the mirror did not identify both scoped copies")
	}
	minIOUploads.cleanupObject(t, locations[1].ID)
	minIOUploads.listExpected(t, locations[1].ID)
	if err := os.Remove(filepath.Join(os.Getenv("FILE_UPLOAD_PATH"), locations[0].ID)); err != nil {
		t.Fatal("could not remove the local copy to verify MinIO fallback")
	}
	stream, err := provider.Get(ctx, file.ID)
	if err != nil || stream == nil {
		t.Fatal("the mirror did not fall back to MinIO")
	}
	body, readErr := io.ReadAll(stream)
	if err := errors.Join(readErr, stream.Close()); err != nil || string(body) != payload {
		t.Fatal("the MinIO fallback changed the uploaded bytes")
	}
	if err := provider.Delete(ctx, file.ID); err != nil {
		t.Fatal("the mirror could not remove the remaining copy")
	}
	expectMissing(t, provider, file.ID)
	minIOUploads.listExpected(t)
}

func verifyUploadRoundTrip(t *testing.T, provider uploads.Provider, prefix string) {
	t.Helper()
	const payload = "go-generated-uploads-round-trip"
	ctx := t.Context()
	if err := provider.Ping(ctx); err != nil {
		t.Fatal("the selected upload storage is not ready")
	}
	file, err := provider.Upload(ctx, uploads.Input{
		Body: strings.NewReader(payload), Filename: "go-upload.txt", Field: "file", MIMEType: "text/plain",
	})
	if err != nil || !file.Uploaded || file.Size != int64(len(payload)) || !strings.HasPrefix(file.ID, prefix) ||
		!validation.IsUUID(strings.TrimPrefix(file.ID, prefix)) {
		t.Fatal("the selected provider did not store the payload in its expected scope")
	}
	if prefix != "" {
		f := minIOUploads
		f.cleanupObject(t, file.ID)
		outside := f.outsidePrefix + strings.TrimPrefix(file.ID, prefix)
		if _, err := f.client.PutObject(ctx, &native.PutObjectInput{
			Bucket: aws.String(f.bucket), Key: aws.String(outside), Body: strings.NewReader("go-sibling-fixture"),
		}); err != nil {
			t.Fatal("could not create the exact sibling fixture object")
		}
		f.cleanupObject(t, outside)
		f.listExpected(t, file.ID)
		expectMissing(t, provider, outside)
		if err := provider.Delete(ctx, outside); err != nil {
			t.Fatal("a non-scoped delete must be an idempotent no-op")
		}
		if _, err := f.client.HeadObject(ctx, &native.HeadObjectInput{
			Bucket: aws.String(f.bucket), Key: aws.String(outside),
		}); err != nil {
			t.Fatal("the app modified the sibling fixture object")
		}
	}
	stream, err := provider.Get(ctx, file.ID)
	if err != nil {
		t.Fatal("the selected provider did not reopen the stored payload")
	}
	body, readErr := io.ReadAll(stream)
	if err := errors.Join(readErr, stream.Close()); err != nil || string(body) != payload {
		t.Fatal("the stored payload changed during the round trip")
	}
	if err := provider.Delete(ctx, file.ID); err != nil {
		t.Fatal("the selected provider did not delete the stored payload")
	}
	expectMissing(t, provider, file.ID)
	if prefix != "" {
		minIOUploads.listExpected(t)
	}
}

func expectMissing(t *testing.T, provider uploads.Provider, id string) {
	t.Helper()
	if stream, err := provider.Get(t.Context(), id); !errors.Is(err, uploads.ErrMissing) {
		if stream != nil {
			_ = stream.Close()
		}
		t.Fatal("the provider exposed a missing or non-scoped object")
	}
	if inspector, ok := provider.(uploads.Inspector); ok {
		if exists, err := inspector.Exists(t.Context(), id); err != nil || exists {
			t.Fatal("the provider reported a missing or non-scoped object as present")
		}
	}
}

func (f minIOUploadFixture) cleanupObject(t *testing.T, key string) {
	t.Helper()
	t.Cleanup(func() {
		ctx, cancel := context.WithTimeout(context.Background(), 10*time.Second)
		defer cancel()
		if _, err := f.client.DeleteObject(ctx, &native.DeleteObjectInput{
			Bucket: aws.String(f.bucket), Key: aws.String(key),
		}); err != nil {
			t.Error("could not delete the exact MinIO fixture object")
		}
	})
}

func (f minIOUploadFixture) listExpected(t *testing.T, expected ...string) {
	t.Helper()
	result, err := f.client.ListObjectsV2(t.Context(), &native.ListObjectsV2Input{
		Bucket: aws.String(f.bucket), Prefix: aws.String(f.prefix),
	})
	if err != nil || len(result.Contents) != len(expected) {
		t.Fatal("the scoped MinIO listing did not contain the expected number of objects")
	}
	for index, key := range expected {
		if aws.ToString(result.Contents[index].Key) != key {
			t.Fatal("the upload did not land at its scoped key")
		}
	}
}
