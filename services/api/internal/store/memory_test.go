package store

import (
	"errors"
	"fmt"
	"sync"
	"testing"

	"github.com/Sorobo-Gate/curagrant/services/api/internal/domain"
)

const testStellarWallet = "GAYVUOIPXTTDJSJOQX4FS5ASFLDN5FVFLFWG2G46BROM2D2545TLQAPI"

type testFixture struct {
	store      *MemoryStore
	org        *domain.Organisation
	prog       *domain.Programme
	ownerID    string
	reviewerID string
	approverID string
	financeID  string
}

func newProgrammeFixture(t *testing.T, budget, maxAward int64, minCohort int, publicEnabled bool) *testFixture {
	t.Helper()

	st := NewMemoryStore()
	owner, err := st.CreateUser("owner@curagrant.org", "Ada", "Okafor", "hash-owner")
	if err != nil {
		t.Fatalf("create owner: %v", err)
	}
	reviewer, err := st.CreateUser("reviewer@curagrant.org", "Chidi", "Eze", "hash-rev")
	if err != nil {
		t.Fatalf("create reviewer: %v", err)
	}
	approver, err := st.CreateUser("approver@curagrant.org", "Ngozi", "Bello", "hash-app")
	if err != nil {
		t.Fatalf("create approver: %v", err)
	}
	finance, err := st.CreateUser("finance@curagrant.org", "Tunde", "Adeyemi", "hash-fin")
	if err != nil {
		t.Fatalf("create finance: %v", err)
	}

	org, err := st.CreateOrganisation(owner.ID, "CuraGrant Health Fund", "grants@curagrant.org", "NG", "corr-org")
	if err != nil {
		t.Fatalf("create org: %v", err)
	}

	prog, err := st.CreateProgramme(domain.Programme{
		OrgID:                     org.ID,
		Name:                      "Maternal Care Programme",
		Purpose:                   "Emergency maternal health grants",
		EligibilityCriteria:       "Verified clinical referral",
		BudgetBaseUnits:           budget,
		MaxAwardBaseUnits:         maxAward,
		AssetCode:                 "USDC",
		StellarNetwork:            "testnet",
		PublicTransparencyEnabled: publicEnabled,
		MinSuppressionCohort:      minCohort,
		CreatedBy:                 owner.ID,
	}, "corr-prog")
	if err != nil {
		t.Fatalf("create programme: %v", err)
	}

	prog, err = st.UpdateProgrammeStatus(org.ID, prog.ID, owner.ID, domain.ProgrammePublished, "corr-pub")
	if err != nil {
		t.Fatalf("publish programme: %v", err)
	}

	return &testFixture{
		store:      st,
		org:        org,
		prog:       prog,
		ownerID:    owner.ID,
		reviewerID: reviewer.ID,
		approverID: approver.ID,
		financeID:  finance.ID,
	}
}

func (f *testFixture) createApprovedApplication(t *testing.T, idx int, requestedAmount int64) *domain.Application {
	t.Helper()

	applicant, err := f.store.CreateUser(
		fmt.Sprintf("applicant-%d@example.org", idx),
		"Patient",
		fmt.Sprintf("Case%d", idx),
		"hash-applicant",
	)
	if err != nil {
		t.Fatalf("create applicant %d: %v", idx, err)
	}

	app, err := f.store.SubmitApplication(
		f.prog.ID,
		applicant.ID,
		"",
		testStellarWallet,
		fmt.Sprintf("Clinical referral #%d", idx),
		requestedAmount,
		fmt.Sprintf("corr-sub-%d", idx),
	)
	if err != nil {
		t.Fatalf("submit application %d: %v", idx, err)
	}

	if _, err := f.store.ReviewApplication(
		f.org.ID,
		app.ID,
		f.reviewerID,
		"recommend",
		"Verified documentation",
		fmt.Sprintf("corr-rev-%d", idx),
	); err != nil {
		t.Fatalf("review application %d: %v", idx, err)
	}

	approved, err := f.store.ApproveApplication(
		f.org.ID,
		app.ID,
		f.approverID,
		true,
		"Approved by committee",
		fmt.Sprintf("corr-appr-%d", idx),
	)
	if err != nil {
		t.Fatalf("approve application %d: %v", idx, err)
	}
	return approved
}

func findProgrammeSummary(t *testing.T, st *MemoryStore, progID string) domain.PublicProgrammeSummary {
	t.Helper()
	for _, s := range st.PublicTransparencySummaries() {
		if s.ProgrammeID == progID {
			return s
		}
	}
	t.Fatalf("programme %s not found in PublicTransparencySummaries", progID)
	return domain.PublicProgrammeSummary{}
}

// TestConcurrentCreateAwardNeverExceedsBudget verifies FR-17/FR-18 atomic budget reservation
// under high goroutine contention with the Go race detector enabled.
func TestConcurrentCreateAwardNeverExceedsBudget(t *testing.T) {
	tests := []struct {
		name            string
		budget          int64
		maxAward        int64
		awardAmount     int64
		goroutines      int
		expectedSuccess int
	}{
		{
			name:            "partial remainder rejects overflow awards",
			budget:          1000,
			maxAward:        300,
			awardAmount:     300,
			goroutines:      24,
			expectedSuccess: 3, // 3 * 300 = 900 <= 1000; 4th would be 1200 > 1000
		},
		{
			name:            "exact budget boundary fills without exceeding",
			budget:          1000,
			maxAward:        250,
			awardAmount:     250,
			goroutines:      20,
			expectedSuccess: 4, // 4 * 250 = 1000 == budget
		},
	}

	for _, tc := range tests {
		t.Run(tc.name, func(t *testing.T) {
			fx := newProgrammeFixture(t, tc.budget, tc.maxAward, 3, true)

			appIDs := make([]string, tc.goroutines)
			for i := 0; i < tc.goroutines; i++ {
				app := fx.createApprovedApplication(t, i, tc.awardAmount)
				appIDs[i] = app.ID
			}

			type result struct {
				award *domain.Award
				err   error
			}
			results := make(chan result, tc.goroutines)
			start := make(chan struct{})

			var wg sync.WaitGroup
			for i, appID := range appIDs {
				wg.Add(1)
				go func(idx int, id string) {
					defer wg.Done()
					<-start
					award, err := fx.store.CreateAward(
						fx.org.ID,
						id,
						fx.ownerID,
						tc.awardAmount,
						1,
						fmt.Sprintf("corr-award-%d", idx),
					)
					results <- result{award: award, err: err}
				}(i, appID)
			}

			// Release all goroutines simultaneously to maximize lock contention.
			close(start)
			wg.Wait()
			close(results)

			var succeeded int
			var budgetExceeded int
			var totalAwarded int64

			for res := range results {
				if res.err == nil {
					succeeded++
					totalAwarded += res.award.AmountBaseUnits
				} else if errors.Is(res.err, ErrBudgetExceeded) {
					budgetExceeded++
				} else {
					t.Errorf("unexpected CreateAward error: %v", res.err)
				}
			}

			if succeeded != tc.expectedSuccess {
				t.Fatalf("expected %d awards to succeed, got %d (budgetExceeded=%d)", tc.expectedSuccess, succeeded, budgetExceeded)
			}
			if budgetExceeded != tc.goroutines-tc.expectedSuccess {
				t.Fatalf("expected %d ErrBudgetExceeded errors, got %d", tc.goroutines-tc.expectedSuccess, budgetExceeded)
			}
			if totalAwarded > tc.budget {
				t.Fatalf("total awarded %d exceeded programme budget %d", totalAwarded, tc.budget)
			}

			summary := findProgrammeSummary(t, fx.store, fx.prog.ID)
			if summary.TotalReservedUnits != totalAwarded {
				t.Fatalf("expected summary TotalReservedUnits=%d, got %d", totalAwarded, summary.TotalReservedUnits)
			}
			if summary.TotalReservedUnits > tc.budget {
				t.Fatalf("summary TotalReservedUnits=%d exceeded budget=%d", summary.TotalReservedUnits, tc.budget)
			}
		})
	}
}

// TestPublicTransparencyPrivacyCohortThreshold verifies FR-39 small-cohort suppression
// at MinSuppressionCohort - 1 and unsuppression once MinSuppressionCohort is reached.
func TestPublicTransparencyPrivacyCohortThreshold(t *testing.T) {
	const minCohort = 4
	fx := newProgrammeFixture(t, 10_000, 1_000, minCohort, true)

	if _, err := fx.store.RecordProgrammeFunding(fx.org.ID, fx.prog.ID, fx.financeID, 10_000, "tx-fund-001", "corr-fund"); err != nil {
		t.Fatalf("record funding: %v", err)
	}

	// Below threshold: 0 through MinSuppressionCohort - 1 awards must stay suppressed.
	expectedHashes := make([]string, 0, minCohort)
	for count := 0; count < minCohort; count++ {
		if count > 0 {
			app := fx.createApprovedApplication(t, count, 500)
			award, err := fx.store.CreateAward(fx.org.ID, app.ID, fx.ownerID, 500, 1, fmt.Sprintf("corr-aw-%d", count))
			if err != nil {
				t.Fatalf("create award %d: %v", count, err)
			}
			txHash := fmt.Sprintf("tx-confirmed-%03d", count)
			disb, err := fx.store.CreateDisbursement(
				fx.org.ID,
				award.ID,
				fx.financeID,
				fmt.Sprintf("idem-priv-%d", count),
				"cond-hash",
				txHash,
				1,
				500,
				fmt.Sprintf("corr-disb-%d", count),
			)
			if err != nil {
				t.Fatalf("create disbursement %d: %v", count, err)
			}
			if _, err := fx.store.ReconcileDisbursement(
				fx.org.ID,
				disb.ID,
				fx.financeID,
				domain.DisbursementSuccessful,
				txHash,
				fmt.Sprintf("corr-rec-%d", count),
			); err != nil {
				t.Fatalf("reconcile disbursement %d: %v", count, err)
			}
			expectedHashes = append(expectedHashes, txHash)
		}

		summary := findProgrammeSummary(t, fx.store, fx.prog.ID)
		if !summary.SuppressedForPrivacy {
			t.Fatalf("at awardCount=%d (< MinSuppressionCohort=%d), expected SuppressedForPrivacy=true", count, minCohort)
		}
		if summary.AwardCount != nil {
			t.Fatalf("at awardCount=%d, expected nil AwardCount while suppressed, got %d", count, *summary.AwardCount)
		}
		if len(summary.VerifiedTxHashes) != 0 {
			t.Fatalf("at awardCount=%d, expected empty VerifiedTxHashes while suppressed, got %v", count, summary.VerifiedTxHashes)
		}
		if summary.TotalReservedUnits != int64(count*500) {
			t.Fatalf("at awardCount=%d, expected TotalReservedUnits=%d, got %d", count, count*500, summary.TotalReservedUnits)
		}
		if summary.TotalDisbursedUnits != int64(count*500) {
			t.Fatalf("at awardCount=%d, expected TotalDisbursedUnits=%d, got %d", count, count*500, summary.TotalDisbursedUnits)
		}
	}

	// Reaching MinSuppressionCohort unsuppresses award count and verified transaction hashes.
	app := fx.createApprovedApplication(t, minCohort, 500)
	award, err := fx.store.CreateAward(fx.org.ID, app.ID, fx.ownerID, 500, 1, "corr-aw-threshold")
	if err != nil {
		t.Fatalf("create threshold award: %v", err)
	}
	thresholdTx := fmt.Sprintf("tx-confirmed-%03d", minCohort)
	disb, err := fx.store.CreateDisbursement(
		fx.org.ID,
		award.ID,
		fx.financeID,
		"idem-priv-threshold",
		"cond-hash",
		thresholdTx,
		1,
		500,
		"corr-disb-threshold",
	)
	if err != nil {
		t.Fatalf("create threshold disbursement: %v", err)
	}
	if _, err := fx.store.ReconcileDisbursement(
		fx.org.ID,
		disb.ID,
		fx.financeID,
		domain.DisbursementSuccessful,
		thresholdTx,
		"corr-rec-threshold",
	); err != nil {
		t.Fatalf("reconcile threshold disbursement: %v", err)
	}
	expectedHashes = append(expectedHashes, thresholdTx)

	summary := findProgrammeSummary(t, fx.store, fx.prog.ID)
	if summary.SuppressedForPrivacy {
		t.Fatalf("at awardCount=%d (== MinSuppressionCohort), expected SuppressedForPrivacy=false", minCohort)
	}
	if summary.AwardCount == nil || *summary.AwardCount != minCohort {
		t.Fatalf("expected AwardCount=%d, got %v", minCohort, summary.AwardCount)
	}
	if len(summary.VerifiedTxHashes) != minCohort {
		t.Fatalf("expected %d VerifiedTxHashes, got %d (%v)", minCohort, len(summary.VerifiedTxHashes), summary.VerifiedTxHashes)
	}
	hashSet := make(map[string]bool, len(summary.VerifiedTxHashes))
	for _, h := range summary.VerifiedTxHashes {
		hashSet[h] = true
	}
	for _, want := range expectedHashes {
		if !hashSet[want] {
			t.Errorf("expected VerifiedTxHashes to include %q, got %v", want, summary.VerifiedTxHashes)
		}
	}
}

// TestCreateDisbursementRejectsOverDisbursementWhilePendingConfirmation verifies FR-21/FR-22/FR-33
// in-flight accounting so concurrent or sequential disbursements cannot over-release an award.
func TestCreateDisbursementRejectsOverDisbursementWhilePendingConfirmation(t *testing.T) {
	fx := newProgrammeFixture(t, 5_000, 1_000, 3, true)
	app := fx.createApprovedApplication(t, 1, 1_000)

	award, err := fx.store.CreateAward(fx.org.ID, app.ID, fx.ownerID, 1_000, 3, "corr-aw-1")
	if err != nil {
		t.Fatalf("create award: %v", err)
	}

	// Non-empty txHash places disbursement directly into PendingConfirmation.
	first, err := fx.store.CreateDisbursement(
		fx.org.ID,
		award.ID,
		fx.financeID,
		"idem-tranche-1",
		"cond-1",
		"tx-inflight-001",
		1,
		600,
		"corr-disb-1",
	)
	if err != nil {
		t.Fatalf("create first disbursement: %v", err)
	}
	if first.Status != domain.DisbursementPendingConfirmation {
		t.Fatalf("expected status %q, got %q", domain.DisbursementPendingConfirmation, first.Status)
	}

	// Over-disbursement while tranche 1 is still PendingConfirmation must be rejected.
	if _, err := fx.store.CreateDisbursement(
		fx.org.ID,
		award.ID,
		fx.financeID,
		"idem-tranche-2-over",
		"cond-2",
		"tx-inflight-002",
		2,
		500, // 600 in-flight + 500 = 1100 > 1000
		"corr-disb-2-over",
	); !errors.Is(err, ErrExceedsAwardRemaining) {
		t.Fatalf("expected ErrExceedsAwardRemaining for over-disbursement, got %v", err)
	}

	// Exact remaining balance (400) while tranche 1 is PendingConfirmation is permitted.
	second, err := fx.store.CreateDisbursement(
		fx.org.ID,
		award.ID,
		fx.financeID,
		"idem-tranche-2-exact",
		"cond-2",
		"tx-inflight-003",
		2,
		400, // 600 + 400 = 1000
		"corr-disb-2-exact",
	)
	if err != nil {
		t.Fatalf("expected exact remaining disbursement to succeed, got %v", err)
	}
	if second.Status != domain.DisbursementPendingConfirmation {
		t.Fatalf("expected second status %q, got %q", domain.DisbursementPendingConfirmation, second.Status)
	}

	// Any further disbursement while both are PendingConfirmation must be rejected.
	if _, err := fx.store.CreateDisbursement(
		fx.org.ID,
		award.ID,
		fx.financeID,
		"idem-tranche-3-over",
		"cond-3",
		"tx-inflight-004",
		3,
		1,
		"corr-disb-3-over",
	); !errors.Is(err, ErrExceedsAwardRemaining) {
		t.Fatalf("expected ErrExceedsAwardRemaining when full award is in-flight, got %v", err)
	}

	summary := findProgrammeSummary(t, fx.store, fx.prog.ID)
	if summary.PendingOrUnknownUnits != 1_000 {
		t.Fatalf("expected PendingOrUnknownUnits=1000, got %d", summary.PendingOrUnknownUnits)
	}
	if summary.TotalDisbursedUnits != 0 {
		t.Fatalf("expected TotalDisbursedUnits=0 before reconciliation, got %d", summary.TotalDisbursedUnits)
	}

	// Reconciling a failed in-flight disbursement frees its capacity for a retry.
	if _, err := fx.store.ReconcileDisbursement(
		fx.org.ID,
		second.ID,
		fx.financeID,
		domain.DisbursementFailed,
		"tx-inflight-003",
		"corr-rec-fail",
	); err != nil {
		t.Fatalf("reconcile failed disbursement: %v", err)
	}

	retry, err := fx.store.CreateDisbursement(
		fx.org.ID,
		award.ID,
		fx.financeID,
		"idem-tranche-2-retry",
		"cond-2",
		"tx-inflight-005",
		2,
		400,
		"corr-disb-2-retry",
	)
	if err != nil {
		t.Fatalf("expected retry after failed disbursement to succeed, got %v", err)
	}
	if retry.Status != domain.DisbursementPendingConfirmation {
		t.Fatalf("expected retry status %q, got %q", domain.DisbursementPendingConfirmation, retry.Status)
	}
}

// TestConcurrentCreateDisbursementNeverExceedsAward verifies race-free in-flight
// accounting when multiple goroutines attempt disbursements against the same award.
func TestConcurrentCreateDisbursementNeverExceedsAward(t *testing.T) {
	const (
		awardAmount = int64(1_000)
		trancheAmt  = int64(400)
		goroutines  = 12
	)

	fx := newProgrammeFixture(t, 5_000, awardAmount, 3, true)
	app := fx.createApprovedApplication(t, 1, awardAmount)

	award, err := fx.store.CreateAward(fx.org.ID, app.ID, fx.ownerID, awardAmount, goroutines, "corr-aw-race")
	if err != nil {
		t.Fatalf("create award: %v", err)
	}

	type result struct {
		disb *domain.Disbursement
		err  error
	}
	results := make(chan result, goroutines)
	start := make(chan struct{})

	var wg sync.WaitGroup
	for i := 0; i < goroutines; i++ {
		wg.Add(1)
		go func(idx int) {
			defer wg.Done()
			<-start
			disb, err := fx.store.CreateDisbursement(
				fx.org.ID,
				award.ID,
				fx.financeID,
				fmt.Sprintf("idem-race-%d", idx),
				"cond-race",
				fmt.Sprintf("tx-race-%d", idx),
				idx+1,
				trancheAmt,
				fmt.Sprintf("corr-race-%d", idx),
			)
			results <- result{disb: disb, err: err}
		}(i)
	}

	close(start)
	wg.Wait()
	close(results)

	var succeeded int
	var exceeded int
	var totalInFlight int64
	for res := range results {
		if res.err == nil {
			succeeded++
			totalInFlight += res.disb.AmountBaseUnits
		} else if errors.Is(res.err, ErrExceedsAwardRemaining) {
			exceeded++
		} else {
			t.Errorf("unexpected CreateDisbursement error: %v", res.err)
		}
	}

	if succeeded != 2 {
		t.Fatalf("expected exactly 2 disbursements to succeed (800 <= 1000), got %d", succeeded)
	}
	if exceeded != goroutines-2 {
		t.Fatalf("expected %d ErrExceedsAwardRemaining errors, got %d", goroutines-2, exceeded)
	}
	if totalInFlight > awardAmount {
		t.Fatalf("total in-flight %d exceeded award amount %d", totalInFlight, awardAmount)
	}
}
