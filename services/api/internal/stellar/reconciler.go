package stellar

import (
	"context"
	"encoding/json"
	"fmt"
	"net/http"
	"strings"
	"time"

	"github.com/Sorobo-Gate/curagrant/services/api/internal/domain"
)

// TxVerifier checks authoritative Stellar network transaction outcomes (PRD FR-24).
type TxVerifier interface {
	VerifyTransaction(ctx context.Context, txHash string) (domain.DisbursementStatus, error)
}

// HorizonVerifier queries Stellar Horizon (/transactions/{hash}) with bounded timeouts.
// Timeouts or transient 5xx errors return DisbursementUnknown — never premature failure or blind retry.
type HorizonVerifier struct {
	HorizonURL string
	HTTPClient *http.Client
}

func NewHorizonVerifier(horizonURL string) *HorizonVerifier {
	if horizonURL == "" {
		horizonURL = "https://horizon-testnet.stellar.org"
	}
	return &HorizonVerifier{
		HorizonURL: strings.TrimRight(horizonURL, "/"),
		HTTPClient: &http.Client{Timeout: 5 * time.Second},
	}
}

type horizonTxResponse struct {
	Successful bool `json:"successful"`
}

func (v *HorizonVerifier) VerifyTransaction(ctx context.Context, txHash string) (domain.DisbursementStatus, error) {
	if strings.TrimSpace(txHash) == "" {
		return domain.DisbursementReconciliationRequired, nil
	}
	req, err := http.NewRequestWithContext(ctx, http.MethodGet, fmt.Sprintf("%s/transactions/%s", v.HorizonURL, txHash), nil)
	if err != nil {
		return domain.DisbursementUnknown, err
	}

	resp, err := v.HTTPClient.Do(req)
	if err != nil {
		// Network timeout or transport error -> Unknown pending reconciliation (PRD Appendix C)
		return domain.DisbursementUnknown, nil
	}
	defer resp.Body.Close()

	switch resp.StatusCode {
	case http.StatusOK:
		var tx horizonTxResponse
		if err := json.NewDecoder(resp.Body).Decode(&tx); err != nil {
			return domain.DisbursementUnknown, nil
		}
		if tx.Successful {
			return domain.DisbursementSuccessful, nil
		}
		return domain.DisbursementFailed, nil
	case http.StatusNotFound:
		// Not yet indexed or not found -> keep pending/unknown until confirmed
		return domain.DisbursementPendingConfirmation, nil
	default:
		return domain.DisbursementUnknown, nil
	}
}
