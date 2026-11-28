import type { ReactNode } from 'react';
import type { GallerySectionId } from '@/features/gallery/fixtures';

export function GallerySection({
   id,
   title,
   evidence,
   children,
}: {
   id: GallerySectionId;
   title: string;
   evidence?: string;
   children: ReactNode;
}) {
   return (
      <section id={id} aria-labelledby={`${id}-title`} className="flex scroll-mt-4 flex-col gap-4 border-b border-border-subtle px-8 py-8">
         <div className="flex flex-col gap-1">
            <h2 id={`${id}-title`} className="text-page">
               {title}
            </h2>
            {evidence && <p className="text-body text-text-secondary">{evidence}</p>}
         </div>
         {children}
      </section>
   );
}

/** A labeled specimen cell. */
export function Specimen({ label, children, className }: { label: string; children: ReactNode; className?: string }) {
   return (
      <div className={className}>
         <div className="text-meta mb-2 text-text-muted">{label}</div>
         {children}
      </div>
   );
}
