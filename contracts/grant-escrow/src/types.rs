use soroban_sdk::{contracttype, Address, BytesN};

#[contracttype]
#[derive(Copy, Clone, Debug, Eq, PartialEq)]
#[repr(u32)]
pub enum AwardStatus {
    Active = 1,
    Completed = 2,
    Cancelled = 3,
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
    pub total_reserved: i128,
    pub total_released: i128,
    pub total_refunded: i128,
}

#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct EscrowBalances {
    pub total_funded: i128,
    pub total_reserved: i128,
    pub total_released: i128,
    pub total_refunded: i128,
    pub unallocated_balance: i128,
    pub contract_balance: i128,
}

#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct Award {
    pub award_id: BytesN<32>,
    pub recipient: Address,
    pub total_amount: i128,
    pub released_amount: i128,
    pub tranche_count: u32,
    pub released_tranches: u32,
    /// Ledger timestamp deadline (0 means no expiry).
    pub deadline: u64,
    pub status: AwardStatus,
}

#[contracttype]
#[derive(Clone)]
pub enum DataKey {
    Config,
    Award(BytesN<32>),
    Released(BytesN<32>),
}
