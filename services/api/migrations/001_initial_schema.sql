-- CuraGrant (GRANTSY) Initial PostgreSQL Schema (v1)
-- All financial amounts are stored in exact BIGINT integer base units (never floats).
-- Sensitive applicant PII & medical evidence remain strictly off-chain in protected tables/object storage.

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

CREATE TABLE IF NOT EXISTS users (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    email TEXT NOT NULL UNIQUE,
    first_name TEXT NOT NULL,
    last_name TEXT NOT NULL,
    password_hash TEXT NOT NULL,
    email_verified_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS sessions (
    token_hash TEXT PRIMARY KEY,
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    expires_at TIMESTAMPTZ NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS organisations (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name TEXT NOT NULL,
    contact_email TEXT NOT NULL,
    country TEXT NOT NULL DEFAULT 'NG',
    status TEXT NOT NULL DEFAULT 'active',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS organisation_memberships (
    org_id UUID NOT NULL REFERENCES organisations(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    role TEXT NOT NULL CHECK (role IN (
        'org_owner', 'programme_manager', 'case_worker',
        'reviewer', 'approver', 'finance_officer', 'auditor'
    )),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    PRIMARY KEY (org_id, user_id, role)
);

CREATE TABLE IF NOT EXISTS programmes (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    org_id UUID NOT NULL REFERENCES organisations(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    purpose TEXT NOT NULL,
    eligibility_criteria TEXT NOT NULL,
    budget_base_units BIGINT NOT NULL CHECK (budget_base_units > 0),
    max_award_base_units BIGINT NOT NULL CHECK (max_award_base_units > 0),
    asset_code TEXT NOT NULL,
    asset_issuer TEXT NOT NULL,
    stellar_network TEXT NOT NULL DEFAULT 'testnet',
    escrow_contract_id TEXT,
    public_transparency_enabled BOOLEAN NOT NULL DEFAULT FALSE,
    min_suppression_cohort INT NOT NULL DEFAULT 3,
    status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'published', 'paused', 'closed', 'archived')),
    version INT NOT NULL DEFAULT 1,
    created_by UUID NOT NULL REFERENCES users(id),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS applications (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    org_id UUID NOT NULL REFERENCES organisations(id) ON DELETE CASCADE,
    programme_id UUID NOT NULL REFERENCES programmes(id) ON DELETE CASCADE,
    applicant_id UUID NOT NULL REFERENCES users(id),
    assisted_by UUID REFERENCES users(id),
    reference_code TEXT NOT NULL UNIQUE,
    requested_base_units BIGINT NOT NULL CHECK (requested_base_units > 0),
    destination_wallet TEXT NOT NULL,
    summary_note TEXT NOT NULL DEFAULT '',
    status TEXT NOT NULL DEFAULT 'submitted' CHECK (status IN (
        'draft', 'submitted', 'completeness_check', 'awaiting_information',
        'under_review', 'recommended', 'awaiting_approval', 'approved',
        'rejected', 'awarded', 'closed'
    )),
    version INT NOT NULL DEFAULT 1,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS application_reviews (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    org_id UUID NOT NULL REFERENCES organisations(id) ON DELETE CASCADE,
    application_id UUID NOT NULL REFERENCES applications(id) ON DELETE CASCADE,
    reviewer_id UUID NOT NULL REFERENCES users(id),
    recommendation TEXT NOT NULL CHECK (recommendation IN ('recommend', 'do_not_recommend', 'needs_info')),
    notes TEXT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS awards (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    org_id UUID NOT NULL REFERENCES organisations(id) ON DELETE CASCADE,
    programme_id UUID NOT NULL REFERENCES programmes(id) ON DELETE CASCADE,
    application_id UUID NOT NULL UNIQUE REFERENCES applications(id),
    approved_by UUID NOT NULL REFERENCES users(id),
    amount_base_units BIGINT NOT NULL CHECK (amount_base_units > 0),
    tranche_count INT NOT NULL DEFAULT 1 CHECK (tranche_count > 0),
    destination_wallet TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'reserved' CHECK (status IN (
        'draft', 'awaiting_approval', 'approved', 'reserved',
        'funded', 'partially_disbursed', 'disbursed', 'cancelled', 'refunded'
    )),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS disbursements (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    org_id UUID NOT NULL REFERENCES organisations(id) ON DELETE CASCADE,
    programme_id UUID NOT NULL REFERENCES programmes(id) ON DELETE CASCADE,
    award_id UUID NOT NULL REFERENCES awards(id),
    idempotency_key TEXT NOT NULL UNIQUE,
    tranche_index INT NOT NULL CHECK (tranche_index >= 1),
    amount_base_units BIGINT NOT NULL CHECK (amount_base_units > 0),
    asset_code TEXT NOT NULL,
    stellar_network TEXT NOT NULL DEFAULT 'testnet',
    destination_wallet TEXT NOT NULL,
    condition_hash TEXT NOT NULL,
    stellar_tx_hash TEXT,
    status TEXT NOT NULL DEFAULT 'submitted' CHECK (status IN (
        'draft', 'awaiting_approval', 'submitted', 'pending_confirmation',
        'successful', 'failed', 'unknown', 'reconciliation_required', 'refunded'
    )),
    initiated_by UUID NOT NULL REFERENCES users(id),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Append-only financial ledger: never update or delete rows; corrections use compensating entries.
CREATE TABLE IF NOT EXISTS ledger_entries (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    org_id UUID NOT NULL REFERENCES organisations(id) ON DELETE CASCADE,
    programme_id UUID NOT NULL REFERENCES programmes(id) ON DELETE CASCADE,
    reference_id UUID NOT NULL,
    entry_type TEXT NOT NULL CHECK (entry_type IN ('funding', 'reservation', 'release', 'refund', 'release_reversal')),
    amount_base_units BIGINT NOT NULL CHECK (amount_base_units > 0),
    asset_code TEXT NOT NULL,
    stellar_tx_hash TEXT,
    correlation_id TEXT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Append-only audit trail (never store secrets, medical diagnoses, or full identity numbers).
CREATE TABLE IF NOT EXISTS audit_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    org_id UUID,
    actor_id UUID,
    actor_role TEXT NOT NULL DEFAULT '',
    action TEXT NOT NULL,
    target_type TEXT NOT NULL,
    target_id TEXT NOT NULL,
    outcome TEXT NOT NULL,
    correlation_id TEXT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_programmes_org ON programmes(org_id);
CREATE INDEX IF NOT EXISTS idx_applications_org_prog ON applications(org_id, programme_id);
CREATE INDEX IF NOT EXISTS idx_ledger_prog ON ledger_entries(programme_id, created_at);
CREATE INDEX IF NOT EXISTS idx_audit_org ON audit_logs(org_id, created_at DESC);
