package main

import (
	"log"
	"net/http"
	"os"

	apihttp "github.com/Sorobo-Gate/curagrant/services/api/internal/http"
)

func main() {
	port := os.Getenv("API_PORT")
	if port == "" {
		port = "8080"
	}
	network := os.Getenv("STELLAR_NETWORK")
	if network == "" {
		network = "testnet"
	}

	router := apihttp.NewRouter(network)
	log.Printf("CuraGrant API listening on :%s (network=%s)", port, network)
	if err := http.ListenAndServe(":"+port, router); err != nil {
		log.Fatalf("server error: %v", err)
	}
}
