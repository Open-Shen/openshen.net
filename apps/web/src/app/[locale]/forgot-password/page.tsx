import { ForgotForm } from "@/components/account/MailForms";
import { accountPage } from "@/components/account/page";

const page = accountPage("/forgot-password/", "forgot", "forgotLead", <ForgotForm />);
export const generateMetadata = page.generateMetadata;
export default page.Page;
