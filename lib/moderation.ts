export type ListingDecision =
  | "approve"
  | "request_changes"
  | "decline"
  | "suspend"
  | "archive"
  | "feature"
  | "unfeature"
  | "deadline";

export const ALLOWED_LISTING_DECISIONS: Record<
  Exclude<ListingDecision, "feature" | "unfeature" | "deadline">,
  readonly string[]
> = {
  approve: ["pending", "changes_requested", "declined", "suspended"],
  request_changes: ["pending", "available", "declined"],
  decline: ["pending", "changes_requested"],
  suspend: ["pending", "available", "hold", "changes_requested"],
  archive: ["available", "declined", "changes_requested", "suspended", "draft"],
};

export function canApplyListingDecision(
  status: string,
  decision: Exclude<ListingDecision, "feature" | "unfeature" | "deadline">,
): boolean {
  return ALLOWED_LISTING_DECISIONS[decision].includes(status);
}
