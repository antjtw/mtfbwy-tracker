"use client";

import { createContext, useContext } from "react";

/**
 * While the GM holds the Focus, a Hero can only use trigger moves. The sheet puts the reason here and every control that needs the
 * Hero's own Focus turns itself off and says why. Null means nothing is locked.
 */
export const ActionLock = createContext<string | null>(null);
export const useActionLock = () => useContext(ActionLock);

export const FOCUS_LOCK = "The GM has the Focus, so only trigger moves for now. Take the Focus to do this.";

/** An ability's text names it a trigger move (or offers one), which stays open when the GM has the Focus */
export const isTriggerMove = (text: string) => /trigger move/i.test(text);
