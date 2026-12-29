#![no_std]

pub mod error;
pub mod events;
pub mod types;

use soroban_sdk::{contract, contractimpl, token, Address, BytesN, Env};

pub use error::EscrowError;
pub use types::{Award, AwardStatus, DataKey, EscrowBalances, EscrowConfig};

const INSTANCE_TTL_THRESHOLD: u32 = 100_000;
const INSTANCE_TTL_BUMP: u32 = 500_000;
const PERSISTENT_TTL_THRESHOLD: u32 = 100_000;
const PERSISTENT_TTL_BUMP: u32 = 500_000;

#[contract]
pub struct GrantEscrowContract;

#[contractimpl]
impl GrantEscrowContract {
    /// Initializes a programme escrow with role separation (`admin` vs `finance_officer`)
    /// and an allowlisted SAC token. `programme_id` is an opaque 32-byte identifier.
    pub fn initialize(
        env: Env,
        programme_id: BytesN<32>,
        admin: Address,
        finance_officer: Address,
        token: Address,
        max_award_amount: i128,
    ) -> Result<(), EscrowError> {
        if env.storage().instance().has(&DataKey::Config) {
            return Err(EscrowError::AlreadyInitialized);
        }
        if max_award_amount <= 0 {
            return Err(EscrowError::InvalidAmount);
        }
        admin.require_auth();

        let config = EscrowConfig {
            programme_id: programme_id.clone(),
            admin: admin.clone(),
            finance_officer,
            token: token.clone(),
            max_award_amount,
            paused: false,
            total_funded: 0,
            total_reserved: 0,
            total_released: 0,
            total_refunded: 0,
        };
        env.storage().instance().set(&DataKey::Config, &config);
        Self::bump_instance(&env);
        events::emit_initialized(&env, &programme_id, &admin, &token);
        Ok(())
    }

    /// Funds the escrow from an authorised funder using the configured SAC token.
    pub fn fund(env: Env, funder: Address, amount: i128) -> Result<i128, EscrowError> {
        let mut config = Self::read_config(&env)?;
        if amount <= 0 {
            return Err(EscrowError::InvalidAmount);
        }
        funder.require_auth();

        let token_client = token::Client::new(&env, &config.token);
        token_client.transfer(&funder, &env.current_contract_address(), &amount);

        config.total_funded = config
            .total_funded
            .checked_add(amount)
            .ok_or(EscrowError::ArithmeticOverflow)?;
        let unallocated = Self::unallocated_balance(&config)?;

        env.storage().instance().set(&DataKey::Config, &config);
        Self::bump_instance(&env);
        events::emit_funded(&env, &config.programme_id, &funder, amount, unallocated);

        Ok(unallocated)
    }

    /// Registers an approved grant award and atomically reserves its budget against
    /// unallocated escrow funds. Supports single-tranche or multi-tranche releases.
    pub fn create_award(
        env: Env,
        award_id: BytesN<32>,
        recipient: Address,
        total_amount: i128,
        tranche_count: u32,
        deadline: u64,
    ) -> Result<Award, EscrowError> {
        let mut config = Self::read_config(&env)?;
        if config.paused {
            return Err(EscrowError::Paused);
        }
        if total_amount <= 0 {
            return Err(EscrowError::InvalidAmount);
        }
        if total_amount > config.max_award_amount {
            return Err(EscrowError::ExceedsMaxAward);
        }
        if tranche_count == 0 {
            return Err(EscrowError::InvalidTrancheCount);
        }
        let award_key = DataKey::Award(award_id.clone());
        if env.storage().persistent().has(&award_key) {
            return Err(EscrowError::DuplicateAward);
        }

        config.finance_officer.require_auth();

        let unallocated = Self::unallocated_balance(&config)?;
        if total_amount > unallocated {
            return Err(EscrowError::InsufficientBalance);
        }

        config.total_reserved = config
            .total_reserved
            .checked_add(total_amount)
            .ok_or(EscrowError::ArithmeticOverflow)?;

        let award = Award {
            award_id: award_id.clone(),
            recipient: recipient.clone(),
            total_amount,
            released_amount: 0,
            tranche_count,
            released_tranches: 0,
            deadline,
            status: AwardStatus::Active,
        };

        env.storage().persistent().set(&award_key, &award);
        Self::bump_persistent(&env, &award_key);
        env.storage().instance().set(&DataKey::Config, &config);
        Self::bump_instance(&env);

        events::emit_award_created(
            &env,
            &config.programme_id,
            &award_id,
            &recipient,
            total_amount,
            tranche_count,
            deadline,
        );

        Ok(award)
    }

    /// Releases an approved grant tranche once using an opaque 32-byte `release_id`
    /// idempotency key and `condition_hash` referencing the off-chain verified milestone.
    pub fn release_tranche(
        env: Env,
        award_id: BytesN<32>,
        release_id: BytesN<32>,
        amount: i128,
        condition_hash: BytesN<32>,
    ) -> Result<Award, EscrowError> {
        let mut config = Self::read_config(&env)?;
        if config.paused {
            return Err(EscrowError::Paused);
        }
        if amount <= 0 {
            return Err(EscrowError::InvalidAmount);
        }

        let release_key = DataKey::Released(release_id.clone());
        if env.storage().persistent().has(&release_key) {
            return Err(EscrowError::DuplicateRelease);
        }

        let award_key = DataKey::Award(award_id.clone());
        let mut award: Award = env
            .storage()
            .persistent()
            .get(&award_key)
            .ok_or(EscrowError::AwardNotFound)?;

        if award.status != AwardStatus::Active {
            return Err(EscrowError::AwardNotActive);
        }
        if award.deadline > 0 && env.ledger().timestamp() > award.deadline {
            return Err(EscrowError::AwardExpired);
        }
        if award.released_tranches >= award.tranche_count {
            return Err(EscrowError::TrancheLimitReached);
        }

        let remaining = award
            .total_amount
            .checked_sub(award.released_amount)
            .ok_or(EscrowError::ArithmeticOverflow)?;
        if amount > remaining {
            return Err(EscrowError::ExceedsAwardRemaining);
        }

        config.finance_officer.require_auth();

        // Record idempotency key and update state before external token transfer.
        env.storage().persistent().set(&release_key, &amount);
        Self::bump_persistent(&env, &release_key);

        award.released_amount = award
            .released_amount
            .checked_add(amount)
            .ok_or(EscrowError::ArithmeticOverflow)?;
        award.released_tranches = award
            .released_tranches
            .checked_add(1)
            .ok_or(EscrowError::ArithmeticOverflow)?;

        if award.released_amount == award.total_amount {
            award.status = AwardStatus::Completed;
        }

        config.total_reserved = config
            .total_reserved
            .checked_sub(amount)
            .ok_or(EscrowError::ArithmeticOverflow)?;
        config.total_released = config
            .total_released
            .checked_add(amount)
            .ok_or(EscrowError::ArithmeticOverflow)?;

        env.storage().persistent().set(&award_key, &award);
        Self::bump_persistent(&env, &award_key);
        env.storage().instance().set(&DataKey::Config, &config);
        Self::bump_instance(&env);

        let token_client = token::Client::new(&env, &config.token);
        token_client.transfer(&env.current_contract_address(), &award.recipient, &amount);

        events::emit_tranche_released(
            &env,
            &config.programme_id,
            &award_id,
            &release_id,
            &award.recipient,
            amount,
            &condition_hash,
        );

        Ok(award)
    }

    /// Cancels an active award, freeing only its undisbursed reservation back to unallocated
    /// programme funds. Already-released tranches remain immutable.
    pub fn cancel_award(
        env: Env,
        award_id: BytesN<32>,
        reason_hash: BytesN<32>,
    ) -> Result<i128, EscrowError> {
        let mut config = Self::read_config(&env)?;
        config.admin.require_auth();

        let award_key = DataKey::Award(award_id.clone());
        let mut award: Award = env
            .storage()
            .persistent()
            .get(&award_key)
            .ok_or(EscrowError::AwardNotFound)?;

        if award.status != AwardStatus::Active {
            return Err(EscrowError::AwardNotActive);
        }

        let undisbursed = award
            .total_amount
            .checked_sub(award.released_amount)
            .ok_or(EscrowError::ArithmeticOverflow)?;

        award.status = AwardStatus::Cancelled;
        config.total_reserved = config
            .total_reserved
            .checked_sub(undisbursed)
            .ok_or(EscrowError::ArithmeticOverflow)?;

        env.storage().persistent().set(&award_key, &award);
        Self::bump_persistent(&env, &award_key);
        env.storage().instance().set(&DataKey::Config, &config);
        Self::bump_instance(&env);

        events::emit_award_cancelled(
            &env,
            &config.programme_id,
            &award_id,
            undisbursed,
            &reason_hash,
        );

        Ok(undisbursed)
    }

    /// Pauses or unpauses new award creation and tranche releases.
    /// Completed transactions remain untouched and unallocated refunds remain permitted.
    pub fn set_paused(env: Env, paused: bool, reason_hash: BytesN<32>) -> Result<(), EscrowError> {
        let mut config = Self::read_config(&env)?;
        config.admin.require_auth();

        config.paused = paused;
        env.storage().instance().set(&DataKey::Config, &config);
        Self::bump_instance(&env);

        events::emit_pause_updated(&env, &config.programme_id, paused, &reason_hash);
        Ok(())
    }

    /// Rotates the authorised finance officer address.
    pub fn update_finance_officer(
        env: Env,
        new_finance_officer: Address,
    ) -> Result<(), EscrowError> {
        let mut config = Self::read_config(&env)?;
        config.admin.require_auth();

        let old_officer = config.finance_officer.clone();
        config.finance_officer = new_finance_officer.clone();
        env.storage().instance().set(&DataKey::Config, &config);
        Self::bump_instance(&env);

        events::emit_finance_officer_updated(
            &env,
            &config.programme_id,
            &old_officer,
            &new_officer_ref(&new_finance_officer),
        );
        Ok(())
    }

    /// Refunds eligible unallocated funds (never touching active reserved awards).
    pub fn refund(
        env: Env,
        destination: Address,
        amount: i128,
        reason_hash: BytesN<32>,
    ) -> Result<i128, EscrowError> {
        let mut config = Self::read_config(&env)?;
        if amount <= 0 {
            return Err(EscrowError::InvalidAmount);
        }
        config.admin.require_auth();

        let unallocated = Self::unallocated_balance(&config)?;
        if amount > unallocated {
            return Err(EscrowError::InsufficientBalance);
        }

        config.total_refunded = config
            .total_refunded
            .checked_add(amount)
            .ok_or(EscrowError::ArithmeticOverflow)?;

        env.storage().instance().set(&DataKey::Config, &config);
        Self::bump_instance(&env);

        let token_client = token::Client::new(&env, &config.token);
        token_client.transfer(&env.current_contract_address(), &destination, &amount);

        events::emit_refunded(
            &env,
            &config.programme_id,
            &destination,
            amount,
            &reason_hash,
        );

        Self::unallocated_balance(&config)
    }

    pub fn get_config(env: Env) -> Result<EscrowConfig, EscrowError> {
        Self::read_config(&env)
    }

    pub fn get_award(env: Env, award_id: BytesN<32>) -> Result<Award, EscrowError> {
        env.storage()
            .persistent()
            .get(&DataKey::Award(award_id))
            .ok_or(EscrowError::AwardNotFound)
    }

    pub fn get_balances(env: Env) -> Result<EscrowBalances, EscrowError> {
        let config = Self::read_config(&env)?;
        let unallocated = Self::unallocated_balance(&config)?;
        let token_client = token::Client::new(&env, &config.token);
        let contract_balance = token_client.balance(&env.current_contract_address());

        Ok(EscrowBalances {
            total_funded: config.total_funded,
            total_reserved: config.total_reserved,
            total_released: config.total_released,
            total_refunded: config.total_refunded,
            unallocated_balance: unallocated,
            contract_balance,
        })
    }

    pub fn is_released(env: Env, release_id: BytesN<32>) -> bool {
        env.storage()
            .persistent()
            .has(&DataKey::Released(release_id))
    }

    fn read_config(env: &Env) -> Result<EscrowConfig, EscrowError> {
        env.storage()
            .instance()
            .get(&DataKey::Config)
            .ok_or(EscrowError::NotInitialized)
    }

    fn unallocated_balance(config: &EscrowConfig) -> Result<i128, EscrowError> {
        config
            .total_funded
            .checked_sub(config.total_released)
            .and_then(|v| v.checked_sub(config.total_refunded))
            .and_then(|v| v.checked_sub(config.total_reserved))
            .ok_or(EscrowError::ArithmeticOverflow)
    }

    fn bump_instance(env: &Env) {
        env.storage()
            .instance()
            .extend_ttl(INSTANCE_TTL_THRESHOLD, INSTANCE_TTL_BUMP);
    }

    fn bump_persistent(env: &Env, key: &DataKey) {
        env.storage()
            .persistent()
            .extend_ttl(key, PERSISTENT_TTL_THRESHOLD, PERSISTENT_TTL_BUMP);
    }
}

fn new_officer_ref(addr: &Address) -> Address {
    addr.clone()
}

#[cfg(test)]
mod test;
