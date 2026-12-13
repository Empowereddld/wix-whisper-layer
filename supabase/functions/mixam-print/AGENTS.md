# Mixam print setup

- Verify caller identity and check the caller's protected admin role before reading configuration or orders; browser guards are not authorization.
- Return only credential-presence flags, never values or derived token information, because the administrator page needs setup status only.
- Keep submission unavailable until the official API contract, physical-product checkout, approved print files/specifications and test order are verified; existing digital purchases and retailer links are not print orders.
- Write print-order ledger entries only through trusted fulfillment processing with a unique source-order key; uncertain provider outcomes require reconciliation, not blind resubmission.