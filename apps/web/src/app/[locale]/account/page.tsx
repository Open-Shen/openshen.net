import { AccountView } from "@/components/account/AccountView";
import { accountPage } from "@/components/account/page";

const page = accountPage("/account/", "account", "accountLead", <AccountView />);
export const generateMetadata = page.generateMetadata;
export default page.Page;
