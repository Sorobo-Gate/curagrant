package apihttp

import (
	"bytes"
	"context"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"

	"github.com/Sorobo-Gate/curagrant/services/api/internal/domain"
	"github.com/Sorobo-Gate/curagrant/services/api/internal/store"
)

type stubVerifier struct {
	status domain.DisbursementStatus
}

func (v *stubVerifier) VerifyTransaction(_ context.Context, _ string) (domain.DisbursementStatus, error) {
	return v.status, nil
}

const sampleWallet = "GAYVUOIPXTTDJSJOQX4FS5ASFLDN5FVFLFWG2G46BROM2D2545TLQAPI"

func doJSON(t *testing.T, handler http.Handler, method, path, token string, body any) *httptest.ResponseRecorder {
	t.Helper()
	var buf bytes.Buffer
	if body != nil {
		if err := json.NewEncoder(&buf).Encode(body); err != nil {
			t.Fatalf("encode body: %v", err)
		}
	}
	req := httptest.NewRequest(method, path, &buf)
	req.Header.Set("Content-Type", "application/json")
	if token != "" {
		req.Header.Set("Authorization", "Bearer "+token)
	}
	rec := httptest.NewRecorder()
	handler.ServeHTTP(rec, req)
	return rec
}

func registerUser(t *testing.T, handler http.Handler, email, first, last string) (userID, token string) {
	t.Helper()
	rec := doJSON(t, handler, http.MethodPost, "/api/v1/auth/register", "", map[string]string{
		"email":      email,
		"first_name": first,
		"last_name":  last,
		"password":   "StrongPass123!",
	})
	if rec.Code != http.StatusCreated {
		t.Fatalf("register %s failed: %d %s", email, rec.Code, rec.Body.String())
	}
	var resp struct {
		User  domain.User `json:"user"`
		Token string      `json:"token"`
	}
	if err := json.NewDecoder(rec.Body).Decode(&resp); err != nil {
		t.Fatalf("decode register: %v", err)
	}
	return resp.User.ID, resp.Token
}

func TestEndToEndLifecycleSeparationOfDutiesIdempotencyAndPrivacy(t *testing.T) {
	verifier := &stubVerifier{status: domain.DisbursementUnknown}
	srv := NewServer(store.NewMemoryStore(), verifier, "testnet", false, "http://localhost:3000")
	h := srv.Routes()

	ownerID, ownerTok := registerUser(t, h, "owner@ngo.org", "Ada", "Okafor")
	reviewerID, reviewerTok := registerUser(t, h, "reviewer@ngo.org", "Chidi", "Eze")
	approverID, approverTok := registerUser(t, h, "approver@ngo.org", "Ngozi", "Bello")
	financeID, financeTok := registerUser(t, h, "finance@ngo.org", "Tunde", "Adeyemi")
	_, applicantTok := registerUser(t, h, "patient@example.org", "PrivatePatient", "SensitiveName")
	_, outsiderTok := registerUser(t, h, "outsider@other.org", "Other", "Org")

	// 1. Create Org & assign roles
	rec := doJSON(t, h, http.MethodPost, "/api/v1/orgs", ownerTok, map[string]string{
		"name":          "Lagos Maternal Health Fund",
		"contact_email": "grants@ngo.org",
		"country":       "NG",
	})
	if rec.Code != http.StatusCreated {
		t.Fatalf("create org failed: %d", rec.Code)
	}
	var org domain.Organisation
	_ = json.NewDecoder(rec.Body).Decode(&org)

	for _, member := range []struct {
		id   string
		role domain.Role
	}{
		{reviewerID, domain.RoleReviewer},
		{reviewerID, domain.RoleApprover}, // intentionally also has approver role to test SoD
		{approverID, domain.RoleApprover},
		{financeID, domain.RoleFinanceOfficer},
		{ownerID, domain.RoleAuditor},
	} {
		r := doJSON(t, h, http.MethodPost, "/api/v1/orgs/"+org.ID+"/members", ownerTok, map[string]any{
			"user_id": member.id,
			"role":    member.role,
		})
		if r.Code != http.StatusNoContent {
			t.Fatalf("add member %s failed: %d %s", member.role, r.Code, r.Body.String())
		}
	}

	// 2. Tenant Isolation: outsider cannot read Org A's programmes or audit logs
	if r := doJSON(t, h, http.MethodGet, "/api/v1/orgs/"+org.ID+"/programmes", outsiderTok, nil); r.Code != http.StatusForbidden {
		t.Fatalf("expected 403 for cross-tenant programme read, got %d", r.Code)
	}
	if r := doJSON(t, h, http.MethodGet, "/api/v1/orgs/"+org.ID+"/audit-logs", outsiderTok, nil); r.Code != http.StatusForbidden {
		t.Fatalf("expected 403 for cross-tenant audit read, got %d", r.Code)
	}

	// 3. Create & publish programme (budget 100 USDC, max award 60 USDC, suppression cohort 3)
	rec = doJSON(t, h, http.MethodPost, "/api/v1/orgs/"+org.ID+"/programmes", ownerTok, map[string]any{
		"name":                        "Emergency Maternal Care Q1",
		"purpose":                     "Direct clinical support for maternal emergencies",
		"eligibility_criteria":        "Verified clinical referral",
		"budget_base_units":           1_000_000_000,
		"max_award_base_units":        600_000_000,
		"asset_code":                  "USDC",
		"asset_issuer":                "GBBD47IF6LWK7P7MDEVSCWR7DPUWV3NY3DTQEVFL4NAT4AQH3ZLLFLA5",
		"escrow_contract_id":          "CAUMZGJKUGUMQ4O4YSKIRCV6FU23ABZZAJQTH3RDBN7U5SWVSLSAE332",
		"public_transparency_enabled": true,
		"min_suppression_cohort":      3,
	})
	if rec.Code != http.StatusCreated {
		t.Fatalf("create programme failed: %d %s", rec.Code, rec.Body.String())
	}
	var prog domain.Programme
	_ = json.NewDecoder(rec.Body).Decode(&prog)

	// Publish programme & record escrow funding
	rec = doJSON(t, h, http.MethodPatch, "/api/v1/orgs/"+org.ID+"/programmes/"+prog.ID+"/status", ownerTok, map[string]any{
		"status": domain.ProgrammePublished,
	})
	if rec.Code != http.StatusOK {
		t.Fatalf("publish programme failed: %d", rec.Code)
	}
	rec = doJSON(t, h, http.MethodPost, "/api/v1/orgs/"+org.ID+"/programmes/"+prog.ID+"/funding", financeTok, map[string]any{
		"amount_base_units": 1_000_000_000,
		"stellar_tx_hash":   "779c545d9460ca242d5417bcdceead11b3ba59fa671d0098453a0ea6e6e1aed1",
	})
	if rec.Code != http.StatusCreated {
		t.Fatalf("record funding failed: %d", rec.Code)
	}

	// 4. Applicant submits application
	rec = doJSON(t, h, http.MethodPost, "/api/v1/programmes/"+prog.ID+"/applications", applicantTok, map[string]any{
		"requested_base_units": 500_000_000,
		"destination_wallet":   sampleWallet,
		"summary_note":         "Private medical evidence reference off-chain",
	})
	if rec.Code != http.StatusCreated {
		t.Fatalf("submit application failed: %d %s", rec.Code, rec.Body.String())
	}
	var app domain.Application
	_ = json.NewDecoder(rec.Body).Decode(&app)

	// 5. Reviewer recommends
	rec = doJSON(t, h, http.MethodPost, "/api/v1/orgs/"+org.ID+"/applications/"+app.ID+"/reviews", reviewerTok, map[string]any{
		"recommendation": "recommend",
		"notes":          "Meets all published criteria",
	})
	if rec.Code != http.StatusCreated {
		t.Fatalf("review failed: %d %s", rec.Code, rec.Body.String())
	}

	// 6. Separation of Duties: reviewer CANNOT approve their own reviewed case even with approver role
	rec = doJSON(t, h, http.MethodPost, "/api/v1/orgs/"+org.ID+"/applications/"+app.ID+"/decision", reviewerTok, map[string]any{
		"approve": true,
		"reason":  "Self approval attempt",
	})
	if rec.Code != http.StatusForbidden {
		t.Fatalf("expected 403 SoD violation for self-approval, got %d", rec.Code)
	}

	// Independent approver approves
	rec = doJSON(t, h, http.MethodPost, "/api/v1/orgs/"+org.ID+"/applications/"+app.ID+"/decision", approverTok, map[string]any{
		"approve": true,
		"reason":  "Approved under governance policy",
	})
	if rec.Code != http.StatusOK {
		t.Fatalf("approver decision failed: %d %s", rec.Code, rec.Body.String())
	}

	// 7. Create award (exceeding max award rejected; valid award succeeds)
	rec = doJSON(t, h, http.MethodPost, "/api/v1/orgs/"+org.ID+"/awards", ownerTok, map[string]any{
		"application_id":    app.ID,
		"amount_base_units": 700_000_000,
		"tranche_count":     2,
	})
	if rec.Code != http.StatusUnprocessableEntity {
		t.Fatalf("expected 422 for exceeding max award, got %d", rec.Code)
	}

	rec = doJSON(t, h, http.MethodPost, "/api/v1/orgs/"+org.ID+"/awards", ownerTok, map[string]any{
		"application_id":    app.ID,
		"amount_base_units": 500_000_000,
		"tranche_count":     2,
	})
	if rec.Code != http.StatusCreated {
		t.Fatalf("create award failed: %d %s", rec.Code, rec.Body.String())
	}
	var award domain.Award
	_ = json.NewDecoder(rec.Body).Decode(&award)

	// 8. Create idempotent disbursement (tranche 1) & verify duplicate idempotency key blocked
	disbPayload := map[string]any{
		"award_id":          award.ID,
		"idempotency_key":   "disb-tranche-1-unique",
		"tranche_index":     1,
		"amount_base_units": 250_000_000,
		"condition_hash":    strings.Repeat("1f", 32),
		"stellar_tx_hash":   "f2e16525aa4207382d810c4f43eaa592da05b57b39141432efbffa3b6ce7375b",
	}
	rec = doJSON(t, h, http.MethodPost, "/api/v1/orgs/"+org.ID+"/disbursements", financeTok, disbPayload)
	if rec.Code != http.StatusCreated {
		t.Fatalf("create disbursement failed: %d %s", rec.Code, rec.Body.String())
	}
	var disb domain.Disbursement
	_ = json.NewDecoder(rec.Body).Decode(&disb)

	// Duplicate idempotency key -> 409 Conflict
	if dup := doJSON(t, h, http.MethodPost, "/api/v1/orgs/"+org.ID+"/disbursements", financeTok, disbPayload); dup.Code != http.StatusConflict {
		t.Fatalf("expected 409 for duplicate idempotency key, got %d", dup.Code)
	}

	// 9. Reconcile: first returns Unknown (timeout), then authoritative Successful
	rec = doJSON(t, h, http.MethodPost, "/api/v1/orgs/"+org.ID+"/disbursements/"+disb.ID+"/reconcile", financeTok, nil)
	if rec.Code != http.StatusOK {
		t.Fatalf("reconcile unknown failed: %d", rec.Code)
	}
	var unk domain.Disbursement
	_ = json.NewDecoder(rec.Body).Decode(&unk)
	if unk.Status != domain.DisbursementUnknown {
		t.Fatalf("expected unknown status on timeout, got %s", unk.Status)
	}

	verifier.status = domain.DisbursementSuccessful
	rec = doJSON(t, h, http.MethodPost, "/api/v1/orgs/"+org.ID+"/disbursements/"+disb.ID+"/reconcile", financeTok, nil)
	if rec.Code != http.StatusOK {
		t.Fatalf("reconcile success failed: %d", rec.Code)
	}
	var okDisb domain.Disbursement
	_ = json.NewDecoder(rec.Body).Decode(&okDisb)
	if okDisb.Status != domain.DisbursementSuccessful {
		t.Fatalf("expected successful status, got %s", okDisb.Status)
	}

	// 10. Public Transparency Endpoint: privacy suppression + zero PII leakage
	pubRec := doJSON(t, h, http.MethodGet, "/api/v1/public/transparency", "", nil)
	if pubRec.Code != http.StatusOK {
		t.Fatalf("public transparency failed: %d", pubRec.Code)
	}
	rawBody := pubRec.Body.String()
	for _, forbidden := range []string{"PrivatePatient", "SensitiveName", "patient@example.org", sampleWallet, app.ReferenceCode} {
		if strings.Contains(rawBody, forbidden) {
			t.Fatalf("PRIVACY LEAK: public transparency response exposed %q", forbidden)
		}
	}
	var pubResp struct {
		Network    string                          `json:"network"`
		Programmes []domain.PublicProgrammeSummary `json:"programmes"`
	}
	_ = json.Unmarshal([]byte(rawBody), &pubResp)
	if len(pubResp.Programmes) != 1 {
		t.Fatalf("expected 1 public programme, got %d", len(pubResp.Programmes))
	}
	if !pubResp.Programmes[0].SuppressedForPrivacy {
		t.Fatalf("expected small cohort (1 < 3) to be suppressed for privacy")
	}
	if pubResp.Programmes[0].TotalDisbursedUnits != 250_000_000 {
		t.Fatalf("expected 250000000 disbursed, got %d", pubResp.Programmes[0].TotalDisbursedUnits)
	}

	// 11. Audit log records actions cleanly
	auditRec := doJSON(t, h, http.MethodGet, "/api/v1/orgs/"+org.ID+"/audit-logs", ownerTok, nil)
	if auditRec.Code != http.StatusOK {
		t.Fatalf("audit logs failed: %d", auditRec.Code)
	}
	var logs []domain.AuditLog
	_ = json.NewDecoder(auditRec.Body).Decode(&logs)
	if len(logs) < 8 {
		t.Fatalf("expected at least 8 audit events, got %d", len(logs))
	}
}
