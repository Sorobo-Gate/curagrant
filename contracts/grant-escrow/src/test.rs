#![cfg(test)]

use super::*;
use soroban_sdk::{
    testutils::{Address as _, Events, Ledger},
    token::{Client as TokenClient, StellarAssetClient},
    Address, BytesN, Env,
};

struct TestContext {
    env: Env,
    contract_id: Address,
    token_address: Address,
    admin: Address,
    finance_officer: Address,
    funder: Address,
    recipient: Address,
}

impl TestContext {
    fn new() -> Self {
        let env = Env::default();
        env.mock_all_auths();

        let contract_id = env.register(GrantEscrowContract, ());
        let client = GrantEscrowContractClient::new(&env, &contract_id);

        let token_admin = Address::generate(&env);
        let token_contract = env.register_stellar_asset_contract_v2(token_admin);
        let token_address = token_contract.address();
        let sac = StellarAssetClient::new(&env, &token_address);

        let admin = Address::generate(&env);
        let finance_officer = Address::generate(&env);
        let funder = Address::generate(&env);
        let recipient = Address::generate(&env);

        sac.mint(&funder, &10_000_000_000); // 1,000.0000000 test USDC

        let programme_id = BytesN::from_array(&env, &[1u8; 32]);
        client.initialize(
            &programme_id,
            &admin,
            &finance_officer,
            &token_address,
            &5_000_000_000, // 500 USDC max award
        );

        Self {
            env,
            contract_id,
            token_address,
            admin,
            finance_officer,
            funder,
            recipient,
        }
    }

    fn client(&self) -> GrantEscrowContractClient<'_> {
        GrantEscrowContractClient::new(&self.env, &self.contract_id)
    }

    fn token(&self) -> TokenClient<'_> {
        TokenClient::new(&self.env, &self.token_address)
    }

    fn id(&self, byte: u8) -> BytesN<32> {
        BytesN::from_array(&self.env, &[byte; 32])
    }
}

#[test]
fn test_double_initialize_and_uninitialized_rejected() {
    let env = Env::default();
    env.mock_all_auths();
    let contract_id = env.register(GrantEscrowContract, ());
    let client = GrantEscrowContractClient::new(&env, &contract_id);

    assert_eq!(
        client.try_get_config(),
        Err(Ok(EscrowError::NotInitialized))
    );

    let admin = Address::generate(&env);
    let finance = Address::generate(&env);
    let token = Address::generate(&env);
    let pid = BytesN::from_array(&env, &[1u8; 32]);

    assert_eq!(
        client.try_initialize(&pid, &admin, &finance, &token, &0),
        Err(Ok(EscrowError::InvalidAmount))
    );

    client.initialize(&pid, &admin, &finance, &token, &1_000);
    assert_eq!(
        client.try_initialize(&pid, &admin, &finance, &token, &1_000),
        Err(Ok(EscrowError::AlreadyInitialized))
    );
}

#[test]
fn test_full_multi_tranche_lifecycle_and_balance_invariants() {
    let ctx = TestContext::new();
    let client = ctx.client();

    let unallocated = client.fund(&ctx.funder, &4_000_000_000);
    assert_eq!(unallocated, 4_000_000_000);

    let award_id = ctx.id(10);
    let award = client.create_award(&award_id, &ctx.recipient, &3_000_000_000, &2, &0);
    assert_eq!(award.status, AwardStatus::Active);
    assert_eq!(award.total_amount, 3_000_000_000);

    let bal_after_reserve = client.get_balances();
    assert_eq!(bal_after_reserve.total_funded, 4_000_000_000);
    assert_eq!(bal_after_reserve.total_reserved, 3_000_000_000);
    assert_eq!(bal_after_reserve.unallocated_balance, 1_000_000_000);
    assert_eq!(bal_after_reserve.contract_balance, 4_000_000_000);

    // Tranche 1 (partial release)
    let r1 = ctx.id(21);
    let cond1 = ctx.id(31);
    let award_t1 = client.release_tranche(&award_id, &r1, &1_200_000_000, &cond1);
    assert_eq!(award_t1.status, AwardStatus::Active);
    assert_eq!(award_t1.released_amount, 1_200_000_000);
    assert_eq!(award_t1.released_tranches, 1);
    assert_eq!(ctx.token().balance(&ctx.recipient), 1_200_000_000);
    assert!(client.is_released(&r1));

    // Tranche 2 (completes award)
    let r2 = ctx.id(22);
    let cond2 = ctx.id(32);
    let award_t2 = client.release_tranche(&award_id, &r2, &1_800_000_000, &cond2);
    assert_eq!(award_t2.status, AwardStatus::Completed);
    assert_eq!(award_t2.released_amount, 3_000_000_000);
    assert_eq!(award_t2.released_tranches, 2);
    assert_eq!(ctx.token().balance(&ctx.recipient), 3_000_000_000);

    let bal_final = client.get_balances();
    assert_eq!(bal_final.total_reserved, 0);
    assert_eq!(bal_final.total_released, 3_000_000_000);
    assert_eq!(bal_final.unallocated_balance, 1_000_000_000);
    assert_eq!(bal_final.contract_balance, 1_000_000_000);

    // Further release on completed award must fail
    assert_eq!(
        client.try_release_tranche(&award_id, &ctx.id(23), &1, &cond2),
        Err(Ok(EscrowError::AwardNotActive))
    );
}

#[test]
fn test_idempotency_blocks_duplicate_release_across_awards() {
    let ctx = TestContext::new();
    let client = ctx.client();
    client.fund(&ctx.funder, &4_000_000_000);

    let a1 = ctx.id(11);
    let a2 = ctx.id(12);
    client.create_award(&a1, &ctx.recipient, &1_500_000_000, &2, &0);
    client.create_award(&a2, &ctx.recipient, &1_500_000_000, &2, &0);

    let shared_release_id = ctx.id(99);
    let cond = ctx.id(55);
    client.release_tranche(&a1, &shared_release_id, &500_000_000, &cond);

    // Same release_id on same award -> DuplicateRelease
    assert_eq!(
        client.try_release_tranche(&a1, &shared_release_id, &500_000_000, &cond),
        Err(Ok(EscrowError::DuplicateRelease))
    );
    // Same release_id on different award -> DuplicateRelease
    assert_eq!(
        client.try_release_tranche(&a2, &shared_release_id, &500_000_000, &cond),
        Err(Ok(EscrowError::DuplicateRelease))
    );
}

#[test]
fn test_budget_reservation_and_refund_protection() {
    let ctx = TestContext::new();
    let client = ctx.client();
    client.fund(&ctx.funder, &2_000_000_000);

    let a1 = ctx.id(1);
    client.create_award(&a1, &ctx.recipient, &1_500_000_000, &1, &0);

    // Cannot over-reserve beyond unallocated 500M
    assert_eq!(
        client.try_create_award(&ctx.id(2), &ctx.recipient, &600_000_000, &1, &0),
        Err(Ok(EscrowError::InsufficientBalance))
    );

    // Cannot refund into reserved funds (only 500M unallocated)
    assert_eq!(
        client.try_refund(&ctx.funder, &600_000_000, &ctx.id(77)),
        Err(Ok(EscrowError::InsufficientBalance))
    );

    // Refunding exact unallocated 500M succeeds
    let rem = client.refund(&ctx.funder, &500_000_000, &ctx.id(77));
    assert_eq!(rem, 0);
    assert_eq!(ctx.token().balance(&ctx.funder), 8_500_000_000);
}

#[test]
fn test_cancel_partially_disbursed_award_frees_only_undisbursed_remainder() {
    let ctx = TestContext::new();
    let client = ctx.client();
    client.fund(&ctx.funder, &3_000_000_000);

    let a1 = ctx.id(15);
    client.create_award(&a1, &ctx.recipient, &2_000_000_000, &2, &0);
    client.release_tranche(&a1, &ctx.id(16), &800_000_000, &ctx.id(17));

    // Cancel remaining 1.2B
    let freed = client.cancel_award(&a1, &ctx.id(18));
    assert_eq!(freed, 1_200_000_000);

    let award = client.get_award(&a1);
    assert_eq!(award.status, AwardStatus::Cancelled);
    assert_eq!(award.released_amount, 800_000_000);

    let balances = client.get_balances();
    assert_eq!(balances.total_reserved, 0);
    assert_eq!(balances.total_released, 800_000_000);
    assert_eq!(balances.unallocated_balance, 2_200_000_000);

    // Subsequent release or second cancel fails
    assert_eq!(
        client.try_release_tranche(&a1, &ctx.id(19), &200_000_000, &ctx.id(20)),
        Err(Ok(EscrowError::AwardNotActive))
    );
    assert_eq!(
        client.try_cancel_award(&a1, &ctx.id(18)),
        Err(Ok(EscrowError::AwardNotActive))
    );
}

#[test]
fn test_pause_unpause_and_bounds_and_deadline() {
    let ctx = TestContext::new();
    let client = ctx.client();
    client.fund(&ctx.funder, &5_000_000_000);

    // Exceeds max_award_amount (5B limit)
    assert_eq!(
        client.try_create_award(&ctx.id(30), &ctx.recipient, &5_000_000_001, &1, &0),
        Err(Ok(EscrowError::ExceedsMaxAward))
    );
    // Zero tranche count rejected
    assert_eq!(
        client.try_create_award(&ctx.id(31), &ctx.recipient, &1_000_000_000, &0, &0),
        Err(Ok(EscrowError::InvalidTrancheCount))
    );

    // Create award with deadline = 1000
    let a1 = ctx.id(32);
    client.create_award(&a1, &ctx.recipient, &1_000_000_000, &1, &1_000);

    // Pause blocks new awards and releases, allows unallocated refund
    client.set_paused(&true, &ctx.id(40));
    assert_eq!(
        client.try_create_award(&ctx.id(33), &ctx.recipient, &100_000_000, &1, &0),
        Err(Ok(EscrowError::Paused))
    );
    assert_eq!(
        client.try_release_tranche(&a1, &ctx.id(34), &500_000_000, &ctx.id(35)),
        Err(Ok(EscrowError::Paused))
    );
    assert_eq!(
        client.refund(&ctx.funder, &1_000_000_000, &ctx.id(41)),
        3_000_000_000
    );

    // Unpause, then advance ledger timestamp past deadline -> AwardExpired
    client.set_paused(&false, &ctx.id(42));
    ctx.env.ledger().with_mut(|li| {
        li.timestamp = 1_001;
    });
    assert_eq!(
        client.try_release_tranche(&a1, &ctx.id(34), &500_000_000, &ctx.id(35)),
        Err(Ok(EscrowError::AwardExpired))
    );
}

#[test]
fn test_tranche_limit_and_exceeds_award_remaining() {
    let ctx = TestContext::new();
    let client = ctx.client();
    client.fund(&ctx.funder, &3_000_000_000);

    let a1 = ctx.id(50);
    client.create_award(&a1, &ctx.recipient, &1_000_000_000, &2, &0);

    // Exceeds total award amount
    assert_eq!(
        client.try_release_tranche(&a1, &ctx.id(51), &1_200_000_000, &ctx.id(52)),
        Err(Ok(EscrowError::ExceedsAwardRemaining))
    );

    // Release 2 small tranches -> reaches tranche_count limit even though funds remain
    client.release_tranche(&a1, &ctx.id(53), &300_000_000, &ctx.id(54));
    client.release_tranche(&a1, &ctx.id(55), &300_000_000, &ctx.id(56));
    assert_eq!(
        client.try_release_tranche(&a1, &ctx.id(57), &400_000_000, &ctx.id(58)),
        Err(Ok(EscrowError::TrancheLimitReached))
    );
}

#[test]
fn test_role_rotation_and_events_emitted() {
    let ctx = TestContext::new();
    let client = ctx.client();

    let initial_cfg = client.get_config();
    assert_eq!(initial_cfg.admin, ctx.admin);
    assert_eq!(initial_cfg.finance_officer, ctx.finance_officer);

    let new_officer = Address::generate(&ctx.env);

    client.update_finance_officer(&new_officer);
    // Soroban env.events().all() captures events from the latest contract invocation
    assert_eq!(ctx.env.events().all().len(), 1);

    let cfg = client.get_config();
    assert_eq!(cfg.finance_officer, new_officer);
}

#[test]
#[should_panic]
fn test_unauthorized_create_award_panics_without_finance_officer_auth() {
    let env = Env::default();
    let contract_id = env.register(GrantEscrowContract, ());
    let client = GrantEscrowContractClient::new(&env, &contract_id);

    let token_admin = Address::generate(&env);
    let token_contract = env.register_stellar_asset_contract_v2(token_admin);
    let token_address = token_contract.address();

    let admin = Address::generate(&env);
    let finance_officer = Address::generate(&env);
    let recipient = Address::generate(&env);

    // Only mock auth for initialize, then clear mocks before calling create_award
    env.mock_all_auths();
    client.initialize(
        &BytesN::from_array(&env, &[1u8; 32]),
        &admin,
        &finance_officer,
        &token_address,
        &1_000_000,
    );

    // Reset auth mocks so no caller is authorized -> must panic on require_auth()
    env.set_auths(&[]);
    client.create_award(
        &BytesN::from_array(&env, &[2u8; 32]),
        &recipient,
        &100_000,
        &1,
        &0,
    );
}

#[test]
#[should_panic]
fn test_unauthorized_pause_panics_without_admin_auth() {
    let env = Env::default();
    let contract_id = env.register(GrantEscrowContract, ());
    let client = GrantEscrowContractClient::new(&env, &contract_id);

    let admin = Address::generate(&env);
    let finance_officer = Address::generate(&env);
    let token_address = Address::generate(&env);

    env.mock_all_auths();
    client.initialize(
        &BytesN::from_array(&env, &[1u8; 32]),
        &admin,
        &finance_officer,
        &token_address,
        &1_000_000,
    );

    env.set_auths(&[]);
    client.set_paused(&true, &BytesN::from_array(&env, &[9u8; 32]));
}
