import { RedeemForm } from "@/components/account/MailForms";
import { accountPage } from "@/components/account/page";

const page = accountPage("/change-email/", "changeEmail", "changeEmailLead", <RedeemForm kind="change" />);
export const generateMetadata = page.generateMetadata;
export default page.Page;
