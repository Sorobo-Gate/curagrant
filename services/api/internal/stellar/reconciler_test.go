package stellar

import (
	"context"
	"net/http"
	"net/http/httptest"
	"testing"

	"github.com/Sorobo-Gate/curagrant/services/api/internal/domain"
)

func TestHorizonVerifierOutcomes(t *testing.T) {
	ctx := context.Background()

	// Empty hash requires reconciliation
	vEmpty := NewHorizonVerifier("http://127.0.0.1:1")
	st, err := vEmpty.VerifyTransaction(ctx, "")
	if err != nil || st != domain.DisbursementReconciliationRequired {
		t.Fatalf("expected reconciliation_required for empty hash, got %s (err=%v)", st, err)
	}

	// 200 successful=true -> Successful
	srvOK := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, _ *http.Request) {
		w.WriteHeader(http.StatusOK)
		_, _ = w.Write([]byte(`{"successful":true}`))
	}))
	defer srvOK.Close()

	st, err = NewHorizonVerifier(srvOK.URL).VerifyTransaction(ctx, "abc123")
	if err != nil || st != domain.DisbursementSuccessful {
		t.Fatalf("expected successful, got %s (err=%v)", st, err)
	}

	// 404 not indexed yet -> PendingConfirmation
	srv404 := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, _ *http.Request) {
		w.WriteHeader(http.StatusNotFound)
	}))
	defer srv404.Close()

	st, err = NewHorizonVerifier(srv404.URL).VerifyTransaction(ctx, "abc123")
	if err != nil || st != domain.DisbursementPendingConfirmation {
		t.Fatalf("expected pending_confirmation on 404, got %s (err=%v)", st, err)
	}

	// 503 upstream error -> Unknown (never premature failure or blind retry)
	srv503 := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, _ *http.Request) {
		w.WriteHeader(http.StatusServiceUnavailable)
	}))
	defer srv503.Close()

	st, err = NewHorizonVerifier(srv503.URL).VerifyTransaction(ctx, "abc123")
	if err != nil || st != domain.DisbursementUnknown {
		t.Fatalf("expected unknown on 503, got %s (err=%v)", st, err)
	}
}
