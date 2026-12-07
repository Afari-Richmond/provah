import { Suspense } from "react";
import { headers } from "next/headers";
import { LoginForm } from "./LoginForm";

export default async function LoginPage() {
  const hostname = (await headers()).get("host") ?? "";
  const isAdmin = hostname.startsWith("admin.provah.live");

  return (
    <Suspense>
      <LoginForm isAdmin={isAdmin} />
    </Suspense>
  );
}
