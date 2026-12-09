import type { Metadata } from "next";

import { signUp } from "../actions";
import { AuthForm } from "../auth-form";

export const metadata: Metadata = { title: "Create your assistant" };

export default function SignupPage() {
  return (
    <>
      <h1 className="mb-1 text-xl font-semibold">Create your assistant</h1>
      <p className="mb-5 text-sm text-muted-foreground">
        Free plan: 100 answers a month. No card needed.
      </p>
      <AuthForm mode="signup" action={signUp} />
    </>
  );
}
