-- Before staging the closure, run on the intended project using its existing SQL console.
-- Reads PostgreSQL catalog metadata only. Empty output means every check passed.
-- Compare the provider's migration history and pending list separately.
WITH required_columns(rel, col) AS (
  VALUES ('storybuilders_waitlist','verified_at'), ('storybuilders_waitlist','created_at'),
    ('storybuilders_waitlist','email_verified'), ('storybuilders_waitlist','founder_slot_number'),
    ('storybuilders_waitlist','points'), ('storybuilders_waitlist','rewards_claimed'),
    ('storybuilders_waitlist','profile_completed_at'), ('waitlist_verification_tokens','used_at'),
    ('referral_awards','professional_bonus_multiplier'), ('referral_awards','professional_bonus_points'),
    ('referral_awards','professional_bonus_awarded_at'), ('waitlist_suggestions','description')
), private_routines(signature) AS (
  VALUES ('award_referral_for_member(uuid)'), ('verify_waitlist_and_award(uuid,integer)'),
    ('verify_waitlist_email(text)'), ('get_waitlist_by_referral(text)'),
    ('record_share(text,text,integer,integer,integer)'), ('record_referral_click(text,text,integer,integer)'),
    ('assign_founder_slot(uuid,integer)'), ('claim_public_email_limits(jsonb)')
), routines AS (
  SELECT signature, to_regprocedure('public.' || signature) AS oid FROM private_routines
)
SELECT 'Missing column ' || rel || '.' || col AS issue
FROM required_columns WHERE NOT EXISTS (
  SELECT 1 FROM pg_attribute WHERE attrelid = to_regclass('public.' || rel)
  AND attname = col AND attnum > 0 AND NOT attisdropped
)
UNION ALL SELECT 'Missing function ' || signature FROM routines WHERE oid IS NULL
UNION ALL SELECT 'Client role can call ' || signature FROM routines
  WHERE has_function_privilege('anon',oid,'EXECUTE') OR has_function_privilege('authenticated',oid,'EXECUTE')
UNION ALL SELECT 'Client role can insert founding members' WHERE
  has_table_privilege('anon',to_regclass('public.storybuilders_waitlist'),'INSERT') OR
  has_table_privilege('authenticated',to_regclass('public.storybuilders_waitlist'),'INSERT')
UNION ALL SELECT 'Founding member row security is disabled' WHERE EXISTS (
  SELECT 1 FROM pg_class WHERE oid = to_regclass('public.storybuilders_waitlist') AND NOT relrowsecurity
)
UNION ALL SELECT 'Backend cannot claim launch signup rate limits' FROM routines
  WHERE signature = 'claim_public_email_limits(jsonb)' AND NOT has_function_privilege('service_role',oid,'EXECUTE')
ORDER BY 1;
