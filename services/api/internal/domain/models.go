package domain

import "time"

type Role string

const (
	RoleOrgOwner         Role = "org_owner"
	RoleProgrammeManager Role = "programme_manager"
	RoleCaseWorker       Role = "case_worker"
	RoleReviewer         Role = "reviewer"
	RoleApprover         Role = "approver"
	RoleFinanceOfficer   Role = "finance_officer"
	RoleAuditor          Role = "auditor"
)

type ProgrammeStatus string

const (
	ProgrammeDraft     ProgrammeStatus = "draft"
	ProgrammePublished ProgrammeStatus = "published"
	ProgrammePaused    ProgrammeStatus = "paused"
	ProgrammeClosed    ProgrammeStatus = "closed"
	ProgrammeArchived  ProgrammeStatus = "archived"
)

type ApplicationStatus string

const (
	ApplicationDraft             ApplicationStatus = "draft"
	ApplicationSubmitted         ApplicationStatus = "submitted"
	ApplicationCompletenessCheck ApplicationStatus = "completeness_check"
	ApplicationAwaitingInfo      ApplicationStatus = "awaiting_information"
	ApplicationUnderReview       ApplicationStatus = "under_review"
	ApplicationRecommended       ApplicationStatus = "recommended"
	ApplicationAwaitingApproval  ApplicationStatus = "awaiting_approval"
	ApplicationApproved          ApplicationStatus = "approved"
	ApplicationRejected          ApplicationStatus = "rejected"
	ApplicationAwarded           ApplicationStatus = "awarded"
	ApplicationClosed            ApplicationStatus = "closed"
)

type AwardStatus string

const (
	AwardReserved           AwardStatus = "reserved"
	AwardPartiallyDisbursed AwardStatus = "partially_disbursed"
	AwardDisbursed          AwardStatus = "disbursed"
	AwardCancelled          AwardStatus = "cancelled"
)

type DisbursementStatus string

const (
	DisbursementSubmitted              DisbursementStatus = "submitted"
	DisbursementPendingConfirmation    DisbursementStatus = "pending_confirmation"
	DisbursementSuccessful             DisbursementStatus = "successful"
	DisbursementFailed                 DisbursementStatus = "failed"
	DisbursementUnknown                DisbursementStatus = "unknown"
	DisbursementReconciliationRequired DisbursementStatus = "reconciliation_required"
	DisbursementRefunded               DisbursementStatus = "refunded"
)

type LedgerEntryType string

const (
	LedgerFunding     LedgerEntryType = "funding"
	LedgerReservation LedgerEntryType = "reservation"
	LedgerRelease     LedgerEntryType = "release"
	LedgerRefund      LedgerEntryType = "refund"
)

type User struct {
	ID           string    `json:"id"`
	Email        string    `json:"email"`
	FirstName    string    `json:"first_name"`
	LastName     string    `json:"last_name"`
	PasswordHash string    `json:"-"`
	CreatedAt    time.Time `json:"created_at"`
}

type Organisation struct {
	ID           string    `json:"id"`
	Name         string    `json:"name"`
	ContactEmail string    `json:"contact_email"`
	Country      string    `json:"country"`
	Status       string    `json:"status"`
	CreatedAt    time.Time `json:"created_at"`
}

type Programme struct {
	ID                        string          `json:"id"`
	OrgID                     string          `json:"org_id"`
	Name                      string          `json:"name"`
	Purpose                   string          `json:"purpose"`
	EligibilityCriteria       string          `json:"eligibility_criteria"`
	BudgetBaseUnits           int64           `json:"budget_base_units"`
	MaxAwardBaseUnits         int64           `json:"max_award_base_units"`
	AssetCode                 string          `json:"asset_code"`
	AssetIssuer               string          `json:"asset_issuer"`
	StellarNetwork            string          `json:"stellar_network"`
	EscrowContractID          string          `json:"escrow_contract_id,omitempty"`
	PublicTransparencyEnabled bool            `json:"public_transparency_enabled"`
	MinSuppressionCohort      int             `json:"min_suppression_cohort"`
	Status                    ProgrammeStatus `json:"status"`
	Version                   int             `json:"version"`
	CreatedBy                 string          `json:"created_by"`
	CreatedAt                 time.Time       `json:"created_at"`
}

type Application struct {
	ID                 string            `json:"id"`
	OrgID              string            `json:"org_id"`
	ProgrammeID        string            `json:"programme_id"`
	ApplicantID        string            `json:"applicant_id"`
	AssistedBy         string            `json:"assisted_by,omitempty"`
	ReferenceCode      string            `json:"reference_code"`
	RequestedBaseUnits int64             `json:"requested_base_units"`
	DestinationWallet  string            `json:"destination_wallet"`
	SummaryNote        string            `json:"summary_note"`
	Status             ApplicationStatus `json:"status"`
	ReviewedBy         string            `json:"reviewed_by,omitempty"`
	ApprovedBy         string            `json:"approved_by,omitempty"`
	DecisionReason     string            `json:"decision_reason,omitempty"`
	CreatedAt          time.Time         `json:"created_at"`
}

type Review struct {
	ID             string    `json:"id"`
	OrgID          string    `json:"org_id"`
	ApplicationID  string    `json:"application_id"`
	ReviewerID     string    `json:"reviewer_id"`
	Recommendation string    `json:"recommendation"`
	Notes          string    `json:"notes"`
	CreatedAt      time.Time `json:"created_at"`
}

type Award struct {
	ID                 string      `json:"id"`
	OrgID              string      `json:"org_id"`
	ProgrammeID        string      `json:"programme_id"`
	ApplicationID      string      `json:"application_id"`
	ApprovedBy         string      `json:"approved_by"`
	AmountBaseUnits    int64       `json:"amount_base_units"`
	DisbursedBaseUnits int64       `json:"disbursed_base_units"`
	TrancheCount       int         `json:"tranche_count"`
	DestinationWallet  string      `json:"destination_wallet"`
	Status             AwardStatus `json:"status"`
	CreatedAt          time.Time   `json:"created_at"`
}

type Disbursement struct {
	ID                string             `json:"id"`
	OrgID             string             `json:"org_id"`
	ProgrammeID       string             `json:"programme_id"`
	AwardID           string             `json:"award_id"`
	IdempotencyKey    string             `json:"idempotency_key"`
	TrancheIndex      int                `json:"tranche_index"`
	AmountBaseUnits   int64              `json:"amount_base_units"`
	AssetCode         string             `json:"asset_code"`
	StellarNetwork    string             `json:"stellar_network"`
	DestinationWallet string             `json:"destination_wallet"`
	ConditionHash     string             `json:"condition_hash"`
	StellarTxHash     string             `json:"stellar_tx_hash,omitempty"`
	Status            DisbursementStatus `json:"status"`
	InitiatedBy       string             `json:"initiated_by"`
	CreatedAt         time.Time          `json:"created_at"`
	UpdatedAt         time.Time          `json:"updated_at"`
}

type LedgerEntry struct {
	ID              string          `json:"id"`
	OrgID           string          `json:"org_id"`
	ProgrammeID     string          `json:"programme_id"`
	ReferenceID     string          `json:"reference_id"`
	EntryType       LedgerEntryType `json:"entry_type"`
	AmountBaseUnits int64           `json:"amount_base_units"`
	AssetCode       string          `json:"asset_code"`
	StellarTxHash   string          `json:"stellar_tx_hash,omitempty"`
	CorrelationID   string          `json:"correlation_id"`
	CreatedAt       time.Time       `json:"created_at"`
}

type AuditLog struct {
	ID            string    `json:"id"`
	OrgID         string    `json:"org_id,omitempty"`
	ActorID       string    `json:"actor_id,omitempty"`
	ActorRole     Role      `json:"actor_role,omitempty"`
	Action        string    `json:"action"`
	TargetType    string    `json:"target_type"`
	TargetID      string    `json:"target_id"`
	Outcome       string    `json:"outcome"`
	CorrelationID string    `json:"correlation_id"`
	CreatedAt     time.Time `json:"created_at"`
}

// PublicProgrammeSummary is the strict allowlisted DTO for FR-39 public transparency.
// It never exposes applicant names, wallets, case IDs, diagnoses, or individual award amounts.
type PublicProgrammeSummary struct {
	ProgrammeID           string   `json:"programme_id"`
	ProgrammeName         string   `json:"programme_name"`
	Purpose               string   `json:"purpose"`
	AssetCode             string   `json:"asset_code"`
	StellarNetwork        string   `json:"stellar_network"`
	EscrowContractID      string   `json:"escrow_contract_id,omitempty"`
	BudgetBaseUnits       int64    `json:"budget_base_units"`
	TotalFundedBaseUnits  int64    `json:"total_funded_base_units"`
	TotalReservedUnits    int64    `json:"total_reserved_base_units"`
	TotalDisbursedUnits   int64    `json:"total_disbursed_base_units"`
	PendingOrUnknownUnits int64    `json:"pending_or_unknown_base_units"`
	AwardCount            *int     `json:"award_count,omitempty"`
	SuppressedForPrivacy  bool     `json:"suppressed_for_privacy"`
	VerifiedTxHashes      []string `json:"verified_tx_hashes"`
	AsOf                  string   `json:"as_of"`
}
