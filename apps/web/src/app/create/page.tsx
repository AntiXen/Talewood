import { pageMetadata } from "@/lib/seo";
import { AppShell } from "@/components/app/form";
import { StartForm } from "./start-form";

export const metadata = pageMetadata({
  title: "Create a pet memorial",
  description: "Begin a free online memorial for your dog, cat or companion. No account needed to start.",
  path: "/create",
  noindex: true,
});

export default function CreatePage() {
  return (
    <AppShell narrow>
      <p className="caption-3 uppercase tracking-[0.2em] text-sage">A free memorial page</p>
      <h1 className="mt-4 display-5 text-ink md:display-4">Let us begin with their name</h1>
      <p className="mt-4 body-3 text-muted">
        Take your time. Everything saves as you go, and you can stop and come back whenever you need to.
      </p>
      <div className="mt-10">
        <StartForm />
      </div>
    </AppShell>
  );
}
