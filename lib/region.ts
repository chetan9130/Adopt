// Launch-region settings. NEXT_PUBLIC_COUNTRY selects currency, distance and postal format.
export const country = process.env.NEXT_PUBLIC_COUNTRY || "United States";
export const india = country === "India";
export const distanceUnit = india ? "km" : "miles";
export const earthRadius = india ? 6371 : 3959;
export const currency = india ? "₹" : "$";
export const money = (cents: number) =>
  (cents / 100).toLocaleString(india ? "en-IN" : "en-US", {
    style: "currency",
    currency: india ? "INR" : "USD",
    maximumFractionDigits: cents % 100 ? 2 : 0,
  });
