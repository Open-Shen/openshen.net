import { LoginForm } from "@/components/account/LoginForm";
import { accountPage } from "@/components/account/page";

const page = accountPage("/login/", "signIn", "signInLead", <LoginForm />);
export const generateMetadata = page.generateMetadata;
export default page.Page;
