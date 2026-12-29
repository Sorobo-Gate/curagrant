package apihttp

import (
	"context"
	"encoding/json"
	"net/http"
	"strings"
	"time"

	"github.com/Sorobo-Gate/curagrant/services/api/internal/auth"
	"github.com/Sorobo-Gate/curagrant/services/api/internal/domain"
	"github.com/Sorobo-Gate/curagrant/services/api/internal/stellar"
	"github.com/Sorobo-Gate/curagrant/services/api/internal/store"
	"github.com/go-chi/chi/v5"
	"github.com/go-chi/chi/v5/middleware"
)

type ctxKey string

const userCtxKey ctxKey = "auth_user"

type HealthResponse struct {
	Service   string `json:"service"`
	Status    string `json:"status"`
	Network   string `json:"network"`
	Timestamp string `json:"timestamp"`
}

type Server struct {
	Store          *store.MemoryStore
	Verifier       stellar.TxVerifier
	StellarNetwork string
	SecureCookies  bool
	AllowedOrigin  string
}

func NewRouter(stellarNetwork string) http.Handler {
	return NewServer(store.NewMemoryStore(), stellar.NewHorizonVerifier(""), stellarNetwork, false, "http://localhost:3000").Routes()
}

func NewServer(st *store.MemoryStore, verifier stellar.TxVerifier, stellarNetwork string, secureCookies bool, allowedOrigin string) *Server {
	if stellarNetwork == "" {
		stellarNetwork = "testnet"
	}
	if verifier == nil {
		verifier = stellar.NewHorizonVerifier("")
	}
	return &Server{
		Store:          st,
		Verifier:       verifier,
		StellarNetwork: stellarNetwork,
		SecureCookies:  secureCookies,
		AllowedOrigin:  allowedOrigin,
	}
}

func (s *Server) Routes() http.Handler {
	r := chi.NewRouter()
	r.Use(middleware.RequestID)
	r.Use(middleware.RealIP)
	r.Use(middleware.Recoverer)
	r.Use(s.corsMiddleware)

	r.Get("/health", func(w http.ResponseWriter, _ *http.Request) {
		writeJSON(w, http.StatusOK, HealthResponse{
			Service:   "curagrant-api",
			Status:    "ok",
			Network:   s.StellarNetwork,
			Timestamp: time.Now().UTC().Format(time.RFC3339),
		})
	})

	r.Route("/api/v1", func(r chi.Router) {
		// Public, privacy-safe transparency endpoint (FR-39 / FR-40)
		r.Get("/public/transparency", s.handlePublicTransparency)

		// Authentication (FR-01 / FR-02)
		r.Post("/auth/register", s.handleRegister)
		r.Post("/auth/login", s.handleLogin)
		r.Post("/auth/logout", s.handleLogout)

		// Authenticated routes
		r.Group(func(r chi.Router) {
			r.Use(s.requireAuth)

			r.Get("/auth/me", s.handleMe)
			r.Post("/orgs", s.handleCreateOrg)
			r.Post("/programmes/{progId}/applications", s.handleSubmitApplication)

			// Tenant-isolated organisation routes (FR-03 / FR-04 / FR-31)
			r.Route("/orgs/{orgId}", func(r chi.Router) {
				r.Post("/members", s.withOrgRoles(s.handleAddOrgMember, domain.RoleOrgOwner))

				r.Post("/programmes", s.withOrgRoles(s.handleCreateProgramme, domain.RoleOrgOwner, domain.RoleProgrammeManager))
				r.Get("/programmes", s.withOrgRoles(s.handleListOrgProgrammes,
					domain.RoleOrgOwner, domain.RoleProgrammeManager, domain.RoleCaseWorker,
					domain.RoleReviewer, domain.RoleApprover, domain.RoleFinanceOfficer, domain.RoleAuditor))
				r.Patch("/programmes/{progId}/status", s.withOrgRoles(s.handleUpdateProgrammeStatus, domain.RoleOrgOwner, domain.RoleProgrammeManager))
				r.Post("/programmes/{progId}/funding", s.withOrgRoles(s.handleRecordFunding, domain.RoleOrgOwner, domain.RoleFinanceOfficer))

				r.Get("/applications", s.withOrgRoles(s.handleListOrgApplications,
					domain.RoleOrgOwner, domain.RoleProgrammeManager, domain.RoleCaseWorker,
					domain.RoleReviewer, domain.RoleApprover, domain.RoleAuditor))
				r.Post("/applications/{appId}/reviews", s.withOrgRoles(s.handleReviewApplication, domain.RoleReviewer))
				r.Post("/applications/{appId}/decision", s.withOrgRoles(s.handleApproveApplication, domain.RoleApprover))

				r.Post("/awards", s.withOrgRoles(s.handleCreateAward, domain.RoleOrgOwner, domain.RoleProgrammeManager))
				r.Post("/disbursements", s.withOrgRoles(s.handleCreateDisbursement, domain.RoleFinanceOfficer))
				r.Post("/disbursements/{disbId}/reconcile", s.withOrgRoles(s.handleReconcileDisbursement, domain.RoleFinanceOfficer, domain.RoleAuditor))

				r.Get("/audit-logs", s.withOrgRoles(s.handleListAuditLogs, domain.RoleOrgOwner, domain.RoleAuditor))
			})
		})
	})

	return r
}

func (s *Server) corsMiddleware(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		origin := s.AllowedOrigin
		if origin == "" {
			origin = "http://localhost:3000"
		}
		w.Header().Set("Access-Control-Allow-Origin", origin)
		w.Header().Set("Access-Control-Allow-Credentials", "true")
		w.Header().Set("Access-Control-Allow-Headers", "Content-Type, Authorization")
		w.Header().Set("Access-Control-Allow-Methods", "GET, POST, PATCH, DELETE, OPTIONS")
		if r.Method == http.MethodOptions {
			w.WriteHeader(http.StatusNoContent)
			return
		}
		next.ServeHTTP(w, r)
	})
}

func (s *Server) requireAuth(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		rawToken := auth.ExtractToken(r)
		if rawToken == "" {
			writeError(w, http.StatusUnauthorized, "authentication required")
			return
		}
		user, err := s.Store.GetSessionUser(auth.HashToken(rawToken))
		if err != nil {
			writeError(w, http.StatusUnauthorized, "invalid or expired session")
			return
		}
		ctx := context.WithValue(r.Context(), userCtxKey, user)
		next.ServeHTTP(w, r.WithContext(ctx))
	})
}

func (s *Server) withOrgRoles(handler http.HandlerFunc, roles ...domain.Role) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		user := currentUser(r)
		orgID := chi.URLParam(r, "orgId")
		if user == nil || orgID == "" || !s.Store.HasOrgRole(orgID, user.ID, roles...) {
			writeError(w, http.StatusForbidden, "insufficient permissions for organisation resource")
			return
		}
		handler(w, r)
	}
}

func currentUser(r *http.Request) *domain.User {
	u, _ := r.Context().Value(userCtxKey).(*domain.User)
	return u
}

func corrID(r *http.Request) string {
	if id := middleware.GetReqID(r.Context()); id != "" {
		return id
	}
	return "req-local"
}

func writeJSON(w http.ResponseWriter, status int, payload any) {
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(status)
	_ = json.NewEncoder(w).Encode(payload)
}

func writeError(w http.ResponseWriter, status int, msg string) {
	writeJSON(w, status, map[string]string{"error": strings.TrimSpace(msg)})
}
