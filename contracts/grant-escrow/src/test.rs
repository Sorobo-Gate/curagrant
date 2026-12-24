#![cfg(test)]

use super::*;
use soroban_sdk::{
    testutils::Address as _,
    token::{Client as TokenClient, StellarAssetClient},
    Address, BytesN, Env,
};

fn setup_env() -> (
    Env,
    GrantEscrowContractClient<'static>,
    Address,
    Address,
    Address,
    Address,
    Address,
) {
    let env = Env::default();
    env.mock_all_auths();

    let contract_id = env.register(GrantEscrowContract, ());
    let client = GrantEscrowContractClient::new(&env, &contract_id);

    let token_admin = Address::generate(&env);
    let token_contract = env.register_stellar_asset_contract_v2(token_admin.clone());
    let token_address = token_contract.address();
    let sac = StellarAssetClient::new(&env, &token_address);

    let admin = Address::generate(&env);
    let finance_officer = Address::generate(&env);
    let funder = Address::generate(&env);
    let recipient = Address::generate(&env);

    sac.mint(&funder, &10_000_000_000); // 1,000 USDC (7 decimals)

    let programme_id = BytesN::from_array(&env, &[1u8; 32]);
    client.initialize(
        &programme_id,
        &admin,
        &finance_officer,
        &token_address,
        &5_000_000_000, // max 500 USDC per award
    );

    (
        env,
        client,
        token_address,
        admin,
        finance_officer,
        funder,
        recipient,
    )
}

#[test]
fn test_fund_release_and_idempotency() {
    let (env, client, token_address, _admin, _finance, funder, recipient) = setup_env();
    let token = TokenClient::new(&env, &token_address);

    let bal = client.fund(&funder, &4_000_000_000);
    assert_eq!(bal, 4_000_000_000);

    let release_id = BytesN::from_array(&env, &[9u8; 32]);
    let remaining = client.release(&release_id, &recipient, &1_500_000_000);
    assert_eq!(remaining, 2_500_000_000);
    assert_eq!(token.balance(&recipient), 1_500_000_000);
    assert!(client.is_released(&release_id));

    // Duplicate release with same idempotency key must fail
    let dup = client.try_release(&release_id, &recipient, &1_500_000_000);
    assert_eq!(dup, Err(Ok(EscrowError::DuplicateRelease)));
}

#[test]
fn test_pause_blocks_release_and_allows_refund() {
    let (env, client, token_address, _admin, _finance, funder, recipient) = setup_env();
    let token = TokenClient::new(&env, &token_address);

    client.fund(&funder, &2_000_000_000);
    client.set_paused(&true);

    let release_id = BytesN::from_array(&env, &[2u8; 32]);
    let res = client.try_release(&release_id, &recipient, &500_000_000);
    assert_eq!(res, Err(Ok(EscrowError::Paused)));

    let refund_rem = client.refund(&funder, &2_000_000_000);
    assert_eq!(refund_rem, 0);
    assert_eq!(token.balance(&funder), 10_000_000_000);
}

#[test]
fn test_rejects_exceeding_max_award_or_balance() {
    let (env, client, _token_address, _admin, _finance, funder, recipient) = setup_env();
    client.fund(&funder, &1_000_000_000);

    let r1 = BytesN::from_array(&env, &[3u8; 32]);
    assert_eq!(
        client.try_release(&r1, &recipient, &6_000_000_000),
        Err(Ok(EscrowError::ExceedsMaxAward))
    );

    let r2 = BytesN::from_array(&env, &[4u8; 32]);
    assert_eq!(
        client.try_release(&r2, &recipient, &1_500_000_000),
        Err(Ok(EscrowError::InsufficientBalance))
    );
}
