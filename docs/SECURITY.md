# Security Checklist

Before production:

- [ ] Independent audit
- [ ] Full fuzzing campaign
- [ ] Invariant tests for accounting
- [ ] Check every external call
- [ ] Test malicious ERC-721 receivers
- [ ] Test malicious ERC-20 tokens
- [ ] Test fee/royalty rounding
- [ ] Test expired orders
- [ ] Test stale approvals
- [ ] Test ownership changes after listing
- [ ] Test auction bid refunds
- [ ] Test reentrancy on settlement and withdrawals
- [ ] Replace simple admin key with a multisig
- [ ] Consider timelocked configuration changes
- [ ] Verify all deployment addresses
- [ ] Monitor events in production
- [ ] Rate-limit backend APIs
- [ ] Validate all backend input
- [ ] Protect database credentials
- [ ] Never expose private keys to frontend/backend clients
