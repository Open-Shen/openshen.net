import { RedeemForm } from "@/components/account/MailForms";
import { accountPage } from "@/components/account/page";

const page = accountPage("/verify-email/", "verify", "verifyLead", <RedeemForm kind="verify" />);
export const generateMetadata = page.generateMetadata;
export default page.Page;
