import Link from "next/link";
import Rays from "@/components/store/Rays";
import { Txt } from "@/components/store/TextsProvider";

/** A page that is not there: the logo with one ray missing. */
export default function NotFound() {
  return (
    <div className="min-h-[78svh] pt-[60px] px-[1.35rem] flex items-center">
      <div className="max-w-7xl w-full mx-auto">
        <h1 className="font-serif font-light text-[clamp(5rem,24vw,15rem)] leading-[0.9] text-[var(--dark)]">
          <span className="relative">404<Rays grow="load" lit={7} inner={0.62} reach={0.46} /></span>
        </h1>
        <p className="mt-[clamp(3rem,12vw,7.5rem)] font-serif text-3xl md:text-4xl text-[var(--dark)] max-w-[22ch] text-balance"><Txt k="notFound.title" /></p>
        <p className="mt-3 text-base text-[var(--dark-muted)] max-w-[40ch]"><Txt k="notFound.text" /></p>
        <Link href="/shop" className="btn btn-rays mt-8"><Txt k="notFound.button" /></Link>
      </div>
    </div>
  );
}
