/** Market stock: items and their prices. */
export type Stock = { id: string; price: number }[]

/** A stock list plus a few extra lines. */
export const with_ = (stock: Stock, ...extra: Stock): Stock => [...stock, ...extra]
