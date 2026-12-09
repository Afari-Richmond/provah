// Error messages thrown straight from Postgres/PostgREST (constraint
// violations, RLS denials, missing relations/columns) leak internal schema
// details — table names, column names, constraint names — if surfaced
// directly to the client. Hand-authored validation messages elsewhere in
// the app don't match these patterns and pass through unchanged.
const RAW_DB_MESSAGE_PATTERNS = [
  /duplicate key value violates/i,
  /violates (?:foreign key|check|not-null|unique) constraint/i,
  /null value in column/i,
  /relation ".*" does not exist/i,
  /column ".*" (?:does not exist|of relation)/i,
  /permission denied for/i,
  /new row violates row-level security/i,
  /invalid input syntax for type/i,
];

export function safeErrorMessage(
  message: string,
  fallback = "Something went wrong. Please try again.",
): string {
  if (RAW_DB_MESSAGE_PATTERNS.some((pattern) => pattern.test(message))) return fallback;
  return message;
}
