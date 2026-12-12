import { accountPage } from "@/components/account/page";

// ponytail: a plain landing until the game's hand-back contract is known.
const page = accountPage("/login/game/done/", "gameDone", "gameDoneLead", null);
export const generateMetadata = page.generateMetadata;
export default page.Page;
