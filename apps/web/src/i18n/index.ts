import ar from "./messages/ar";
import en, { type Messages } from "./messages/en";
import ru from "./messages/ru";
import zhHans from "./messages/zh-hans";
import type { Locale } from "./locales";

export type { Messages };
export { fmt, formatDate, formatSize, rich } from "./format";

const dictionaries: Record<Locale, Messages> = { en, "zh-hans": zhHans, ru, ar };

/** Server-side only: every dictionary is imported here. Client components get theirs from context. */
export function getMessages(locale: Locale): Messages {
    return dictionaries[locale];
}
