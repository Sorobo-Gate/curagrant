#![no_std]

use soroban_sdk::{contract, contracterror, contractimpl, contracttype, token, Address, BytesN, Env};

#[contracterror]
#[derive(Copy, Clone, Debug, Eq, PartialEq, PartialOrd, Ord)]
#[repr(u32)]
pub enum EscrowError {
    AlreadyInitialized = 1,
    NotInitialized = 2,
    Unauthorized = 3,
    Paused = 4,
    InvalidAmount = 5,
    InsufficientBalance = 6,
    DuplicateRelease = 7,
    ExceedsMaxAward = 8,
}

#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct EscrowConfig {
    pub programme_id: BytesN<32>,
    pub admin: Address,
    pub finance_officer: Address,
    pub token: Address,
    pub max_award_amount: i128,
    pub paused: bool,
    pub total_funded: i128,
    pub total_released: i128,
    pub total_refunded: i128,
}

#[contracttype]
#[derive(Clone)]
enum DataKey {
    Config,
    Released(BytesN<32>),
}

#[contract]
pub struct GrantEscrowContract;

#[contractimpl]
impl GrantEscrowContract {
    /// Initializes a programme escrow with explicit role separation and an allowlisted SAC token.
    /// `programme_id` is an opaque 32-byte identifier (no PII or medical data on-chain).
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
            programme_id,
            admin,
            finance_officer,
            token,
            max_award_amount,
            paused: false,
            total_funded: 0,
            total_released: 0,
            total_refunded: 0,
        };
        env.storage().instance().set(&DataKey::Config, &config);
        Ok(())
    }

    /// Funds the escrow from an authorised funder into this contract using the allowlisted token.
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
            .ok_or(EscrowError::InvalidAmount)?;
        env.storage().instance().set(&DataKey::Config, &config);

        Ok(Self::available_balance(&config))
    }

    /// Releases an approved grant tranche once using an opaque 32-byte `release_id` idempotency key.
    pub fn release(
        env: Env,
        release_id: BytesN<32>,
        recipient: Address,
        amount: i128,
    ) -> Result<i128, EscrowError> {
        let mut config = Self::read_config(&env)?;
        if config.paused {
            return Err(EscrowError::Paused);
        }
        if amount <= 0 {
            return Err(EscrowError::InvalidAmount);
        }
        if amount > config.max_award_amount {
            return Err(EscrowError::ExceedsMaxAward);
        }
        if env
            .storage()
            .persistent()
            .has(&DataKey::Released(release_id.clone()))
        {
            return Err(EscrowError::DuplicateRelease);
        }

        config.finance_officer.require_auth();

        let available = Self::available_balance(&config);
        if amount > available {
            return Err(EscrowError::InsufficientBalance);
        }

        // Record idempotency key before external token transfer.
        env.storage()
            .persistent()
            .set(&DataKey::Released(release_id), &amount);

        let token_client = token::Client::new(&env, &config.token);
        token_client.transfer(&env.current_contract_address(), &recipient, &amount);

        config.total_released = config
            .total_released
            .checked_add(amount)
            .ok_or(EscrowError::InvalidAmount)?;
        env.storage().instance().set(&DataKey::Config, &config);

        Ok(Self::available_balance(&config))
    }

    /// Pauses or unpauses new releases. Completed releases remain immutable.
    pub fn set_paused(env: Env, paused: bool) -> Result<(), EscrowError> {
        let mut config = Self::read_config(&env)?;
        config.admin.require_auth();
        config.paused = paused;
        env.storage().instance().set(&DataKey::Config, &config);
        Ok(())
    }

    /// Refunds remaining unallocated funds back to an authorised refund destination.
    pub fn refund(env: Env, destination: Address, amount: i128) -> Result<i128, EscrowError> {
        let mut config = Self::read_config(&env)?;
        if amount <= 0 {
            return Err(EscrowError::InvalidAmount);
        }
        config.admin.require_auth();

        let available = Self::available_balance(&config);
        if amount > available {
            return Err(EscrowError::InsufficientBalance);
        }

        let token_client = token::Client::new(&env, &config.token);
        token_client.transfer(&env.current_contract_address(), &destination, &amount);

        config.total_refunded = config
            .total_refunded
            .checked_add(amount)
            .ok_or(EscrowError::InvalidAmount)?;
        env.storage().instance().set(&DataKey::Config, &config);

        Ok(Self::available_balance(&config))
    }

    pub fn get_config(env: Env) -> Result<EscrowConfig, EscrowError> {
        Self::read_config(&env)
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

    fn available_balance(config: &EscrowConfig) -> i128 {
        config.total_funded - config.total_released - config.total_refunded
    }
}

#[cfg(test)]
mod test;
