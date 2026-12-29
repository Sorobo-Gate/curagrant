//! All contract events strictly emit opaque 32-byte identifiers, amounts, and addresses.
//! No PII, applicant names, diagnoses, or medical evidence may ever be published on-chain.

use soroban_sdk::{symbol_short, Address, BytesN, Env};

pub fn emit_initialized(env: &Env, programme_id: &BytesN<32>, admin: &Address, token: &Address) {
    env.events().publish(
        (symbol_short!("init"), programme_id.clone()),
        (admin.clone(), token.clone()),
    );
}

pub fn emit_funded(
    env: &Env,
    programme_id: &BytesN<32>,
    funder: &Address,
    amount: i128,
    unallocated_balance: i128,
) {
    env.events().publish(
        (symbol_short!("funded"), programme_id.clone()),
        (funder.clone(), amount, unallocated_balance),
    );
}

pub fn emit_award_created(
    env: &Env,
    programme_id: &BytesN<32>,
    award_id: &BytesN<32>,
    recipient: &Address,
    total_amount: i128,
    tranche_count: u32,
    deadline: u64,
) {
    env.events().publish(
        (
            symbol_short!("award_new"),
            programme_id.clone(),
            award_id.clone(),
        ),
        (recipient.clone(), total_amount, tranche_count, deadline),
    );
}

pub fn emit_tranche_released(
    env: &Env,
    programme_id: &BytesN<32>,
    award_id: &BytesN<32>,
    release_id: &BytesN<32>,
    recipient: &Address,
    amount: i128,
    condition_hash: &BytesN<32>,
) {
    env.events().publish(
        (
            symbol_short!("released"),
            programme_id.clone(),
            award_id.clone(),
        ),
        (
            release_id.clone(),
            recipient.clone(),
            amount,
            condition_hash.clone(),
        ),
    );
}

pub fn emit_award_cancelled(
    env: &Env,
    programme_id: &BytesN<32>,
    award_id: &BytesN<32>,
    released_reservation: i128,
    reason_hash: &BytesN<32>,
) {
    env.events().publish(
        (
            symbol_short!("awd_cncl"),
            programme_id.clone(),
            award_id.clone(),
        ),
        (released_reservation, reason_hash.clone()),
    );
}

pub fn emit_pause_updated(
    env: &Env,
    programme_id: &BytesN<32>,
    paused: bool,
    reason_hash: &BytesN<32>,
) {
    env.events().publish(
        (symbol_short!("paused"), programme_id.clone()),
        (paused, reason_hash.clone()),
    );
}

pub fn emit_finance_officer_updated(
    env: &Env,
    programme_id: &BytesN<32>,
    old_officer: &Address,
    new_officer: &Address,
) {
    env.events().publish(
        (symbol_short!("fin_role"), programme_id.clone()),
        (old_officer.clone(), new_officer.clone()),
    );
}

pub fn emit_refunded(
    env: &Env,
    programme_id: &BytesN<32>,
    destination: &Address,
    amount: i128,
    reason_hash: &BytesN<32>,
) {
    env.events().publish(
        (symbol_short!("refunded"), programme_id.clone()),
        (destination.clone(), amount, reason_hash.clone()),
    );
}
