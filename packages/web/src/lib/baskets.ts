// Baskets are the client archetypes (Archetype Table v1): design inputs for
// the model portfolios, answering "who is each model portfolio for?". Each
// is defined on time horizon, risk capacity, primary goal and liquidity
// needs. `profile` is the core risk profile (model portfolio) serving the
// archetype. They come from core (GET /v1/baskets) with the clients
// (lib/clients.ts).

export interface Basket {
  id: string;
  code: string;
  name: string;
  horizon: string;
  riskCapacity: string;
  goal: string;
  liquidity: string;
  profile: string | null;
  /** Who it is for, in a sentence, for the basket page. */
  who: string;
}

/** The archetypes in table order, once the book has loaded. */
export let BASKETS: Basket[] = [];

export const setBaskets = (b: Basket[]) => {
  BASKETS = b;
};

export const basketById = (id: string | undefined) => BASKETS.find((b) => b.id === id) ?? null;
export const basketLabel = (b: Basket) => `${b.code} · ${b.name}`;
