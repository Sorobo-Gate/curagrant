package auth

import (
	"net/http"
	"net/http/httptest"
	"testing"
)

func TestPasswordHashingAndVerification(t *testing.T) {
	if _, err := HashPassword("short"); err == nil {
		t.Fatal("expected error for password shorter than 8 characters")
	}

	hash, err := HashPassword("SecureGrantPass123!")
	if err != nil {
		t.Fatalf("unexpected hash error: %v", err)
	}
	if !VerifyPassword(hash, "SecureGrantPass123!") {
		t.Fatal("expected valid password to verify")
	}
	if VerifyPassword(hash, "WrongPassword123!") {
		t.Fatal("expected wrong password not to verify")
	}
}

func TestSessionTokenAndCookieExtraction(t *testing.T) {
	raw, hashed, err := GenerateSessionToken()
	if err != nil {
		t.Fatalf("generate session token failed: %v", err)
	}
	if len(raw) != 64 || len(hashed) != 64 || raw == hashed {
		t.Fatalf("unexpected token lengths or unhashed token")
	}

	req := httptest.NewRequest(http.MethodGet, "/", nil)
	req.Header.Set("Authorization", "Bearer "+raw)
	if got := ExtractToken(req); got != raw {
		t.Fatalf("expected bearer token %q, got %q", raw, got)
	}

	reqCookie := httptest.NewRequest(http.MethodGet, "/", nil)
	reqCookie.AddCookie(&http.Cookie{Name: SessionCookieName, Value: raw})
	if got := ExtractToken(reqCookie); got != raw {
		t.Fatalf("expected cookie token %q, got %q", raw, got)
	}
}
