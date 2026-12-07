use super::{Fr, Groth16Verifier, Groth16VerifierArgs, Groth16VerifierClient, Proof};
use soroban_sdk::{contractimpl, contracttype, symbol_short, vec, Env, Map, Vec, U256};

// Keep this shape and storage key readable by two-bill clients and older instances.
#[contracttype]
#[derive(Clone)]
pub struct Round {
    pub cycle: u64,
    pub root: U256,
    pub first: U256,
    pub second: U256,
    pub first_total: u32,
    pub second_total: u32,
    pub spent: Vec<U256>,
    pub open: bool,
}

#[contracttype]
#[derive(Clone)]
pub struct BillRound {
    pub cycle: u64,
    pub root: U256,
    pub needs: Vec<U256>,
    pub totals: Vec<u32>,
    pub spent: Vec<U256>,
    pub open: bool,
}

#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub enum VoteResult {
    Counted,
    InvalidProof,
    AlreadyVoted,
    WrongRound,
    UnknownNeed,
}

const MAX_BILLS: u32 = 64;

fn modulus(env: &Env) -> U256 {
    U256::from_parts(env, 0x73eda753299d7d48, 0x3339d80809a1d805,
                     0x53bda402fffe5bfe, 0xffffffff00000001)
}

fn current(env: &Env) -> Option<(BillRound, bool)> {
    if let Some(round) = Groth16Verifier::bill_round(env.clone()) {
        return Some((round, false));
    }
    let old = Groth16Verifier::round(env.clone())?;
    Some((BillRound {
        cycle: old.cycle, root: old.root, needs: vec![env, old.first, old.second],
        totals: vec![env, old.first_total, old.second_total], spent: old.spent, open: old.open,
    }, true))
}

fn store(env: &Env, r: &BillRound, legacy: bool) {
    let storage = env.storage().instance();
    if legacy {
        let old = Round {
            cycle: r.cycle, root: r.root.clone(), first: r.needs.get_unchecked(0),
            second: r.needs.get_unchecked(1), first_total: r.totals.get_unchecked(0),
            second_total: r.totals.get_unchecked(1), spent: r.spent.clone(), open: r.open,
        };
        storage.set(&symbol_short!("round"), &old);
    } else {
        storage.set(&symbol_short!("bills"), r);
    }
}

fn open(env: &Env, cycle: u64, root: U256, needs: Vec<U256>, legacy: bool) {
    Groth16Verifier::admin(env.clone()).unwrap().require_auth();
    if let Some((previous, _)) = current(env) {
        assert!(!previous.open && cycle > previous.cycle, "cycle must advance");
    }
    let p = modulus(env);
    assert!(cycle > 0 && root < p, "invalid round");
    assert!((1..=MAX_BILLS).contains(&needs.len()), "invalid bill count");
    let mut distinct = Map::<U256, bool>::new(env);
    let mut totals = Vec::new(env);
    for bill in needs.iter() {
        assert!(bill < p && !distinct.contains_key(bill.clone()), "invalid or duplicate bill");
        distinct.set(bill, true);
        totals.push_back(0u32);
    }
    let round = BillRound { cycle, root, needs, totals, spent: Vec::new(env), open: true };
    let superseded = if legacy { symbol_short!("bills") } else { symbol_short!("round") };
    env.storage().instance().remove(&superseded);
    store(env, &round, legacy);
}

#[contractimpl]
impl Groth16Verifier {
    pub fn round(env: Env) -> Option<Round> {
        env.storage().instance().get(&symbol_short!("round"))
    }

    pub fn bill_round(env: Env) -> Option<BillRound> {
        env.storage().instance().get(&symbol_short!("bills"))
    }

    pub fn open_round(env: Env, cycle: u64, root: U256, first: U256, second: U256) {
        open(&env, cycle, root, vec![&env, first, second], true);
    }

    pub fn open_bills(env: Env, cycle: u64, root: U256, needs: Vec<U256>) {
        open(&env, cycle, root, needs, false);
    }

    pub fn close_round(env: Env) {
        Self::admin(env.clone()).unwrap().require_auth();
        let (mut round, legacy) = current(&env).expect("missing round");
        round.open = false;
        store(&env, &round, legacy);
    }

    // Public signals in Circom order: root, nullifier, ballot tag, cycle, need, weight.
    pub fn cast_vote(env: Env, proof: Proof, pub_signals: Vec<U256>) -> VoteResult {
        let Some((mut round, legacy)) = current(&env) else {
            return VoteResult::WrongRound;
        };
        let p = modulus(&env);
        if pub_signals.len() != 6 || pub_signals.iter().any(|value| value >= p) {
            return VoteResult::InvalidProof;
        }
        if !round.open || pub_signals.get_unchecked(0) != round.root
            || pub_signals.get_unchecked(3).to_u128() != Some(round.cycle as u128) {
            return VoteResult::WrongRound;
        }
        let need = pub_signals.get_unchecked(4);
        let Some(index) = round.needs.first_index_of(need) else {
            return VoteResult::UnknownNeed;
        };
        let Some(weight @ 1..=100) = pub_signals.get_unchecked(5).to_u128() else {
            return VoteResult::InvalidProof;
        };
        let mut signals = Vec::new(&env);
        for value in pub_signals.iter() {
            signals.push_back(Fr::from_u256(value));
        }
        if Self::verify_proof_embedded(env.clone(), proof, signals) != Ok(true) {
            return VoteResult::InvalidProof;
        }
        let nullifier = pub_signals.get_unchecked(1);
        if round.spent.contains(&nullifier) {
            return VoteResult::AlreadyVoted;
        }
        let total = round.totals.get_unchecked(index);
        round.totals.set(index, total + weight as u32);
        round.spent.push_back(nullifier);
        store(&env, &round, legacy);
        VoteResult::Counted
    }
}
