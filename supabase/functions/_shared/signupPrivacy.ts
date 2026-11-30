// Respond before membership-dependent work, so its duration never affects HTTP.
export const signupReceipt = () => ({ already_joined: false, check_email: true });

export function acceptSignup(schedule: (task: Promise<unknown>) => void, work: () => Promise<unknown>) {
  schedule(Promise.resolve().then(work).catch(() => {
    console.error("Signup background processing failed");
  }));
  return signupReceipt();
}