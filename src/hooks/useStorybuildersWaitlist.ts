import { useState, useEffect, useCallback, useRef } from "react";
import { supabase } from "@/integrations/supabase/client";
import {
  getTierForPoints,
  getTierName,
  getTierColor,
  getNextTierThreshold,
  getProgressToNextTier,
  generateReferralLink,
} from "@/lib/waitlist-utils";

export interface Notification {
  id: string;
  type: "success" | "error" | "info" | "warning";
  message: string;
  timestamp: number;
}

export interface TierInfo {
  tier: number;
  name: string;
  color: string;
  nextTierThreshold: number | null;
  progressToNextTier: number;
}

export interface WaitlistState {
  joined: boolean;
  name: string;
  email: string;
  referralCode: string;
  /** Server-signed, expiring dashboard pass. The ONLY proof of ownership. */
  dashboardToken: string;
  /** Set when a repeat signup was told to check email for their dashboard link. */
  checkEmail?: boolean;
  inviteCount: number;
  totalCount: number;
  points: number;
  currentTier: number;
  queuePosition: number | null;
  emailVerified: boolean;
  badges: string[];

  shareCount: number;
  clickCount: number;
  socialClaims: { instagram: boolean; facebook: boolean; youtube: boolean };
  isSpeechProfessional: boolean;
  speechProfessionalVerified: boolean;
  role: string | null;
  roleOther: string | null;
  childAge: number | null;
  hopes: string[];
  hopesOther: string | null;
  hearAbout: string | null;
  profileCompleted: boolean;
  rewardsClaimed: Record<string, { claimed_at: string }>;
  loading: boolean;
  // True only after the first server refresh has completed (success or failure).
  // Use this to gate UI that branches on emailVerified/profileCompleted so we
  // don't render the wrong state from stale localStorage during hydration.
  statsHydrated: boolean;
  error: string | null;
  notifications: Notification[];
}

interface JoinWaitlistResponse {
  already_joined: boolean;
  referral_code: string;
  invite_count: number;
  points: number;
  current_tier: number;
  queue_position?: number;
  total_count: number;
}

const STORAGE_KEY = "sb_waitlist_state";
const REF_PARAM = "ref";
const REF_STORAGE_KEY = "sp_pending_ref";
const REF_TTL_DAYS = 30;

export function useStorybuildersWaitlist() {
  const [state, setState] = useState<WaitlistState>({
    joined: false,
    name: "",
    email: "",
    referralCode: "",
    dashboardToken: "",
    inviteCount: 0,
    totalCount: 0,
    points: 0,
    currentTier: 0,
    queuePosition: null,
    emailVerified: false,
    badges: [],

    shareCount: 0,
    clickCount: 0,
    socialClaims: { instagram: false, facebook: false, youtube: false },
    isSpeechProfessional: false,
    speechProfessionalVerified: false,
    role: null,
    roleOther: null,
    childAge: null,
    hopes: [],
    hopesOther: null,
    hearAbout: null,
    profileCompleted: false,
    rewardsClaimed: {},
    loading: false,
    statsHydrated: false,
    error: null,
    notifications: [],
  });

  const realtimeSubscriptionRef = useRef<ReturnType<typeof supabase.channel> | null>(null);

  // Initialize from localStorage and fetch fresh stats
  useEffect(() => {
    const initializeState = async () => {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        try {
          const parsed = JSON.parse(saved) as Partial<WaitlistState>;
          setState((s) => ({
            ...s,
            ...parsed,
            loading: true,
            notifications: [],
          }));

          if (parsed.dashboardToken) {
            try {
              await refreshStatsInternal(parsed.dashboardToken);
            } finally {
              setState((s) => ({ ...s, statsHydrated: true }));
            }
          } else {
            // Legacy state with only a referral code: a code is not proof of
            // ownership, so drop it and ask the member to use "Find my dashboard".
            localStorage.removeItem(STORAGE_KEY);
            setState((s) => ({
              ...s, joined: false, name: "", email: "", referralCode: "",
              dashboardToken: "", loading: false, statsHydrated: true,
            }));
          }
        } catch (err) {
          console.error("Failed to parse stored state:", err);
          setState((s) => ({ ...s, statsHydrated: true }));
        }
      } else {
        setState((s) => ({ ...s, statsHydrated: true }));
      }

      await fetchTotalCount();
    };

    initializeState();

    const channel = supabase.channel("storybuilders_waitlist_changes");
    channel
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "storybuilders_waitlist",
        },
        () => {
          fetchTotalCount();
        }
      )
      .subscribe();

    realtimeSubscriptionRef.current = channel;

    return () => {
      if (realtimeSubscriptionRef.current) {
        supabase.removeChannel(realtimeSubscriptionRef.current);
      }
    };
  }, []);

  // Per-user realtime + tab-focus sync.
  // If this user verifies their email (or earns points) on another device,
  // we want THIS device to update without a manual reload. We subscribe to
  // postgres_changes filtered by their referral_code, and also refetch
  // whenever the tab regains focus (safety net for dropped sockets / mobile
  // tab suspension). Uses a ref to refreshStatsInternal so we can declare
  // this effect before the function (avoids TDZ issues).
  const refreshStatsInternalRef = useRef<((code: string) => Promise<void>) | null>(null);
  const tokenRef = useRef("");
  tokenRef.current = state.dashboardToken;
  useEffect(() => {
    const code = state.referralCode;
    if (!code || !state.dashboardToken) return;

    const run = (_c: string) => {
      if (tokenRef.current) refreshStatsInternalRef.current?.(tokenRef.current);
    };

    const userChannel = supabase
      .channel(`storybuilders_waitlist_user_${code}`)
      .on(
        "postgres_changes",
        {
          event: "UPDATE",
          schema: "public",
          table: "storybuilders_waitlist",
          filter: `referral_code=eq.${code}`,
        },
        () => run(code)
      )
      .subscribe();

    const handleVisible = () => {
      if (document.visibilityState === "visible") run(code);
    };
    document.addEventListener("visibilitychange", handleVisible);
    window.addEventListener("focus", handleVisible);

    return () => {
      supabase.removeChannel(userChannel);
      document.removeEventListener("visibilitychange", handleVisible);
      window.removeEventListener("focus", handleVisible);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.referralCode, !!state.dashboardToken]);

  const getRefFromUrl = useCallback((): string | undefined => {
    if (typeof window === "undefined") return undefined;
    // 1. Prefer URL param if present (and persist it for later sessions)
    const params = new URLSearchParams(window.location.search);
    const fromUrl = params.get(REF_PARAM);
    if (fromUrl) {
      try {
        localStorage.setItem(
          REF_STORAGE_KEY,
          JSON.stringify({ code: fromUrl, ts: Date.now() })
        );
      } catch {}
      return fromUrl;
    }
    // 2. Fall back to persisted ref (cross-session / cross-device-after-login attribution)
    try {
      const saved = localStorage.getItem(REF_STORAGE_KEY);
      if (saved) {
        const { code, ts } = JSON.parse(saved) as { code: string; ts: number };
        const ageDays = (Date.now() - ts) / (1000 * 60 * 60 * 24);
        if (code && ageDays < REF_TTL_DAYS) return code;
        // expired
        localStorage.removeItem(REF_STORAGE_KEY);
      }
    } catch {}
    return undefined;
  }, []);

  // Capture ?ref= into localStorage on first load even if user doesn't sign up yet
  useEffect(() => {
    if (typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    const fromUrl = params.get(REF_PARAM);
    if (fromUrl) {
      try {
        localStorage.setItem(
          REF_STORAGE_KEY,
          JSON.stringify({ code: fromUrl, ts: Date.now() })
        );
      } catch {}
    }
  }, []);

  const fetchTotalCount = useCallback(async () => {
    try {
      const { data } = await supabase.rpc("get_storybuilders_waitlist_count");
      if (data !== null) {
        setState((s) => ({ ...s, totalCount: data }));
      }
    } catch (err) {
      console.error("Failed to fetch total count:", err);
    }
  }, []);

  const refreshStatsInternal = useCallback(async (dashboardToken: string) => {
    setState((s) => ({ ...s, loading: true }));
    try {
      // Use the public lookup edge function so this works for both
      // authenticated and unauthenticated visitors (RLS on the table only
      // allows admins to SELECT directly).
      const { data: lookup, error } = await supabase.functions.invoke(
        "lookup-storypros-by-ref",
        { body: { dashboard_token: dashboardToken } }
      );

      if (error || !lookup?.found || !lookup?.user) {
        // Expired or invalid pass: sign this device out of the dashboard.
        try { localStorage.removeItem(STORAGE_KEY); } catch {}
        setState((s) => ({
          ...s, joined: false, name: "", email: "", referralCode: "",
          dashboardToken: "", loading: false,
        }));
        return;
      }
      const newToken: string = lookup.dashboard_token || dashboardToken;

      const userData = lookup.user;
      const totalData = lookup.total_count;
      const queuePosition: number | null = lookup.queue_position ?? null;

      const ud = userData as any;
      const userPoints = ud.points || 0;
      const claims = (ud.social_claims as Record<string, unknown>) || {};

      // Detect a tier crossing vs the previous client state and trigger
      // the dispatcher inline so the unlock email feels instant instead of
      // waiting for the next cron tick. The Edge Function is idempotent
      // (guards on emailN_sent_at), so duplicate calls are safe.
      let crossedTier = false;
      // Detect a referral conversion (invite_count went up since last refresh)
      // so we can show a celebratory toast in the dashboard.
      let newReferrals = 0;
      setState((s) => {
        const newTier = getTierForPoints(userPoints);
        if (newTier > (s.currentTier || 0) && newTier >= 2 && ud.email_verified) {
          crossedTier = true;
        }
        const incomingInvites = ud.invite_count || 0;
        if (s.joined && incomingInvites > (s.inviteCount || 0)) {
          newReferrals = incomingInvites - (s.inviteCount || 0);
        }
        return {
          ...s,
          name: ud.name || s.name,
          email: ud.email || s.email,
          joined: true,
          referralCode: ud.referral_code || s.referralCode,
          dashboardToken: newToken,
          inviteCount: incomingInvites,
          totalCount: totalData || s.totalCount,
          queuePosition: queuePosition ?? s.queuePosition,
          points: userPoints,
          currentTier: newTier,
          emailVerified: !!ud.email_verified,
          shareCount: ud.share_count || 0,
          clickCount: ud.click_count || 0,
          socialClaims: {
            instagram: !!claims.instagram,
            facebook: !!claims.facebook,
            youtube: !!claims.youtube,
          },
          isSpeechProfessional: !!ud.is_speech_professional,
          speechProfessionalVerified: !!ud.speech_professional_verified,
          role: (ud.role as string | null) ?? null,
          roleOther: (ud.role_other as string | null) ?? null,
          childAge: (ud.child_age as number | null) ?? null,
          hopes: (ud.hopes as string[] | null) ?? [],
          hopesOther: (ud.hopes_other as string | null) ?? null,
          hearAbout: (ud.hear_about as string | null) ?? null,
          profileCompleted: !!ud.profile_completed_at,
          rewardsClaimed: (ud.rewards_claimed as Record<string, { claimed_at: string }>) || {},
          loading: false,
        };
      });

      // Keep localStorage in sync with the latest server snapshot so a fresh
      // page load (or returning from a backgrounded tab on mobile) shows the
      // current points/tier/invites immediately, before the network refresh
      // completes.
      try {
        const saved = localStorage.getItem(STORAGE_KEY);
        const prev = saved ? JSON.parse(saved) : {};
        localStorage.setItem(
          STORAGE_KEY,
          JSON.stringify({
            ...prev,
            joined: true,
            name: ud.name || prev.name,
            email: ud.email || prev.email,
            referralCode: ud.referral_code || prev.referralCode,
            dashboardToken: newToken,
            inviteCount: ud.invite_count || 0,
            points: userPoints,
            currentTier: getTierForPoints(userPoints),
            queuePosition: queuePosition ?? prev.queuePosition,
            role: (ud.role as string | null) ?? prev.role ?? null,
            roleOther: (ud.role_other as string | null) ?? prev.roleOther ?? null,
          })
        );
      } catch {}

      if (crossedTier) {
        // Fire-and-forget; don't block the UI on email delivery.
        supabase.functions
          .invoke("dispatch-tier-emails", { body: { referral_code: ud.referral_code } })
          .catch((e) => console.warn("Instant tier dispatch failed (will retry on cron):", e));
      }

      // Surface a celebration when someone uses your link. Dashboard listens
      // to `state.notifications`, but we also broadcast a window event so the
      // page can fire confetti without prop-drilling.
      if (newReferrals > 0) {
        addNotification(
          "success",
          newReferrals === 1
            ? `Someone just joined using your link! +25 pts`
            : `${newReferrals} people just joined using your link! +${newReferrals * 25} pts`
        );
        if (typeof window !== "undefined") {
          window.dispatchEvent(
            new CustomEvent("sp:referral-converted", { detail: { count: newReferrals } })
          );
        }
      }
    } catch (err) {
      console.error("Failed to refresh stats:", err);
      setState((s) => ({ ...s, loading: false }));
    }
  }, []);

  // Keep the ref pointing at the latest refreshStatsInternal so the
  // realtime/visibility effect (declared earlier) can call it without TDZ.
  useEffect(() => {
    refreshStatsInternalRef.current = refreshStatsInternal;
  }, [refreshStatsInternal]);

  const refreshStats = useCallback(async () => {
    if (state.dashboardToken) {
      await refreshStatsInternal(state.dashboardToken);
    }
  }, [state.dashboardToken, refreshStatsInternal]);

  const joinWaitlist = useCallback(
    async (
      name: string,
      email: string,
      opts?: { role?: string | null; roleOther?: string | null; newsletterConsent?: boolean }
    ): Promise<JoinWaitlistResponse | null> => {
      setState((s) => ({ ...s, loading: true, error: null }));
      try {
        const ref = getRefFromUrl();
        const role = opts?.role ?? null;
        const roleOther = opts?.roleOther ?? null;
        const { data, error } = await supabase.functions.invoke("storybuilders-signup", {
          body: { name, email, ref, role, role_other: roleOther, newsletter_consent: opts?.newsletterConsent === true },
        });

        if (error) throw new Error(error.message || "Failed to join");

        const result = data as JoinWaitlistResponse & { check_email?: boolean; dashboard_token?: string };

        if (result.already_joined || result.check_email) {
          // Never reveal an existing member's code or points on screen.
          setState((s) => ({
            ...s, loading: false, checkEmail: true,
            error: "Check your email for your verification or dashboard link. If it doesn't arrive, try again later.",
            totalCount: result.total_count || s.totalCount,
          }));
          return result;
        }

        const newState: Partial<WaitlistState> = {
          joined: true,
          name,
          email,
          referralCode: result.referral_code,
          dashboardToken: result.dashboard_token || "",
          inviteCount: result.invite_count,
          points: result.points || 0,
          currentTier: result.current_tier || getTierForPoints(result.points || 0),
          queuePosition: result.queue_position || null,
          totalCount: result.total_count,
          role: role,
          roleOther: roleOther,
          isSpeechProfessional: role === "speech_pro",
          loading: false,
        };


        setState((s) => ({ ...s, ...newState }));

        localStorage.setItem(
          STORAGE_KEY,
          JSON.stringify({
            joined: true,
            name,
            email,
            referralCode: result.referral_code,
            dashboardToken: result.dashboard_token || "",
            inviteCount: result.invite_count,
            points: newState.points,
            currentTier: newState.currentTier,
            queuePosition: newState.queuePosition,
            role,
            roleOther,
          })
        );

        addNotification("success", "Successfully joined the waitlist!");
        try { localStorage.removeItem(REF_STORAGE_KEY); } catch {}
        return result;
      } catch (err) {
        const errorMessage = err instanceof Error ? err.message : "Something went wrong";
        setState((s) => ({ ...s, loading: false, error: errorMessage }));
        addNotification("error", errorMessage);
        return null;
      }
    },
    [getRefFromUrl]
  );

  const updateProfile = useCallback(
    async (updates: {
      name?: string;
      isSpeechProfessional?: boolean;
      role?: string;
      roleOther?: string | null;
    }): Promise<{ success: boolean; error?: string }> => {
      if (!state.referralCode) {
        return { success: false, error: "Not on the waitlist yet." };
      }
      try {
        const { data, error } = await supabase.functions.invoke("update-waitlist-profile", {
          body: {
            dashboard_token: state.dashboardToken,
            name: updates.name,
            is_speech_professional: updates.isSpeechProfessional,
            role: updates.role,
            role_other: updates.roleOther,
          },
        });
        if (error) {
          const msg = error.message || "Could not update your details.";
          addNotification("error", msg);
          return { success: false, error: msg };
        }
        const errMsg = (data as any)?.error;
        if (errMsg) {
          addNotification("error", errMsg);
          return { success: false, error: errMsg };
        }
        const profile = (data as any)?.profile;
        if (profile) {
          setState((s) => ({
            ...s,
            name: profile.name ?? s.name,
            isSpeechProfessional: !!profile.is_speech_professional,
            speechProfessionalVerified: !!profile.speech_professional_verified,
            role: (profile.role as string | null) ?? s.role,
            roleOther: (profile.role_other as string | null) ?? null,
          }));
          // Keep localStorage in sync
          const saved = localStorage.getItem(STORAGE_KEY);
          if (saved) {
            try {
              const parsed = JSON.parse(saved);
              localStorage.setItem(
                STORAGE_KEY,
                JSON.stringify({
                  ...parsed,
                  name: profile.name ?? parsed.name,
                  role: profile.role ?? parsed.role ?? null,
                  roleOther: profile.role_other ?? null,
                })
              );
            } catch {}
          }
        }
        addNotification("success", "Saved!");
        return { success: true };
      } catch (err) {
        const msg = err instanceof Error ? err.message : "Could not update your details.";
        addNotification("error", msg);
        return { success: false, error: msg };
      }
    },
    [state.referralCode, state.dashboardToken]
  );

  const updateRole = useCallback(
    async (role: string, roleOther: string | null): Promise<{ success: boolean; error?: string }> => {
      return updateProfile({ role, roleOther });
    },
    [updateProfile]
  );

  // Submits the dashboard "Complete your profile" card.
  // Awards the one-time +10 profile bonus on the server when this transitions
  // the row's profile_completed_at from null → set.
  const completeProfile = useCallback(
    async (input: {
      childAge: number;
      hopes: string[];
      hopesOther: string | null;
      hearAbout: string;
    }): Promise<{ success: boolean; error?: string }> => {
      if (!state.referralCode) {
        return { success: false, error: "Not on the waitlist yet." };
      }
      try {
        const { data, error } = await supabase.functions.invoke("update-waitlist-profile", {
          body: {
            dashboard_token: state.dashboardToken,
            child_age: input.childAge,
            hopes: input.hopes,
            hopes_other: input.hopesOther,
            hear_about: input.hearAbout,
            complete_profile: true,
          },
        });
        if (error) {
          const msg = error.message || "Could not save your profile.";
          addNotification("error", msg);
          return { success: false, error: msg };
        }
        const errMsg = (data as any)?.error;
        if (errMsg) {
          addNotification("error", errMsg);
          return { success: false, error: errMsg };
        }
        await refreshStatsInternal(state.dashboardToken);
        const bonus = data?.profile_completion?.points_awarded;
        addNotification("success", bonus > 0 ? `Profile complete! +${bonus} points` : "Profile complete!");
        return { success: true };
      } catch (err) {
        const msg = err instanceof Error ? err.message : "Could not save your profile.";
        addNotification("error", msg);
        return { success: false, error: msg };
      }
    },
    [state.referralCode, state.dashboardToken, refreshStatsInternal]
  );

  const trackShare = useCallback(
    async (platform: string): Promise<boolean> => {
      if (!state.dashboardToken) {
        addNotification("error", "You must join the waitlist first");
        return false;
      }
      try {
        const { data, error } = await supabase.functions.invoke("track-share", {
          body: { dashboard_token: state.dashboardToken, platform },
        });
        if (error) throw error;

        if (data?.capped) {
          addNotification("info", "Daily share cap reached. Come back tomorrow!");
        } else if (data?.points_awarded > 0) {
          addNotification("success", `Shared on ${platform}! +${data.points_awarded} pts`);
          await refreshStatsInternal(state.dashboardToken);
        }
        return true;
      } catch (err) {
        console.error("Failed to track share:", err);
        return false;
      }
    },
    [state.referralCode, state.dashboardToken, refreshStatsInternal]
  );

  const trackClick = useCallback(async (): Promise<boolean> => {
    if (!state.referralCode) return false;
    try {
      await supabase.functions.invoke("track-referral-click", {
        body: { referral_code: state.referralCode },
      });
      return true;
    } catch (err) {
      console.error("Failed to track click:", err);
      return false;
    }
  }, [state.referralCode, state.dashboardToken]);

  const claimSocialFollow = useCallback(
    async (platform: "instagram" | "facebook" | "youtube"): Promise<boolean> => {
      if (!state.referralCode) {
        addNotification("error", "You must join the waitlist first");
        return false;
      }
      if (state.socialClaims[platform]) {
        addNotification("info", `Already claimed ${platform}!`);
        return false;
      }
      try {
        const { data, error } = await supabase.functions.invoke("claim-social-follow", {
          body: { dashboard_token: state.dashboardToken, platform },
        });
        if (error) throw error;
        if (data?.success && !data?.already_claimed) {
          addNotification("success", `+${data.points_awarded} pts for following on ${platform}!`);
          await refreshStatsInternal(state.dashboardToken);
          return true;
        }
        if (data?.already_claimed) {
          addNotification("info", `Already claimed ${platform}!`);
        }
        return false;
      } catch (err) {
        console.error("Failed to claim follow:", err);
        addNotification("error", "Could not claim points. Try again.");
        return false;
      }
    },
    [state.referralCode, state.dashboardToken, state.socialClaims, refreshStatsInternal]
  );

  // Downloadable tier rewards. The file is private; the server checks
  // eligibility and returns a short-lived link each time.
  const DOWNLOAD_REWARDS = new Set(["tier_2_ef_guide"]);
  const openRewardDownload = async (rewardId: string) => {
    if (!DOWNLOAD_REWARDS.has(rewardId)) return;
    const win = window.open("about:blank", "_blank");
    try {
      const { data } = await supabase.functions.invoke("storypros-member-action", {
        body: { dashboard_token: state.dashboardToken, action: "reward_download", reward_id: rewardId },
      });
      if (data?.url) {
        if (win) win.location.href = data.url; else window.location.href = data.url;
      } else {
        win?.close();
        addNotification("error", data?.message || "Could not open the download. Try again.");
      }
    } catch {
      win?.close();
      addNotification("error", "Could not open the download. Try again.");
    }
  };

  const claimReward = useCallback(
    async (rewardId: string): Promise<boolean> => {
      if (!state.referralCode) {
        addNotification("error", "Join the waitlist first");
        return false;
      }
      if (!state.emailVerified) {
        addNotification("error", "Verify your email before claiming rewards");
        return false;
      }
      if (state.rewardsClaimed[rewardId]) {
        // Re-trigger the side effect (e.g. re-download) without DB write
        await openRewardDownload(rewardId);
        addNotification("info", "Already claimed");
        return true;
      }
      try {
        const { data, error } = await supabase.functions.invoke("storypros-member-action", {
          body: { dashboard_token: state.dashboardToken, action: "claim_reward", reward_id: rewardId },
        });
        if (error) throw error;
        const row = data as any;
        if (!row?.success) {
          addNotification("error", row?.message || "Could not claim reward");
          return false;
        }
        // Optimistic local update
        setState((s) => ({
          ...s,
          rewardsClaimed: {
            ...s.rewardsClaimed,
            [rewardId]: { claimed_at: row.claimed_at || new Date().toISOString() },
          },
        }));
        // Trigger side effect (download)
        await openRewardDownload(rewardId);
        addNotification("success", "Reward claimed!");
        await refreshStatsInternal(state.dashboardToken);
        return true;
      } catch (err) {
        console.error("Failed to claim reward:", err);
        addNotification("error", "Could not claim reward");
        return false;
      }
    },
    [state.referralCode, state.dashboardToken, state.emailVerified, state.rewardsClaimed, refreshStatsInternal]
  );

  const resendVerification = useCallback(async (): Promise<boolean> => {
    if (!state.referralCode) {
      addNotification("error", "You must join the waitlist first");
      return false;
    }
    try {
      const { data, error } = await supabase.functions.invoke("resend-verification-waitlist", {
        body: { dashboard_token: state.dashboardToken },
      });
      if (error) throw error;
      if ((data as any)?.already_verified) {
        addNotification("info", "Your email is already verified");
        return true;
      }
      addNotification("success", "Verification email sent! Check your inbox.");
      return true;
    } catch (err: any) {
      const msg = err?.message?.includes("429") || err?.context?.status === 429
        ? "Please wait a moment before requesting another email"
        : "Could not send verification email. Try again shortly.";
      addNotification("error", msg);
      return false;
    }
  }, [state.referralCode, state.dashboardToken]);

  const submitSuggestion = useCallback(
    async (text: string, category: string): Promise<{ success: boolean; message: string }> => {
      if (!state.referralCode) {
        return { success: false, message: "Join the waitlist first" };
      }
      const { data, error } = await supabase.functions.invoke("storypros-member-action", {
        body: { dashboard_token: state.dashboardToken, action: "submit_suggestion", text, category },
      });
      if (error) {
        addNotification("error", "Could not submit suggestion");
        return { success: false, message: error.message };
      }
      const row = data as any;
      if (!row?.success) {
        addNotification("error", row?.message || "Could not submit");
        return { success: false, message: row?.message || "Failed" };
      }
      addNotification("success", "Suggestion submitted!");
      if (state.referralCode) await refreshStatsInternal(state.dashboardToken);
      return { success: true, message: "Submitted" };
    },
    [state.referralCode, state.dashboardToken, refreshStatsInternal]
  );

  const voteSuggestion = useCallback(
    async (suggestionId: string): Promise<{ success: boolean; message: string }> => {
      if (!state.referralCode) {
        return { success: false, message: "Join the waitlist first" };
      }
      const { data, error } = await supabase.functions.invoke("storypros-member-action", {
        body: { dashboard_token: state.dashboardToken, action: "vote_suggestion", suggestion_id: suggestionId },
      });
      if (error) {
        addNotification("error", "Could not register vote");
        return { success: false, message: error.message };
      }
      const row = data as any;
      if (!row?.success) {
        addNotification("info", row?.message || "Already voted");
        return { success: false, message: row?.message || "Failed" };
      }
      addNotification("success", "Vote recorded");
      return { success: true, message: "Voted" };
    },
    [state.referralCode, state.dashboardToken]
  );

  const fetchLeaderboard = useCallback(async (limit = 10) => {
    try {
      const { data, error } = await supabase
        .from("storybuilders_waitlist")
        .select("email, name, invite_count, referral_code")
        .is("deleted_at", null)
        .order("invite_count", { ascending: false })
        .limit(limit);

      if (error) throw error;

      return (data || []).map((d) => ({
        email: d.email,
        name: d.name,
        points: (d as any).points || 0,
        current_tier: getTierForPoints((d as any).points || 0),
        invite_count: d.invite_count,
      }));
    } catch (err) {
      console.error("Failed to fetch leaderboard:", err);
      return [];
    }
  }, []);

  const fetchActivityFeed = useCallback(async (limit = 20) => {
    try {
      const { data, error } = await supabase
        .from("storybuilders_waitlist")
        .select("id, name, created_at")
        .is("deleted_at", null)
        .order("created_at", { ascending: false })
        .limit(limit);

      if (error) throw error;

      return (data || []).map((d) => ({
        id: d.id,
        user_name: d.name,
        event_type: "joined",
        points_awarded: 10,
        created_at: d.created_at,
      }));
    } catch (err) {
      console.error("Failed to fetch activity feed:", err);
      return [];
    }
  }, []);

  const dismissNotification = useCallback((id: string) => {
    setState((s) => ({
      ...s,
      notifications: s.notifications.filter((n) => n.id !== id),
    }));
  }, []);

  const addNotification = useCallback(
    (type: Notification["type"], message: string) => {
      const id = Math.random().toString(36).substring(7);
      const notification: Notification = { id, type, message, timestamp: Date.now() };

      setState((s) => ({
        ...s,
        notifications: [...s.notifications, notification],
      }));

      setTimeout(() => {
        dismissNotification(id);
      }, 5000);
    },
    [dismissNotification]
  );

  const referralLink = state.referralCode ? generateReferralLink(state.referralCode) : "";

  const tierInfo = useCallback((): TierInfo => {
    const tier = getTierForPoints(state.points);
    const nextThreshold = getNextTierThreshold(tier);

    return {
      tier,
      name: getTierName(tier),
      color: getTierColor(tier),
      nextTierThreshold: nextThreshold,
      progressToNextTier: getProgressToNextTier(state.points, tier),
    };
  }, [state.points]);

  const autoJoinFromAuth = useCallback(
    async (user: { id: string; email: string }, profile: { first_name: string }) => {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        try {
          const parsed = JSON.parse(saved) as Partial<WaitlistState>;
          if (parsed.referralCode) return;
        } catch (err) {
          console.error("Failed to parse stored state:", err);
        }
      }
      const result = await joinWaitlist(profile.first_name, user.email);
      return result;
    },
    [joinWaitlist]
  );

  const linkAuthAccount = useCallback(
    async (userId: string, email: string): Promise<boolean> => {
      try {
        const { data: existing } = await supabase
          .from("storybuilders_waitlist")
          .select("id")
          .eq("email", email.toLowerCase().trim())
          .is("deleted_at", null)
          .maybeSingle();

        if (!existing) {
          addNotification("error", "No waitlist entry found for this email");
          return false;
        }

        addNotification("success", "Account linked successfully!");
        return true;
      } catch (err) {
        console.error("Error linking auth account:", err);
        addNotification("error", "An error occurred while linking your account");
        return false;
      }
    },
    []
  );

  // Clear the local session so a different person on the same browser can sign up
  const signOut = useCallback(() => {
    try {
      localStorage.removeItem(STORAGE_KEY);
    } catch {}
    setState({
      joined: false,
      name: "",
      email: "",
      referralCode: "",
      dashboardToken: "",
      inviteCount: 0,
      totalCount: state.totalCount,
      points: 0,
      currentTier: 0,
      queuePosition: null,
      emailVerified: false,
      badges: [],
      shareCount: 0,
      clickCount: 0,
      socialClaims: { instagram: false, facebook: false, youtube: false },
      isSpeechProfessional: false,
      speechProfessionalVerified: false,
      role: null,
      roleOther: null,
      childAge: null,
      hopes: [],
      hopesOther: null,
      hearAbout: null,
      profileCompleted: false,
      rewardsClaimed: {},
      loading: false,
      statsHydrated: true,
      error: null,
      notifications: [],
    });
  }, [state.totalCount]);

  return {
    ...state,
    joinWaitlist,
    refreshStats,
    trackShare,
    trackClick,
    claimSocialFollow,
    claimReward,
    resendVerification,
    submitSuggestion,
    voteSuggestion,
    fetchLeaderboard,
    fetchActivityFeed,
    dismissNotification,
    referralLink,
    tierInfo,
    autoJoinFromAuth,
    linkAuthAccount,
    updateProfile,
    updateRole,
    completeProfile,
    signOut,
  };
}
