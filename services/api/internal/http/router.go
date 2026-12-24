package apihttp

import (
	"encoding/json"
	"net/http"
	"time"

	"github.com/go-chi/chi/v5"
	"github.com/go-chi/chi/v5/middleware"
)

type HealthResponse struct {
	Service   string `json:"service"`
	Status    string `json:"status"`
	Network   string `json:"network"`
	Timestamp string `json:"timestamp"`
}

func NewRouter(stellarNetwork string) http.Handler {
	r := chi.NewRouter()
	r.Use(middleware.RequestID)
	r.Use(middleware.RealIP)
	r.Use(middleware.Recoverer)

	r.Get("/health", func(w http.ResponseWriter, _ *http.Request) {
		w.Header().Set("Content-Type", "application/json")
		_ = json.NewEncoder(w).Encode(HealthResponse{
			Service:   "curagrant-api",
			Status:    "ok",
			Network:   stellarNetwork,
			Timestamp: time.Now().UTC().Format(time.RFC3339),
		})
	})

	return r
}
