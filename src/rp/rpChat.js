// @ts-check
// BUNNYFALL RP tab: lets the Roleplay tab of the Escape menu (ui/rp/roleplayPane.js) send a line through the chat box's
// own send (so every button does exactly what its chat command does) and open the chat drawer on a tab, without
// knowing where the chat box lives. ui/chatPanel.js binds its API here when the chat box is made (online only).

/** @type {{ run?: (line: string) => unknown, showDrawer?: (tab: string) => void, open?: () => unknown } | null} */
let chat = null;

/** @template T @param {T} api @returns {T} */
export function bindRpChat(api) { chat = /** @type {any} */ (api); return api; }

/** True once the chat box is up (that is, while playing online). */
export const rpChatReady = () => typeof chat?.run === 'function';

/** Sends a chat line (usually a /command) as if typed in the chat box. */
export const rpRun = (/** @type {string} */ line) => { if (!rpChatReady()) return false; chat?.run?.(line); return true; };

/** Opens the chat box, so the answer to a command shows. */
export const rpOpenChat = () => { if (!chat?.open) return false; chat.open(); return true; };

/** Opens the chat drawer on one of its tabs: online, friends, party (or letters). */
export const rpDrawer = (/** @type {string} */ tab) => { if (!chat?.showDrawer) return false; chat.showDrawer(tab); return true; };

// BUNNYFALL DM tab: one extra tab in the chat box with a pane of its own (rp/storyteller/dmPanel.js), shown beside the
// chat tabs while `shown()` holds. While its view is open the chat input stays, and `shape` turns what is typed into
// the line to send (a /command), or null to send nothing. Its `css` is added to the chat box's own sheet (token rules
// only, docs/UI.md).
/**
 * @typedef {{ id: string, label: string, hint: string, shown: () => boolean, mount: (pane: HTMLElement, api: any) => void,
 *   paint?: () => void, shape: (text: string) => string | null, input: () => { placeholder: string, maxLength: number, disabled: boolean },
 *   css?: string }} ChatExtraTab
 */
/** @type {ChatExtraTab | null} */
let extraTab = null;
/** @param {ChatExtraTab | null} tab */
export const setChatExtraTab = (tab) => { extraTab = tab; };
export const chatExtraTab = () => extraTab;
