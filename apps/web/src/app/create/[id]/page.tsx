import Link from "next/link";
import { notFound } from "next/navigation";
import { pageMetadata } from "@/lib/seo";
import { AppShell, primaryBtn } from "@/components/app/form";
import { currentUser } from "@/lib/server/auth";
import { getEditable, getMemorialRow, listMedia } from "@/lib/server/memorials";
import { Builder } from "./builder";

export const metadata = pageMetadata({ title: "Your memorial", description: "Edit a Talewood memorial.", path: "/create", noindex: true });

export default async function EditMemorialPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const memorial = await getEditable(id);
  if (!memorial) {
    if (!(await getMemorialRow(id))) notFound();
    return (
      <AppShell narrow>
        <h1 className="display-5 text-ink">Please sign in to continue</h1>
        <p className="mt-4 body-3 text-muted">This memorial belongs to an account. Sign in with the same email to keep editing it.</p>
        <Link href={`/login?next=/create/${id}`} className={`${primaryBtn} mt-8`}>
          Sign in
        </Link>
      </AppShell>
    );
  }
  const [media, user] = await Promise.all([listMedia(id), currentUser()]);
  return (
    <AppShell>
      <Builder
        initial={memorial}
        initialMedia={media.map(({ id, kind, storage_key, width, height }) => ({ id, kind, storage_key, width, height }))}
        signedIn={!!user}
      />
    </AppShell>
  );
}
