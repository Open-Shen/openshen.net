import { GameLogin } from "@/components/account/MailForms";
import { accountPage } from "@/components/account/page";

const page = accountPage("/login/game/", "game", "gameLead", <GameLogin />);
export const generateMetadata = page.generateMetadata;
export default page.Page;
