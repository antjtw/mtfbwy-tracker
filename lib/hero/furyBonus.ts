/** The Fury damage amount a Fury resource's note gives ("+3 Fury damage" is 3). One sum for the Bonuses list and the damage roll. */
export const furyAmount = (fury: { note?: string } | undefined | null): number => Number((fury?.note ?? "").match(/\d+/)?.[0] ?? 0);
