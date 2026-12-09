import type { Metadata } from "next";

import { signIn } from "../actions";
import { AuthForm } from "../auth-form";

export const metadata: Metadata = { title: "Sign in" };

export default function LoginPage() {
  return (
    <>
      <h1 className="mb-1 text-xl font-semibold">Sign in</h1>
      <p className="mb-5 text-sm text-muted-foreground">Manage your assistant and its knowledge.</p>
      <AuthForm mode="login" action={signIn} />
    </>
  );
}
