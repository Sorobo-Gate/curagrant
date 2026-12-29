package main

import (
	"context"
	"log"
	"net/http"
	"os"
	"time"

	apihttp "github.com/Sorobo-Gate/curagrant/services/api/internal/http"
	"github.com/Sorobo-Gate/curagrant/services/api/internal/stellar"
	"github.com/Sorobo-Gate/curagrant/services/api/internal/store"
)

func main() {
	port := envOrDefault("API_PORT", "8080")
	network := envOrDefault("STELLAR_NETWORK", "testnet")
	horizonURL := envOrDefault("STELLAR_HORIZON_URL", "https://horizon-testnet.stellar.org")
	allowedOrigin := envOrDefault("CORS_ALLOWED_ORIGINS", "http://localhost:3000")
	secureCookies := os.Getenv("API_ENV") == "production"

	if dbURL := os.Getenv("DATABASE_URL"); dbURL != "" {
		ctx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
		pool, err := store.ConnectPostgres(ctx, dbURL)
		cancel()
		if err != nil {
			log.Printf("postgres unavailable (%v); starting with in-memory store for local MVP", err)
		} else {
			defer pool.Close()
			log.Printf("connected to PostgreSQL successfully")
		}
	}

	srv := apihttp.NewServer(
		store.NewMemoryStore(),
		stellar.NewHorizonVerifier(horizonURL),
		network,
		secureCookies,
		allowedOrigin,
	)

	log.Printf("CuraGrant API listening on :%s (network=%s, horizon=%s)", port, network, horizonURL)
	if err := http.ListenAndServe(":"+port, srv.Routes()); err != nil {
		log.Fatalf("server error: %v", err)
	}
}

func envOrDefault(key, fallback string) string {
	if v := os.Getenv(key); v != "" {
		return v
	}
	return fallback
}
