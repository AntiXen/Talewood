import { Container, LinkButton } from "@/components/ui";
import { LanternMark } from "@/components/lantern-mark";

export default function NotFound() {
  return (
    <section className="py-32">
      <Container className="max-w-[680px] text-center">
        <LanternMark className="mx-auto h-12 w-12" />
        <h1 className="mt-6 heading-4 text-ink">This path leads nowhere</h1>
        <p className="mt-4 body-3 text-muted">The page you were looking for has moved or never existed. The way home is just here.</p>
        <div className="mt-8 flex justify-center">
          <LinkButton href="/">Back to the home page</LinkButton>
        </div>
      </Container>
    </section>
  );
}
