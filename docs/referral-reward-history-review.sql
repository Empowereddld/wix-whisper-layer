-- Read-only review. NULL amounts are legacy imports, not proof of abuse.
-- No balances or claimed rewards are changed. IDs are for administrator lookup.
SELECT a.referred_id, a.referrer_id, a.created_at, a.points_awarded,
       m.is_speech_professional, m.speech_professional_verified,
       CASE WHEN a.points_awarded IS NULL THEN 'legacy_amount_unknown'
            ELSE 'no_prior_approval_evidence' END AS review_reason
FROM public.referral_awards a
JOIN public.storybuilders_waitlist m ON m.id = a.referred_id
WHERE a.professional_bonus_points IS NULL
  AND (a.points_awarded IS NULL OR (m.is_speech_professional AND a.points_awarded > 0
       AND NOT EXISTS (SELECT 1 FROM public.audit_logs l
                       WHERE l.action LIKE 'slp.approve waitlist_id=' || m.id::text || '%'
                         AND l.created_at <= a.created_at)))
ORDER BY a.created_at;