import de from "./messages/de";
import en, { type Messages } from "./messages/en";
import es from "./messages/es";
import fr from "./messages/fr";
import id from "./messages/id";
import it from "./messages/it";
import ja from "./messages/ja";
import ko from "./messages/ko";
import pt from "./messages/pt";
import ru from "./messages/ru";
import th from "./messages/th";
import tr from "./messages/tr";
import vi from "./messages/vi";
import zhHans from "./messages/zh-hans";
import zhHant from "./messages/zh-hant";
import type { Locale } from "./locales";

export type { Messages };
export { fmt, formatDate, formatSize, rich } from "./format";

const dictionaries: Record<Locale, Messages> = {
    en,
    "zh-hans": zhHans,
    "zh-hant": zhHant,
    ja,
    ko,
    es,
    fr,
    ru,
    th,
    vi,
    de,
    id,
    pt,
    tr,
    it,
};

/** Server-side only: every dictionary is imported here. Client components get theirs from context. */
export function getMessages(locale: Locale): Messages {
    return dictionaries[locale];
}
