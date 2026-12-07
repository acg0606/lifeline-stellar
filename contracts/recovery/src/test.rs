use super::{Recovery, RecoveryClient, RecoveryError};
use soroban_sdk::{
    testutils::{Address as _, MockAuth, MockAuthInvoke},
    token, Address, Env, IntoVal,
};

struct Fixture {
    env: Env,
    contract: Address,
    asset: Address,
    donor: Address,
    creditor: Address,
}

impl Fixture {
    fn new() -> Self {
        let env = Env::default();
        let admin = Address::generate(&env);
        let asset = env.register_stellar_asset_contract_v2(admin.clone()).address();
        let contract = env.register(Recovery, (admin, asset.clone()));
        let donor = Address::generate(&env);
        let creditor = Address::generate(&env);
        env.mock_all_auths();
        token::StellarAssetClient::new(&env, &asset).mint(&donor, &100);
        Self { env, contract, asset, donor, creditor }
    }

    fn client(&self) -> RecoveryClient<'_> {
        RecoveryClient::new(&self.env, &self.contract)
    }

    fn balances(&self) -> (i128, i128, i128) {
        let token = token::Client::new(&self.env, &self.asset);
        (token.balance(&self.donor), token.balance(&self.creditor), token.balance(&self.contract))
    }
}

#[test]
fn two_donors_pay_the_creditor_directly_until_the_goal_is_met() {
    let f = Fixture::new();
    let c = f.client();
    let other = Address::generate(&f.env);
    token::StellarAssetClient::new(&f.env, &f.asset).mint(&other, &50);
    c.open_bill(&7, &f.creditor, &80);
    c.open_bill(&8, &other, &25);
    assert_eq!(c.asset(), f.asset);
    let bill = c.bill(&7);
    assert_eq!((bill.recipient, bill.goal, bill.paid), (f.creditor.clone(), 80, 0));

    assert_eq!(c.pay(&f.donor, &7, &30), 30);
    assert_eq!(f.balances(), (70, 30, 0));
    assert_eq!(c.bill(&7).paid, 30);
    assert_eq!(c.pay(&other, &7, &50), 80);
    assert_eq!(f.balances(), (70, 80, 0));
    assert_eq!(token::Client::new(&f.env, &f.asset).balance(&other), 0);
    assert_eq!(c.bill(&7).paid, 80);
    assert_eq!(c.bill(&8).paid, 0);
    assert_eq!(c.try_pay(&f.donor, &7, &1), Err(Ok(RecoveryError::ExceedsRemaining)));
    assert_eq!(f.balances(), (70, 80, 0));
}

#[test]
fn rejected_transfers_leave_real_token_balances_and_progress_unchanged() {
    let f = Fixture::new();
    let c = f.client();
    c.open_bill(&1, &f.creditor, &150);
    c.pay(&f.donor, &1, &30);
    // 71 fits the outstanding 120, but the donor has only 70.
    assert_eq!(c.try_pay(&f.donor, &1, &71), Err(Ok(RecoveryError::TransferFailed)));
    for amount in [0, -7] {
        assert_eq!(c.try_pay(&f.donor, &1, &amount), Err(Ok(RecoveryError::InvalidAmount)));
    }
    assert_eq!(c.try_pay(&f.donor, &1, &121), Err(Ok(RecoveryError::ExceedsRemaining)));
    assert_eq!(c.try_pay(&f.creditor, &1, &5), Err(Ok(RecoveryError::SelfPayment)));
    assert_eq!(c.try_pay(&f.donor, &2, &4), Err(Ok(RecoveryError::UnknownBill)));
    assert_eq!(f.balances(), (70, 30, 0));
    assert_eq!(c.bill(&1).paid, 30);
}

#[test]
fn bill_terms_are_immutable_and_goals_must_be_positive() {
    let f = Fixture::new();
    let c = f.client();
    for goal in [0, -1] {
        assert_eq!(c.try_open_bill(&1, &f.creditor, &goal), Err(Ok(RecoveryError::InvalidGoal)));
    }
    assert_eq!(c.try_bill(&1), Err(Ok(RecoveryError::UnknownBill)));
    c.open_bill(&1, &f.creditor, &10);
    assert_eq!(c.try_open_bill(&1, &f.donor, &99), Err(Ok(RecoveryError::BillExists)));
    let bill = c.bill(&1);
    assert_eq!((bill.recipient, bill.goal, bill.paid), (f.creditor, 10, 0));
}

#[test]
fn only_the_admin_can_open_and_only_the_donor_can_spend() {
    let f = Fixture::new();
    let c = f.client();
    c.open_bill(&1, &f.creditor, &50);
    f.env.mock_auths(&[MockAuth {
        address: &f.donor,
        invoke: &MockAuthInvoke {
            contract: &f.contract,
            fn_name: "open_bill",
            args: (2u32, f.creditor.clone(), 10i128).into_val(&f.env),
            sub_invokes: &[],
        },
    }]);
    assert!(c.try_open_bill(&2, &f.creditor, &10).is_err());
    f.env.mock_auths(&[MockAuth {
        address: &f.creditor,
        invoke: &MockAuthInvoke {
            contract: &f.contract,
            fn_name: "pay",
            args: (f.donor.clone(), 1u32, 10i128).into_val(&f.env),
            sub_invokes: &[],
        },
    }]);
    assert!(c.try_pay(&f.donor, &1, &10).is_err());
    f.env.mock_auths(&[]);
    assert!(c.try_pay(&f.donor, &1, &10).is_err());
    assert_eq!(c.try_bill(&2), Err(Ok(RecoveryError::UnknownBill)));
    assert_eq!(c.bill(&1).paid, 0);
    assert_eq!(f.balances(), (100, 0, 0));
}
