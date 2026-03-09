import { requireAuth } from "@/lib/auth-utils";
import {caller} from "@/trpc/server";
import { LogoutButton } from "./logout"
const Page = async () => {
   await requireAuth();
    const data=await caller.getUsers();
  return (
    <div className="flex min-h-screen items-center justify-center flex-col gap y-6">
      protected server components
      <div> {JSON.stringify(data,null,2)}
        </div>
       <LogoutButton/>
    </div>
  );
};

export default Page;