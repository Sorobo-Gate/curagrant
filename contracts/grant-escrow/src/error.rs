use soroban_sdk::contracterror;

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
    DuplicateAward = 9,
    AwardNotFound = 10,
    AwardNotActive = 11,
    InvalidTrancheCount = 12,
    TrancheLimitReached = 13,
    ExceedsAwardRemaining = 14,
    AwardExpired = 15,
    ArithmeticOverflow = 16,
}
