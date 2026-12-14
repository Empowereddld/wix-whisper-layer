# Mixam print orders

- Verify caller identity and the caller's protected admin role before any action; browser guards are not authorization.
- Return only credential-presence flags and a connection result, never values or token details.
- An order reaches Mixam only through `send` with the administrator's explicit confirmation, after an atomic claim from awaiting_review/failed; paid orders need the owner-set live payment method, otherwise only TEST_ORDER is sent.
- Sign-in, billing address and specification are read from Mixam before the claim, so a failed precondition never strands an order mid-send.
- A clear Mixam refusal becomes `failed` (safe to correct and resend); no clear answer becomes `needs_review` and is reconciled by external order reference, never resent blindly.
- Ledger writes go only through the service role with an expected-status guard; the status callback proves itself with the per-order key (and Mixam's signature once a signing secret is saved) and otherwise only prompts a status read from Mixam.
- Order rules live in `_shared/mixamPrint.ts` (pure, tested) and network access in `_shared/mixamClient.ts`; Mixam tokens last one hour and belong to one site, so account sign-in is preferred over a pasted token.
