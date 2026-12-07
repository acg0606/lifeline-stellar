#![no_std]

use soroban_sdk::{contract, contracterror, contractimpl, contracttype, token, Address, Env};

#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct Bill {
    pub recipient: Address,
    pub goal: i128,
    pub paid: i128,
}

#[contracttype]
#[derive(Clone)]
enum Key {
    Admin,
    Asset,
    Bill(u32),
}

#[contracterror]
#[derive(Copy, Clone, Debug, Eq, PartialEq)]
#[repr(u32)]
pub enum RecoveryError {
    InvalidGoal = 1,
    BillExists = 2,
    UnknownBill = 3,
    InvalidAmount = 4,
    ExceedsRemaining = 5,
    SelfPayment = 6,
    TransferFailed = 7,
}

#[contract]
pub struct Recovery;

// At ~5 seconds per ledger, renew an active entry for 90 days when it
// falls below 30 days. Respect shorter network limits.
fn renew(env: &Env, bill: Option<&Key>) {
    let target = env.storage().max_ttl().min(90 * 17_280);
    let threshold = target.min(30 * 17_280);
    env.storage().instance().extend_ttl(threshold, target);
    if let Some(key) = bill {
        env.storage().persistent().extend_ttl(key, threshold, target);
    }
}

#[contractimpl]
impl Recovery {
    pub fn __constructor(env: Env, admin: Address, asset: Address) {
        env.storage().instance().set(&Key::Admin, &admin);
        env.storage().instance().set(&Key::Asset, &asset);
        renew(&env, None);
    }

    pub fn asset(env: Env) -> Address {
        env.storage().instance().get(&Key::Asset).unwrap()
    }

    pub fn open_bill(env: Env, id: u32, recipient: Address, goal: i128) -> Result<(), RecoveryError> {
        let admin: Address = env.storage().instance().get(&Key::Admin).unwrap();
        admin.require_auth();
        if goal <= 0 {
            return Err(RecoveryError::InvalidGoal);
        }
        let key = Key::Bill(id);
        if env.storage().persistent().has(&key) {
            return Err(RecoveryError::BillExists);
        }
        let bill = Bill { recipient, goal, paid: 0 };
        env.storage().persistent().set(&key, &bill);
        renew(&env, Some(&key));
        Ok(())
    }

    pub fn bill(env: Env, id: u32) -> Result<Bill, RecoveryError> {
        env.storage().persistent().get(&Key::Bill(id)).ok_or(RecoveryError::UnknownBill)
    }

    pub fn pay(env: Env, donor: Address, id: u32, amount: i128) -> Result<i128, RecoveryError> {
        donor.require_auth();
        if amount <= 0 {
            return Err(RecoveryError::InvalidAmount);
        }
        let mut bill = Self::bill(env.clone(), id)?;
        if donor == bill.recipient {
            return Err(RecoveryError::SelfPayment);
        }
        if amount > bill.goal - bill.paid {
            return Err(RecoveryError::ExceedsRemaining);
        }
        let token = token::Client::new(&env, &Self::asset(env.clone()));
        if !matches!(token.try_transfer(&donor, &bill.recipient, &amount), Ok(Ok(()))) {
            return Err(RecoveryError::TransferFailed);
        }

        // A successful SAC transfer and the progress update commit together.
        bill.paid += amount;
        let key = Key::Bill(id);
        env.storage().persistent().set(&key, &bill);
        renew(&env, Some(&key));
        Ok(bill.paid)
    }
}

#[cfg(test)]
mod test;
