// One place for the public name, so it can be changed without a code edit.
// Set NEXT_PUBLIC_GAME_NAME in Vercel (and redeploy) to switch. Default is the current name.
export const DEFAULT_NAME = "MTFBWY";
export const GAME_NAME = (process.env.NEXT_PUBLIC_GAME_NAME || DEFAULT_NAME).trim();
export const IS_DEFAULT_NAME = GAME_NAME === DEFAULT_NAME;

export const SHORT_DISCLAIMER = `${GAME_NAME} is an unofficial, free, fan-made tabletop role-playing game. It is not affiliated with, endorsed by or sponsored by Lucasfilm Ltd., Disney or any rights holder.`;

export const LONG_DISCLAIMER = `${GAME_NAME} is an unofficial, free, fan-made tabletop role-playing game created out of love for Star Wars. It is not affiliated with, endorsed by or sponsored by Lucasfilm Ltd., The Walt Disney Company or any of their licensors. Star Wars and all related names, characters, places and settings are trademarks and copyrights of their respective owners and are used here without claim of ownership. No profit is made from this project, and nothing in it is for sale. The rules, original characters, and original text are the work of the ${GAME_NAME} team.`;
