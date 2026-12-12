import { RedeemForm } from "@/components/account/MailForms";
import { accountPage } from "@/components/account/page";

const page = accountPage("/reset-password/", "reset", "resetLead", <RedeemForm kind="reset" />);
export const generateMetadata = page.generateMetadata;
export default page.Page;
