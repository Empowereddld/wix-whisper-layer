// Never log provider messages, response bodies or arbitrary error properties:
// they can contain recipient details even when the log prefix does not.
export function emailFailureDiagnostic(error: unknown) {
  const knownNames = new Set(["FunctionsHttpError", "FunctionsRelayError", "FunctionsFetchError", "TypeError", "AbortError"]);
  const name = error && typeof error === "object" && "name" in error ? error.name : undefined;
  const context = error && typeof error === "object" && "context" in error ? error.context : undefined;
  const status = context instanceof Response ? context.status : undefined;
  return {
    category: typeof name === "string" && knownNames.has(name) ? name : "EmailSendError",
    ...(status !== undefined ? { status } : {}),
  };
}