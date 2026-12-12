import { GameLogin } from "@/components/account/GameLogin";
import { accountPage } from "@/components/account/page";

const page = accountPage("/game-login/", "game", "gameLead", <GameLogin />);
export const generateMetadata = page.generateMetadata;
export default page.Page;
