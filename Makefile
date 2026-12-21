.DEFAULT_GOAL := help
.PHONY: help api-types dev build start check lint-es lint-es-check lint-ts format format-check test test-e2e test-browser coverage analyze

help: ## Show available commands
	@awk 'BEGIN {FS = ":.*## "} /^[a-zA-Z0-9_-]+:.*## / {printf "%-20s %s\n", $$1, $$2}' $(MAKEFILE_LIST)

api-types: ## Regenerate API types (API_SPEC=file.json, or API_BASE_URL)
	pnpm api:types

dev: ## Start the development server
	pnpm dev

build: ## Build the application
	pnpm build

start: ## Start the application
	pnpm start

check: ## Run the project checks
	pnpm check

lint-es: ## Lint and fix
	pnpm lint:es

lint-es-check: ## Check lint
	pnpm lint:es:check

lint-ts: ## Check types
	pnpm lint:ts

format: ## Format files
	pnpm format

format-check: ## Check formatting
	pnpm format:check

test: ## Run tests
	pnpm test

test-e2e: ## Run end-to-end tests
	pnpm test:e2e

test-browser: ## Run browser tests
	pnpm test:browser

coverage: ## Run tests with coverage
	pnpm coverage

analyze: ## Analyze the build
	pnpm analyze
