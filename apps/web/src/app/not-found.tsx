import { Lantern, RisingLanterns, Stars } from "@/components/night-sky";
import { Container, LinkButton } from "@/components/ui";

export default function NotFound() {
  return (
    <section data-dark className="grain relative isolate flex min-h-[90svh] items-center overflow-hidden bg-night pt-24 text-paper">
      <div className="absolute inset-0 -z-10" aria-hidden="true">
        <Stars count={60} seed={404} />
      </div>
      <RisingLanterns count={6} seed={44} />
      <Container className="max-w-[680px] text-center">
        <div className="tw-float mx-auto w-fit" aria-hidden="true">
          <Lantern size={44} />
        </div>
        <h1 className="mt-10 display-4 moon-ink md:display-3">This path leads nowhere</h1>
        <p className="mt-5 title-2 text-paper/70">The page you were looking for has moved or never existed. The way home is just here.</p>
        <div className="on-dark mt-10 flex justify-center">
          <LinkButton href="/">Back to the home page</LinkButton>
        </div>
      </Container>
    </section>
  );
}
