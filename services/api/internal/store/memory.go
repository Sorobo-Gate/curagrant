package store

import (
	"fmt"
	"strings"
	"sync"
	"time"

	"github.com/Sorobo-Gate/curagrant/services/api/internal/domain"
	"github.com/google/uuid"
)

type sessionRecord struct {
	userID    string
	expiresAt time.Time
}

// MemoryStore is a concurrency-safe, tenant-isolated repository enforcing all GRANTSY
// financial, RBAC, separation-of-duties, idempotency, and privacy invariants.
type MemoryStore struct {
	mu            sync.RWMutex
	usersByID     map[string]*domain.User
	usersByEmail  map[string]*domain.User
	sessions      map[string]sessionRecord
	orgs          map[string]*domain.Organisation
	memberships   map[string]map[string]map[domain.Role]bool // orgID -> userID -> roles
	programmes    map[string]*domain.Programme
	applications  map[string]*domain.Application
	reviews       map[string][]*domain.Review // applicationID -> reviews
	awards        map[string]*domain.Award
	awardByApp    map[string]string // applicationID -> awardID
	disbursements map[string]*domain.Disbursement
	idempotency   map[string]string // idempotencyKey -> disbursementID
	ledger        []domain.LedgerEntry
	auditLogs     []domain.AuditLog
}

func NewMemoryStore() *MemoryStore {
	return &MemoryStore{
		usersByID:     make(map[string]*domain.User),
		usersByEmail:  make(map[string]*domain.User),
		sessions:      make(map[string]sessionRecord),
		orgs:          make(map[string]*domain.Organisation),
		memberships:   make(map[string]map[string]map[domain.Role]bool),
		programmes:    make(map[string]*domain.Programme),
		applications:  make(map[string]*domain.Application),
		reviews:       make(map[string][]*domain.Review),
		awards:        make(map[string]*domain.Award),
		awardByApp:    make(map[string]string),
		disbursements: make(map[string]*domain.Disbursement),
		idempotency:   make(map[string]string),
	}
}

func IsValidStellarPublicKey(addr string) bool {
	if len(addr) != 56 || !strings.HasPrefix(addr, "G") {
		return false
	}
	for _, r := range addr {
		if !((r >= 'A' && r <= 'Z') || (r >= '2' && r <= '7')) {
			return false
		}
	}
	return true
}

func (s *MemoryStore) CreateUser(email, firstName, lastName, passwordHash string) (*domain.User, error) {
	s.mu.Lock()
	defer s.mu.Unlock()

	norm := strings.ToLower(strings.TrimSpace(email))
	if _, exists := s.usersByEmail[norm]; exists {
		return nil, ErrAlreadyExists
	}
	u := &domain.User{
		ID:           uuid.NewString(),
		Email:        norm,
		FirstName:    strings.TrimSpace(firstName),
		LastName:     strings.TrimSpace(lastName),
		PasswordHash: passwordHash,
		CreatedAt:    time.Now().UTC(),
	}
	s.usersByID[u.ID] = u
	s.usersByEmail[norm] = u
	return u, nil
}

func (s *MemoryStore) FindUserByEmail(email string) (*domain.User, error) {
	s.mu.RLock()
	defer s.mu.RUnlock()

	u, ok := s.usersByEmail[strings.ToLower(strings.TrimSpace(email))]
	if !ok {
		return nil, ErrNotFound
	}
	return u, nil
}

func (s *MemoryStore) FindUserByID(id string) (*domain.User, error) {
	s.mu.RLock()
	defer s.mu.RUnlock()

	u, ok := s.usersByID[id]
	if !ok {
		return nil, ErrNotFound
	}
	return u, nil
}

func (s *MemoryStore) CreateSession(tokenHash, userID string, ttl time.Duration) {
	s.mu.Lock()
	defer s.mu.Unlock()
	s.sessions[tokenHash] = sessionRecord{
		userID:    userID,
		expiresAt: time.Now().UTC().Add(ttl),
	}
}

func (s *MemoryStore) GetSessionUser(tokenHash string) (*domain.User, error) {
	s.mu.RLock()
	defer s.mu.RUnlock()

	rec, ok := s.sessions[tokenHash]
	if !ok || time.Now().UTC().After(rec.expiresAt) {
		return nil, ErrUnauthorized
	}
	u, ok := s.usersByID[rec.userID]
	if !ok {
		return nil, ErrUnauthorized
	}
	return u, nil
}

func (s *MemoryStore) DeleteSession(tokenHash string) {
	s.mu.Lock()
	defer s.mu.Unlock()
	delete(s.sessions, tokenHash)
}

func (s *MemoryStore) CreateOrganisation(ownerID, name, contactEmail, country, corrID string) (*domain.Organisation, error) {
	s.mu.Lock()
	defer s.mu.Unlock()

	if country == "" {
		country = "NG"
	}
	org := &domain.Organisation{
		ID:           uuid.NewString(),
		Name:         strings.TrimSpace(name),
		ContactEmail: strings.TrimSpace(contactEmail),
		Country:      country,
		Status:       "active",
		CreatedAt:    time.Now().UTC(),
	}
	s.orgs[org.ID] = org
	s.addMembershipLocked(org.ID, ownerID, domain.RoleOrgOwner)
	s.appendAuditLocked(org.ID, ownerID, domain.RoleOrgOwner, "org.create", "organisation", org.ID, "success", corrID)
	return org, nil
}

func (s *MemoryStore) AddOrgMember(orgID, actorID, targetUserID string, role domain.Role, corrID string) error {
	s.mu.Lock()
	defer s.mu.Unlock()

	if _, ok := s.orgs[orgID]; !ok {
		return ErrNotFound
	}
	if _, ok := s.usersByID[targetUserID]; !ok {
		return ErrNotFound
	}
	s.addMembershipLocked(orgID, targetUserID, role)
	s.appendAuditLocked(orgID, actorID, domain.RoleOrgOwner, "org.member.add", "user", targetUserID, "success", corrID)
	return nil
}

func (s *MemoryStore) HasOrgRole(orgID, userID string, allowed ...domain.Role) bool {
	s.mu.RLock()
	defer s.mu.RUnlock()

	userRoles := s.memberships[orgID][userID]
	if len(userRoles) == 0 {
		return false
	}
	for _, r := range allowed {
		if userRoles[r] {
			return true
		}
	}
	return false
}

func (s *MemoryStore) CreateProgramme(p domain.Programme, corrID string) (*domain.Programme, error) {
	s.mu.Lock()
	defer s.mu.Unlock()

	if _, ok := s.orgs[p.OrgID]; !ok {
		return nil, ErrNotFound
	}
	if p.BudgetBaseUnits <= 0 || p.MaxAwardBaseUnits <= 0 || p.MaxAwardBaseUnits > p.BudgetBaseUnits {
		return nil, ErrInvalidState
	}
	if p.MinSuppressionCohort <= 0 {
		p.MinSuppressionCohort = 3
	}
	if p.StellarNetwork == "" {
		p.StellarNetwork = "testnet"
	}
	p.ID = uuid.NewString()
	p.Status = domain.ProgrammeDraft
	p.Version = 1
	p.CreatedAt = time.Now().UTC()

	cp := p
	s.programmes[cp.ID] = &cp
	s.appendAuditLocked(cp.OrgID, cp.CreatedBy, domain.RoleProgrammeManager, "programme.create", "programme", cp.ID, "success", corrID)
	return &cp, nil
}

func (s *MemoryStore) ListOrgProgrammes(orgID string) []*domain.Programme {
	s.mu.RLock()
	defer s.mu.RUnlock()

	var out []*domain.Programme
	for _, p := range s.programmes {
		if p.OrgID == orgID {
			cp := *p
			out = append(out, &cp)
		}
	}
	return out
}

func (s *MemoryStore) UpdateProgrammeStatus(orgID, progID, actorID string, status domain.ProgrammeStatus, corrID string) (*domain.Programme, error) {
	s.mu.Lock()
	defer s.mu.Unlock()

	p, ok := s.programmes[progID]
	if !ok || p.OrgID != orgID {
		return nil, ErrNotFound
	}
	p.Status = status
	p.Version++
	s.appendAuditLocked(orgID, actorID, domain.RoleProgrammeManager, "programme.status."+string(status), "programme", progID, "success", corrID)
	cp := *p
	return &cp, nil
}

func (s *MemoryStore) RecordProgrammeFunding(orgID, progID, actorID string, amount int64, txHash, corrID string) (*domain.LedgerEntry, error) {
	s.mu.Lock()
	defer s.mu.Unlock()

	p, ok := s.programmes[progID]
	if !ok || p.OrgID != orgID {
		return nil, ErrNotFound
	}
	if amount <= 0 {
		return nil, ErrInvalidState
	}
	entry := domain.LedgerEntry{
		ID:              uuid.NewString(),
		OrgID:           orgID,
		ProgrammeID:     progID,
		ReferenceID:     progID,
		EntryType:       domain.LedgerFunding,
		AmountBaseUnits: amount,
		AssetCode:       p.AssetCode,
		StellarTxHash:   txHash,
		CorrelationID:   corrID,
		CreatedAt:       time.Now().UTC(),
	}
	s.ledger = append(s.ledger, entry)
	s.appendAuditLocked(orgID, actorID, domain.RoleFinanceOfficer, "escrow.fund", "programme", progID, "success", corrID)
	return &entry, nil
}

func (s *MemoryStore) SubmitApplication(progID, applicantID, assistedBy, destinationWallet, summary string, requestedAmount int64, corrID string) (*domain.Application, error) {
	s.mu.Lock()
	defer s.mu.Unlock()

	p, ok := s.programmes[progID]
	if !ok {
		return nil, ErrNotFound
	}
	if p.Status != domain.ProgrammePublished {
		return nil, ErrInvalidState
	}
	if requestedAmount <= 0 || requestedAmount > p.MaxAwardBaseUnits {
		return nil, ErrMaxAwardExceeded
	}
	if !IsValidStellarPublicKey(destinationWallet) {
		return nil, ErrInvalidStellarAddress
	}

	app := &domain.Application{
		ID:                 uuid.NewString(),
		OrgID:              p.OrgID,
		ProgrammeID:        p.ID,
		ApplicantID:        applicantID,
		AssistedBy:         assistedBy,
		ReferenceCode:      fmt.Sprintf("CG-%s", strings.ToUpper(uuid.NewString()[:8])),
		RequestedBaseUnits: requestedAmount,
		DestinationWallet:  destinationWallet,
		SummaryNote:        summary,
		Status:             domain.ApplicationSubmitted,
		CreatedAt:          time.Now().UTC(),
	}
	s.applications[app.ID] = app
	s.appendAuditLocked(p.OrgID, applicantID, "", "application.submit", "application", app.ID, "success", corrID)
	cp := *app
	return &cp, nil
}

func (s *MemoryStore) ListOrgApplications(orgID string) []*domain.Application {
	s.mu.RLock()
	defer s.mu.RUnlock()

	var out []*domain.Application
	for _, a := range s.applications {
		if a.OrgID == orgID {
			cp := *a
			out = append(out, &cp)
		}
	}
	return out
}

func (s *MemoryStore) ReviewApplication(orgID, appID, reviewerID, recommendation, notes, corrID string) (*domain.Review, error) {
	s.mu.Lock()
	defer s.mu.Unlock()

	app, ok := s.applications[appID]
	if !ok || app.OrgID != orgID {
		return nil, ErrNotFound
	}
	if app.ApplicantID == reviewerID || app.AssistedBy == reviewerID {
		return nil, ErrSeparationOfDuties
	}
	rev := &domain.Review{
		ID:             uuid.NewString(),
		OrgID:          orgID,
		ApplicationID:  appID,
		ReviewerID:     reviewerID,
		Recommendation: recommendation,
		Notes:          notes,
		CreatedAt:      time.Now().UTC(),
	}
	s.reviews[appID] = append(s.reviews[appID], rev)
	app.ReviewedBy = reviewerID
	switch recommendation {
	case "recommend":
		app.Status = domain.ApplicationRecommended
	case "needs_info":
		app.Status = domain.ApplicationAwaitingInfo
	default:
		app.Status = domain.ApplicationUnderReview
	}
	s.appendAuditLocked(orgID, reviewerID, domain.RoleReviewer, "application.review", "application", appID, "success", corrID)
	cp := *rev
	return &cp, nil
}

// ApproveApplication enforces maker/checker separation of duties (PRD FR-16 / Section 9.6):
// the applicant, assisting case worker, or reviewer cannot approve the same case.
func (s *MemoryStore) ApproveApplication(orgID, appID, approverID string, approve bool, reason, corrID string) (*domain.Application, error) {
	s.mu.Lock()
	defer s.mu.Unlock()

	app, ok := s.applications[appID]
	if !ok || app.OrgID != orgID {
		return nil, ErrNotFound
	}
	if app.Status != domain.ApplicationRecommended && app.Status != domain.ApplicationAwaitingApproval {
		return nil, ErrInvalidState
	}
	if app.ApplicantID == approverID || app.AssistedBy == approverID || app.ReviewedBy == approverID {
		s.appendAuditLocked(orgID, approverID, domain.RoleApprover, "application.approve", "application", appID, "denied_sod", corrID)
		return nil, ErrSeparationOfDuties
	}

	app.ApprovedBy = approverID
	app.DecisionReason = reason
	if approve {
		app.Status = domain.ApplicationApproved
	} else {
		app.Status = domain.ApplicationRejected
	}
	s.appendAuditLocked(orgID, approverID, domain.RoleApprover, "application.decision."+string(app.Status), "application", appID, "success", corrID)
	cp := *app
	return &cp, nil
}

// CreateAward atomically reserves funds against the programme's budget (PRD FR-17 / FR-18).
func (s *MemoryStore) CreateAward(orgID, appID, actorID string, amount int64, trancheCount int, corrID string) (*domain.Award, error) {
	s.mu.Lock()
	defer s.mu.Unlock()

	app, ok := s.applications[appID]
	if !ok || app.OrgID != orgID {
		return nil, ErrNotFound
	}
	if app.Status != domain.ApplicationApproved {
		return nil, ErrInvalidState
	}
	if _, exists := s.awardByApp[appID]; exists {
		return nil, ErrAlreadyExists
	}
	p := s.programmes[app.ProgrammeID]
	if amount <= 0 || amount > p.MaxAwardBaseUnits {
		return nil, ErrMaxAwardExceeded
	}
	if trancheCount <= 0 {
		trancheCount = 1
	}

	committed := s.programmeCommittedLocked(p.ID)
	if committed+amount > p.BudgetBaseUnits {
		return nil, ErrBudgetExceeded
	}

	award := &domain.Award{
		ID:                uuid.NewString(),
		OrgID:             orgID,
		ProgrammeID:       p.ID,
		ApplicationID:     appID,
		ApprovedBy:        app.ApprovedBy,
		AmountBaseUnits:   amount,
		TrancheCount:      trancheCount,
		DestinationWallet: app.DestinationWallet,
		Status:            domain.AwardReserved,
		CreatedAt:         time.Now().UTC(),
	}
	s.awards[award.ID] = award
	s.awardByApp[appID] = award.ID
	app.Status = domain.ApplicationAwarded

	s.ledger = append(s.ledger, domain.LedgerEntry{
		ID:              uuid.NewString(),
		OrgID:           orgID,
		ProgrammeID:     p.ID,
		ReferenceID:     award.ID,
		EntryType:       domain.LedgerReservation,
		AmountBaseUnits: amount,
		AssetCode:       p.AssetCode,
		CorrelationID:   corrID,
		CreatedAt:       time.Now().UTC(),
	})
	s.appendAuditLocked(orgID, actorID, domain.RoleProgrammeManager, "award.create", "award", award.ID, "success", corrID)
	cp := *award
	return &cp, nil
}

// CreateDisbursement enforces unique idempotency_key, award bounds, and zero double-spend (PRD FR-21/22/33).
func (s *MemoryStore) CreateDisbursement(orgID, awardID, actorID, idempotencyKey, conditionHash, txHash string, trancheIndex int, amount int64, corrID string) (*domain.Disbursement, error) {
	s.mu.Lock()
	defer s.mu.Unlock()

	if strings.TrimSpace(idempotencyKey) == "" {
		return nil, ErrInvalidState
	}
	if _, dup := s.idempotency[idempotencyKey]; dup {
		return nil, ErrDuplicateIdempotencyKey
	}

	award, ok := s.awards[awardID]
	if !ok || award.OrgID != orgID {
		return nil, ErrNotFound
	}
	if award.Status == domain.AwardCancelled || award.Status == domain.AwardDisbursed {
		return nil, ErrInvalidState
	}
	if amount <= 0 || trancheIndex <= 0 || trancheIndex > award.TrancheCount {
		return nil, ErrInvalidState
	}

	// Count already confirmed + in-flight disbursements against award to prevent concurrent over-release
	inFlightOrDone := award.DisbursedBaseUnits
	for _, d := range s.disbursements {
		if d.AwardID == awardID && (d.Status == domain.DisbursementSubmitted ||
			d.Status == domain.DisbursementPendingConfirmation ||
			d.Status == domain.DisbursementUnknown ||
			d.Status == domain.DisbursementReconciliationRequired) {
			inFlightOrDone += d.AmountBaseUnits
		}
	}
	if inFlightOrDone+amount > award.AmountBaseUnits {
		return nil, ErrExceedsAwardRemaining
	}

	p := s.programmes[award.ProgrammeID]
	now := time.Now().UTC()
	status := domain.DisbursementSubmitted
	if txHash != "" {
		status = domain.DisbursementPendingConfirmation
	}
	disb := &domain.Disbursement{
		ID:                uuid.NewString(),
		OrgID:             orgID,
		ProgrammeID:       p.ID,
		AwardID:           awardID,
		IdempotencyKey:    idempotencyKey,
		TrancheIndex:      trancheIndex,
		AmountBaseUnits:   amount,
		AssetCode:         p.AssetCode,
		StellarNetwork:    p.StellarNetwork,
		DestinationWallet: award.DestinationWallet,
		ConditionHash:     conditionHash,
		StellarTxHash:     txHash,
		Status:            status,
		InitiatedBy:       actorID,
		CreatedAt:         now,
		UpdatedAt:         now,
	}
	s.disbursements[disb.ID] = disb
	s.idempotency[idempotencyKey] = disb.ID
	s.appendAuditLocked(orgID, actorID, domain.RoleFinanceOfficer, "disbursement.create", "disbursement", disb.ID, "success", corrID)
	cp := *disb
	return &cp, nil
}

func (s *MemoryStore) GetDisbursement(orgID, disbID string) (*domain.Disbursement, error) {
	s.mu.RLock()
	defer s.mu.RUnlock()
	d, ok := s.disbursements[disbID]
	if !ok || d.OrgID != orgID {
		return nil, ErrNotFound
	}
	cp := *d
	return &cp, nil
}

// ReconcileDisbursement applies an authoritative network check result idempotently (PRD FR-24 / FR-40).
func (s *MemoryStore) ReconcileDisbursement(orgID, disbID, actorID string, finalStatus domain.DisbursementStatus, txHash, corrID string) (*domain.Disbursement, error) {
	s.mu.Lock()
	defer s.mu.Unlock()

	d, ok := s.disbursements[disbID]
	if !ok || d.OrgID != orgID {
		return nil, ErrNotFound
	}
	// Idempotent: once confirmed Successful, never duplicate ledger release entries.
	if d.Status == domain.DisbursementSuccessful {
		cp := *d
		return &cp, nil
	}
	if txHash != "" {
		d.StellarTxHash = txHash
	}
	d.Status = finalStatus
	d.UpdatedAt = time.Now().UTC()

	if finalStatus == domain.DisbursementSuccessful {
		award := s.awards[d.AwardID]
		award.DisbursedBaseUnits += d.AmountBaseUnits
		if award.DisbursedBaseUnits >= award.AmountBaseUnits {
			award.Status = domain.AwardDisbursed
		} else {
			award.Status = domain.AwardPartiallyDisbursed
		}
		s.ledger = append(s.ledger, domain.LedgerEntry{
			ID:              uuid.NewString(),
			OrgID:           orgID,
			ProgrammeID:     d.ProgrammeID,
			ReferenceID:     d.ID,
			EntryType:       domain.LedgerRelease,
			AmountBaseUnits: d.AmountBaseUnits,
			AssetCode:       d.AssetCode,
			StellarTxHash:   d.StellarTxHash,
			CorrelationID:   corrID,
			CreatedAt:       time.Now().UTC(),
		})
	}

	s.appendAuditLocked(orgID, actorID, domain.RoleFinanceOfficer, "disbursement.reconcile."+string(finalStatus), "disbursement", disbID, "success", corrID)
	cp := *d
	return &cp, nil
}

func (s *MemoryStore) ListAuditLogs(orgID string) []domain.AuditLog {
	s.mu.RLock()
	defer s.mu.RUnlock()

	var out []domain.AuditLog
	for _, a := range s.auditLogs {
		if a.OrgID == orgID {
			out = append(out, a)
		}
	}
	return out
}

// PublicTransparencySummaries returns strictly allowlisted, reconciled aggregate metrics
// with cohort suppression to prevent beneficiary re-identification (PRD FR-39 / FR-40).
func (s *MemoryStore) PublicTransparencySummaries() []domain.PublicProgrammeSummary {
	s.mu.RLock()
	defer s.mu.RUnlock()

	asOf := time.Now().UTC().Format(time.RFC3339)
	var summaries []domain.PublicProgrammeSummary

	for _, p := range s.programmes {
		if !p.PublicTransparencyEnabled || p.Status == domain.ProgrammeDraft {
			continue
		}

		var funded, reserved, disbursed, pendingOrUnknown int64
		for _, le := range s.ledger {
			if le.ProgrammeID != p.ID {
				continue
			}
			switch le.EntryType {
			case domain.LedgerFunding:
				funded += le.AmountBaseUnits
			case domain.LedgerReservation:
				reserved += le.AmountBaseUnits
			case domain.LedgerRelease:
				disbursed += le.AmountBaseUnits
			}
		}

		awardCount := 0
		for _, a := range s.awards {
			if a.ProgrammeID == p.ID && a.Status != domain.AwardCancelled {
				awardCount++
			}
		}

		var txHashes []string
		for _, d := range s.disbursements {
			if d.ProgrammeID != p.ID {
				continue
			}
			switch d.Status {
			case domain.DisbursementSuccessful:
				if d.StellarTxHash != "" {
					txHashes = append(txHashes, d.StellarTxHash)
				}
			case domain.DisbursementSubmitted, domain.DisbursementPendingConfirmation,
				domain.DisbursementUnknown, domain.DisbursementReconciliationRequired:
				pendingOrUnknown += d.AmountBaseUnits
			}
		}
		if txHashes == nil {
			txHashes = []string{}
		}

		summary := domain.PublicProgrammeSummary{
			ProgrammeID:           p.ID,
			ProgrammeName:         p.Name,
			Purpose:               p.Purpose,
			AssetCode:             p.AssetCode,
			StellarNetwork:        p.StellarNetwork,
			EscrowContractID:      p.EscrowContractID,
			BudgetBaseUnits:       p.BudgetBaseUnits,
			TotalFundedBaseUnits:  funded,
			TotalReservedUnits:    reserved,
			TotalDisbursedUnits:   disbursed,
			PendingOrUnknownUnits: pendingOrUnknown,
			VerifiedTxHashes:      txHashes,
			AsOf:                  asOf,
		}

		// Privacy suppression rule (FR-39): suppress small-cohort award count & per-award tx hashes
		if awardCount < p.MinSuppressionCohort {
			summary.SuppressedForPrivacy = true
			summary.VerifiedTxHashes = []string{}
		} else {
			c := awardCount
			summary.AwardCount = &c
		}

		summaries = append(summaries, summary)
	}
	return summaries
}

func (s *MemoryStore) programmeCommittedLocked(progID string) int64 {
	var total int64
	for _, a := range s.awards {
		if a.ProgrammeID == progID && a.Status != domain.AwardCancelled {
			total += a.AmountBaseUnits
		}
	}
	return total
}

func (s *MemoryStore) addMembershipLocked(orgID, userID string, role domain.Role) {
	if s.memberships[orgID] == nil {
		s.memberships[orgID] = make(map[string]map[domain.Role]bool)
	}
	if s.memberships[orgID][userID] == nil {
		s.memberships[orgID][userID] = make(map[domain.Role]bool)
	}
	s.memberships[orgID][userID][role] = true
}

func (s *MemoryStore) appendAuditLocked(orgID, actorID string, role domain.Role, action, targetType, targetID, outcome, corrID string) {
	s.auditLogs = append(s.auditLogs, domain.AuditLog{
		ID:            uuid.NewString(),
		OrgID:         orgID,
		ActorID:       actorID,
		ActorRole:     role,
		Action:        action,
		TargetType:    targetType,
		TargetID:      targetID,
		Outcome:       outcome,
		CorrelationID: corrID,
		CreatedAt:     time.Now().UTC(),
	})
}
