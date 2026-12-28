import type { Metadata } from "next";
import { Suspense } from "react";
import { ResetForm } from "./reset-form";

// The token is in the address, so never pass it on to another site.
export const metadata: Metadata = { referrer: "same-origin" };

export default function ResetPasswordPage() {
  // The form reads ?token= with useSearchParams, which needs a Suspense boundary.
  return (
    <Suspense>
      <ResetForm />
    </Suspense>
  );
}
