import { Suspense } from "react";
import RegisterView from "./view";

export default function Page() {
  return (
    <Suspense fallback={<p className="text-sm text-slate-500">Loading…</p>}>
      <RegisterView />
    </Suspense>
  );
}
