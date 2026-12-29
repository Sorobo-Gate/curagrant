.PHONY: help setup up down contracts-test contracts-build api-test api-run web-dev web-build test lint

help:
	@echo "CuraGrant (CuraGrant) — Common Commands"
	@echo "  make setup           Install JS/TS, Go, and Rust dependencies"
	@echo "  make up              Start local PostgreSQL & MinIO via Docker Compose"
	@echo "  make down            Stop local Docker Compose services"
	@echo "  make contracts-test  Run Soroban smart contract unit & invariant tests"
	@echo "  make contracts-build Build Soroban grant-escrow WASM artifact"
	@echo "  make api-test        Run Go backend API tests"
	@echo "  make api-run         Run Go backend API locally"
	@echo "  make web-dev         Run Next.js frontend dev server"
	@echo "  make test            Run all contract, backend, SDK, and frontend tests"

setup:
	npm install
	cd services/api && go mod tidy

up:
	docker compose up -d

down:
	docker compose down

contracts-test:
	cargo test --manifest-path contracts/Cargo.toml

contracts-build:
	stellar contract build --manifest-path contracts/grant-escrow/Cargo.toml

api-test:
	cd services/api && go test -v ./...

api-run:
	cd services/api && go run ./cmd/server

web-dev:
	npm --workspace=@curagrant/web run dev

web-build:
	npm run build

test: contracts-test api-test
	npm test

lint:
	cargo clippy --manifest-path contracts/Cargo.toml --all-targets -- -D warnings
	cd services/api && go vet ./...
	npm run lint
