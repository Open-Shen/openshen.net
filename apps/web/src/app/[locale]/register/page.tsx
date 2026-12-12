import { RegisterForm } from "@/components/account/RegisterForm";
import { accountPage } from "@/components/account/page";

const page = accountPage("/register/", "register", "registerLead", <RegisterForm />);
export const generateMetadata = page.generateMetadata;
export default page.Page;
