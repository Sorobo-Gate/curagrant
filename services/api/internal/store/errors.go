package store

import "errors"

var (
	ErrNotFound                = errors.New("resource not found")
	ErrAlreadyExists           = errors.New("resource already exists")
	ErrUnauthorized            = errors.New("unauthorized")
	ErrForbidden               = errors.New("forbidden")
	ErrInvalidState            = errors.New("invalid state transition")
	ErrSeparationOfDuties      = errors.New("separation of duties violation: actor cannot approve their own reviewed or created case")
	ErrBudgetExceeded          = errors.New("award exceeds available programme budget")
	ErrMaxAwardExceeded        = errors.New("award exceeds programme max award limit")
	ErrDuplicateIdempotencyKey = errors.New("duplicate disbursement idempotency key")
	ErrExceedsAwardRemaining   = errors.New("disbursement exceeds remaining award amount")
	ErrInvalidStellarAddress   = errors.New("invalid Stellar Ed25519 public key")
)
