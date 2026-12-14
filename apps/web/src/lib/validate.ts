// Field rules of the admin forms. Each returns the error text, or null. The API checks the same rules.

export function teamNameError(value: string): string | null {
  const n = value.trim().length;
  return n < 2 || n > 50 ? "Team name must be 2–50 characters." : null;
}

export function teamDescriptionError(value: string): string | null {
  return value.trim().length > 200 ? "Description must be 200 characters or fewer." : null;
}
