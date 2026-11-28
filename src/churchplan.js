/**
 * churchplan.js — the Sunday Forward church plan's Stripe prices.
 *
 * Monthly is STRIPE_PRICE_ID. Yearly is STRIPE_ANNUAL_PRICE_ID if set, otherwise the active yearly
 * price on the same Stripe product (preferring $1,490). Looked up from Stripe and cached for an hour.
 */
let cache = null;

const productId = (p) => (p && typeof p === "object" ? p.id : p) || null;

export async function churchPlan(stripe) {
  if (cache && Date.now() - cache.at < 3600e3) return cache;
  const monthly = process.env.STRIPE_PRICE_ID || null;
  let product = null;
  let yearly = process.env.STRIPE_ANNUAL_PRICE_ID || null;
  if (stripe && monthly) {
    product = productId((await stripe.prices.retrieve(monthly)).product);
    if (!yearly && product) {
      const list = await stripe.prices.list({ product, active: true, type: "recurring", limit: 50 });
      const ys = list.data.filter((p) => p.recurring && p.recurring.interval === "year");
      yearly = (ys.find((p) => p.unit_amount === 149000) || ys[0] || {}).id || null;
    }
  }
  cache = { at: Date.now(), monthly, yearly, product };
  return cache;
}

/** True for a Stripe price that belongs to the church plan (monthly or yearly), never a donation. */
export function isChurchPlanPrice(plan, price) {
  if (!price) return false;
  if (price.id === plan.monthly || (plan.yearly && price.id === plan.yearly)) return true;
  return !!plan.product && productId(price.product) === plan.product;
}
