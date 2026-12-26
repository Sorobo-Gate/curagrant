package apihttp

import (
	"encoding/json"
	"errors"
	"net/http"

	"github.com/Sorobo-Gate/curagrant/services/api/internal/auth"
	"github.com/Sorobo-Gate/curagrant/services/api/internal/domain"
	"github.com/Sorobo-Gate/curagrant/services/api/internal/store"
	"github.com/go-chi/chi/v5"
)

func (s *Server) handleRegister(w http.ResponseWriter, r *http.Request) {
	var req struct {
		Email     string `json:"email"`
		FirstName string `json:"first_name"`
		LastName  string `json:"last_name"`
		Password  string `json:"password"`
	}
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		writeError(w, http.StatusBadRequest, "invalid request payload")
		return
	}
	if req.Email == "" || req.FirstName == "" || req.LastName == "" {
		writeError(w, http.StatusBadRequest, "email, first_name, and last_name are required")
		return
	}
	hash, err := auth.HashPassword(req.Password)
	if err != nil {
		writeError(w, http.StatusBadRequest, err.Error())
		return
	}
	user, err := s.Store.CreateUser(req.Email, req.FirstName, req.LastName, hash)
	if err != nil {
		if errors.Is(err, store.ErrAlreadyExists) {
			// Safe response without leaking detailed internal state (FR-01)
			writeError(w, http.StatusConflict, "registration could not be completed")
			return
		}
		writeError(w, http.StatusInternalServerError, "failed to register account")
		return
	}
	rawToken, tokenHash, err := auth.GenerateSessionToken()
	if err != nil {
		writeError(w, http.StatusInternalServerError, "failed to create session")
		return
	}
	s.Store.CreateSession(tokenHash, user.ID, auth.SessionTTL)
	auth.SetSessionCookie(w, rawToken, s.SecureCookies)
	writeJSON(w, http.StatusCreated, map[string]any{
		"user":  user,
		"token": rawToken,
	})
}

func (s *Server) handleLogin(w http.ResponseWriter, r *http.Request) {
	var req struct {
		Email    string `json:"email"`
		Password string `json:"password"`
	}
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		writeError(w, http.StatusBadRequest, "invalid request payload")
		return
	}
	user, err := s.Store.FindUserByEmail(req.Email)
	if err != nil || !auth.VerifyPassword(user.PasswordHash, req.Password) {
		// Uniform error prevents account enumeration (FR-02)
		writeError(w, http.StatusUnauthorized, "invalid email or password")
		return
	}
	rawToken, tokenHash, err := auth.GenerateSessionToken()
	if err != nil {
		writeError(w, http.StatusInternalServerError, "failed to create session")
		return
	}
	s.Store.CreateSession(tokenHash, user.ID, auth.SessionTTL)
	auth.SetSessionCookie(w, rawToken, s.SecureCookies)
	writeJSON(w, http.StatusOK, map[string]any{
		"user":  user,
		"token": rawToken,
	})
}

func (s *Server) handleLogout(w http.ResponseWriter, r *http.Request) {
	if raw := auth.ExtractToken(r); raw != "" {
		s.Store.DeleteSession(auth.HashToken(raw))
	}
	auth.ClearSessionCookie(w, s.SecureCookies)
	w.WriteHeader(http.StatusNoContent)
}

func (s *Server) handleMe(w http.ResponseWriter, r *http.Request) {
	writeJSON(w, http.StatusOK, currentUser(r))
}

func (s *Server) handleCreateOrg(w http.ResponseWriter, r *http.Request) {
	var req struct {
		Name         string `json:"name"`
		ContactEmail string `json:"contact_email"`
		Country      string `json:"country"`
	}
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil || req.Name == "" || req.ContactEmail == "" {
		writeError(w, http.StatusBadRequest, "name and contact_email are required")
		return
	}
	org, err := s.Store.CreateOrganisation(currentUser(r).ID, req.Name, req.ContactEmail, req.Country, corrID(r))
	if err != nil {
		writeError(w, http.StatusInternalServerError, "failed to create organisation")
		return
	}
	writeJSON(w, http.StatusCreated, org)
}

func (s *Server) handleAddOrgMember(w http.ResponseWriter, r *http.Request) {
	var req struct {
		UserID string      `json:"user_id"`
		Role   domain.Role `json:"role"`
	}
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil || req.UserID == "" || req.Role == "" {
		writeError(w, http.StatusBadRequest, "user_id and role are required")
		return
	}
	err := s.Store.AddOrgMember(chi.URLParam(r, "orgId"), currentUser(r).ID, req.UserID, req.Role, corrID(r))
	if err != nil {
		mapStoreError(w, err)
		return
	}
	w.WriteHeader(http.StatusNoContent)
}

func (s *Server) handleCreateProgramme(w http.ResponseWriter, r *http.Request) {
	var req struct {
		Name                      string `json:"name"`
		Purpose                   string `json:"purpose"`
		EligibilityCriteria       string `json:"eligibility_criteria"`
		BudgetBaseUnits           int64  `json:"budget_base_units"`
		MaxAwardBaseUnits         int64  `json:"max_award_base_units"`
		AssetCode                 string `json:"asset_code"`
		AssetIssuer               string `json:"asset_issuer"`
		EscrowContractID          string `json:"escrow_contract_id"`
		PublicTransparencyEnabled bool   `json:"public_transparency_enabled"`
		MinSuppressionCohort      int    `json:"min_suppression_cohort"`
	}
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		writeError(w, http.StatusBadRequest, "invalid request payload")
		return
	}
	if req.Name == "" || req.Purpose == "" || req.AssetCode == "" || req.AssetIssuer == "" {
		writeError(w, http.StatusBadRequest, "name, purpose, asset_code, and asset_issuer are required")
		return
	}
	prog, err := s.Store.CreateProgramme(domain.Programme{
		OrgID:                     chi.URLParam(r, "orgId"),
		Name:                      req.Name,
		Purpose:                   req.Purpose,
		EligibilityCriteria:       req.EligibilityCriteria,
		BudgetBaseUnits:           req.BudgetBaseUnits,
		MaxAwardBaseUnits:         req.MaxAwardBaseUnits,
		AssetCode:                 req.AssetCode,
		AssetIssuer:               req.AssetIssuer,
		StellarNetwork:            s.StellarNetwork,
		EscrowContractID:          req.EscrowContractID,
		PublicTransparencyEnabled: req.PublicTransparencyEnabled,
		MinSuppressionCohort:      req.MinSuppressionCohort,
		CreatedBy:                 currentUser(r).ID,
	}, corrID(r))
	if err != nil {
		mapStoreError(w, err)
		return
	}
	writeJSON(w, http.StatusCreated, prog)
}

func (s *Server) handleListOrgProgrammes(w http.ResponseWriter, r *http.Request) {
	progs := s.Store.ListOrgProgrammes(chi.URLParam(r, "orgId"))
	if progs == nil {
		progs = []*domain.Programme{}
	}
	writeJSON(w, http.StatusOK, progs)
}

func (s *Server) handleUpdateProgrammeStatus(w http.ResponseWriter, r *http.Request) {
	var req struct {
		Status domain.ProgrammeStatus `json:"status"`
	}
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil || req.Status == "" {
		writeError(w, http.StatusBadRequest, "status is required")
		return
	}
	prog, err := s.Store.UpdateProgrammeStatus(chi.URLParam(r, "orgId"), chi.URLParam(r, "progId"), currentUser(r).ID, req.Status, corrID(r))
	if err != nil {
		mapStoreError(w, err)
		return
	}
	writeJSON(w, http.StatusOK, prog)
}

func (s *Server) handleRecordFunding(w http.ResponseWriter, r *http.Request) {
	var req struct {
		AmountBaseUnits int64  `json:"amount_base_units"`
		StellarTxHash   string `json:"stellar_tx_hash"`
	}
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		writeError(w, http.StatusBadRequest, "invalid request payload")
		return
	}
	entry, err := s.Store.RecordProgrammeFunding(chi.URLParam(r, "orgId"), chi.URLParam(r, "progId"), currentUser(r).ID, req.AmountBaseUnits, req.StellarTxHash, corrID(r))
	if err != nil {
		mapStoreError(w, err)
		return
	}
	writeJSON(w, http.StatusCreated, entry)
}

func (s *Server) handleSubmitApplication(w http.ResponseWriter, r *http.Request) {
	var req struct {
		RequestedBaseUnits int64  `json:"requested_base_units"`
		DestinationWallet  string `json:"destination_wallet"`
		SummaryNote        string `json:"summary_note"`
		AssistedBy         string `json:"assisted_by"`
	}
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		writeError(w, http.StatusBadRequest, "invalid request payload")
		return
	}
	app, err := s.Store.SubmitApplication(chi.URLParam(r, "progId"), currentUser(r).ID, req.AssistedBy, req.DestinationWallet, req.SummaryNote, req.RequestedBaseUnits, corrID(r))
	if err != nil {
		mapStoreError(w, err)
		return
	}
	writeJSON(w, http.StatusCreated, app)
}

func (s *Server) handleListOrgApplications(w http.ResponseWriter, r *http.Request) {
	apps := s.Store.ListOrgApplications(chi.URLParam(r, "orgId"))
	if apps == nil {
		apps = []*domain.Application{}
	}
	writeJSON(w, http.StatusOK, apps)
}

func (s *Server) handleReviewApplication(w http.ResponseWriter, r *http.Request) {
	var req struct {
		Recommendation string `json:"recommendation"`
		Notes          string `json:"notes"`
	}
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil || req.Recommendation == "" {
		writeError(w, http.StatusBadRequest, "recommendation is required")
		return
	}
	rev, err := s.Store.ReviewApplication(chi.URLParam(r, "orgId"), chi.URLParam(r, "appId"), currentUser(r).ID, req.Recommendation, req.Notes, corrID(r))
	if err != nil {
		mapStoreError(w, err)
		return
	}
	writeJSON(w, http.StatusCreated, rev)
}

func (s *Server) handleApproveApplication(w http.ResponseWriter, r *http.Request) {
	var req struct {
		Approve bool   `json:"approve"`
		Reason  string `json:"reason"`
	}
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil || req.Reason == "" {
		writeError(w, http.StatusBadRequest, "approve and reason are required")
		return
	}
	app, err := s.Store.ApproveApplication(chi.URLParam(r, "orgId"), chi.URLParam(r, "appId"), currentUser(r).ID, req.Approve, req.Reason, corrID(r))
	if err != nil {
		mapStoreError(w, err)
		return
	}
	writeJSON(w, http.StatusOK, app)
}

func (s *Server) handleCreateAward(w http.ResponseWriter, r *http.Request) {
	var req struct {
		ApplicationID   string `json:"application_id"`
		AmountBaseUnits int64  `json:"amount_base_units"`
		TrancheCount    int    `json:"tranche_count"`
	}
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil || req.ApplicationID == "" {
		writeError(w, http.StatusBadRequest, "application_id and amount_base_units are required")
		return
	}
	award, err := s.Store.CreateAward(chi.URLParam(r, "orgId"), req.ApplicationID, currentUser(r).ID, req.AmountBaseUnits, req.TrancheCount, corrID(r))
	if err != nil {
		mapStoreError(w, err)
		return
	}
	writeJSON(w, http.StatusCreated, award)
}

func (s *Server) handleCreateDisbursement(w http.ResponseWriter, r *http.Request) {
	var req struct {
		AwardID         string `json:"award_id"`
		IdempotencyKey  string `json:"idempotency_key"`
		TrancheIndex    int    `json:"tranche_index"`
		AmountBaseUnits int64  `json:"amount_base_units"`
		ConditionHash   string `json:"condition_hash"`
		StellarTxHash   string `json:"stellar_tx_hash"`
	}
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		writeError(w, http.StatusBadRequest, "invalid request payload")
		return
	}
	disb, err := s.Store.CreateDisbursement(
		chi.URLParam(r, "orgId"),
		req.AwardID,
		currentUser(r).ID,
		req.IdempotencyKey,
		req.ConditionHash,
		req.StellarTxHash,
		req.TrancheIndex,
		req.AmountBaseUnits,
		corrID(r),
	)
	if err != nil {
		mapStoreError(w, err)
		return
	}
	writeJSON(w, http.StatusCreated, disb)
}

func (s *Server) handleReconcileDisbursement(w http.ResponseWriter, r *http.Request) {
	orgID := chi.URLParam(r, "orgId")
	disbID := chi.URLParam(r, "disbId")

	disb, err := s.Store.GetDisbursement(orgID, disbID)
	if err != nil {
		mapStoreError(w, err)
		return
	}

	var req struct {
		StellarTxHash string `json:"stellar_tx_hash"`
	}
	_ = json.NewDecoder(r.Body).Decode(&req)
	txHash := disb.StellarTxHash
	if req.StellarTxHash != "" {
		txHash = req.StellarTxHash
	}

	verifiedStatus, _ := s.Verifier.VerifyTransaction(r.Context(), txHash)
	updated, err := s.Store.ReconcileDisbursement(orgID, disbID, currentUser(r).ID, verifiedStatus, txHash, corrID(r))
	if err != nil {
		mapStoreError(w, err)
		return
	}
	writeJSON(w, http.StatusOK, updated)
}

func (s *Server) handleListAuditLogs(w http.ResponseWriter, r *http.Request) {
	logs := s.Store.ListAuditLogs(chi.URLParam(r, "orgId"))
	if logs == nil {
		logs = []domain.AuditLog{}
	}
	writeJSON(w, http.StatusOK, logs)
}

func (s *Server) handlePublicTransparency(w http.ResponseWriter, _ *http.Request) {
	summaries := s.Store.PublicTransparencySummaries()
	if summaries == nil {
		summaries = []domain.PublicProgrammeSummary{}
	}
	writeJSON(w, http.StatusOK, map[string]any{
		"network":    s.StellarNetwork,
		"programmes": summaries,
	})
}

func mapStoreError(w http.ResponseWriter, err error) {
	switch {
	case errors.Is(err, store.ErrNotFound):
		writeError(w, http.StatusNotFound, err.Error())
	case errors.Is(err, store.ErrAlreadyExists), errors.Is(err, store.ErrDuplicateIdempotencyKey):
		writeError(w, http.StatusConflict, err.Error())
	case errors.Is(err, store.ErrForbidden), errors.Is(err, store.ErrSeparationOfDuties):
		writeError(w, http.StatusForbidden, err.Error())
	case errors.Is(err, store.ErrUnauthorized):
		writeError(w, http.StatusUnauthorized, err.Error())
	case errors.Is(err, store.ErrBudgetExceeded), errors.Is(err, store.ErrMaxAwardExceeded),
		errors.Is(err, store.ErrExceedsAwardRemaining), errors.Is(err, store.ErrInvalidState),
		errors.Is(err, store.ErrInvalidStellarAddress):
		writeError(w, http.StatusUnprocessableEntity, err.Error())
	default:
		writeError(w, http.StatusInternalServerError, "internal server error")
	}
}
