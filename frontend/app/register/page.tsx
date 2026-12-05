import { Suspense } from "react";
import { Shell } from "@/components/shell";
import RegisterView from "./view";

export default function Page() {
  return (
    <Shell>
      <Suspense fallback={<p role="status" className="text-sm text-ink-mute">Loading…</p>}>
        <RegisterView />
      </Suspense>
    </Shell>
  );
}
