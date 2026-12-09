import Link from "next/link";
import Image from "next/image";

export function Logo({ href = "/dashboard" }: { href?: string }) {
  return (
    // shrink-0 on both the link and the image: without it, a tight nav row
    // (notifications, avatar, hamburger all competing for space on narrow
    // screens) lets flexbox shrink this flex item's width below the image's
    // auto-computed width while height stays pinned by h-7, squashing it.
    <Link href={href} className="flex shrink-0 items-center">
      <Image
        src="/images/provah-logo.png"
        alt="Provah"
        width={1390}
        height={329}
        priority
        className="h-7 w-auto shrink-0 object-contain"
      />
    </Link>
  );
}
