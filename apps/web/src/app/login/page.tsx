import { pageMetadata } from "@/lib/seo";
import { AppShell } from "@/components/app/form";
import { LoginForm } from "./login-form";

export const metadata = pageMetadata({ title: "Sign in", description: "Sign in to your Talewood memorials with a one-time link.", path: "/login", noindex: true });

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string; expired?: string }> }) {
  const sp = await searchParams;
  return (
    <AppShell narrow>
      <h1 className="display-5 text-ink md:display-4">Sign in</h1>
      <p className="mt-4 body-3 text-muted">
        No password to remember. We send a link that signs you in once, so you can come back to your memorials from any device.
      </p>
      {sp.expired ? (
        <p role="status" className="mt-6 rounded-xl bg-sage-soft px-4 py-3 body-6 text-ink">
          That link has already been used or has expired. Ask for a new one below.
        </p>
      ) : null}
      <div className="mt-8">
        <LoginForm next={sp.next ?? "/account"} />
      </div>
    </AppShell>
  );
}
