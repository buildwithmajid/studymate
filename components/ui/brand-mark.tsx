import { cn } from "@/lib/cn";

/** Mark 3D-isometrik modern StudyMate: tumpukan halaman dokumen dengan aksen cobalt. */
export function BrandMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden className={cn("size-6 shrink-0", className)}>
      <rect x="2.5" y="2.5" width="19" height="19" rx="5" fill="var(--accent)" />
      <path d="M7.5 8.5 12 6l4.5 2.5L12 11 7.5 8.5Z" fill="#FFFFFF" />
      <path d="M7.5 12.25 12 14.75l4.5-2.5" stroke="#FFFFFF" strokeOpacity="0.85" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M7.5 15.75 12 18.25l4.5-2.5" stroke="#FEF08A" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
