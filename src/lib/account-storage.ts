export function getAccountStorageKey(key: string): string {
  if (typeof window === "undefined") {
    throw new Error("Account storage is only available in the browser.");
  }

  const accountId = localStorage.getItem("surprizo_account_id") || "guest";
  return `${key}:${encodeURIComponent(accountId)}`;
}
