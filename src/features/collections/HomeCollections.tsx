import { useEffect, useState } from "react";
import { Button } from "@fishy/ui";
import { ServiceRail } from "@/ui/components/ServiceRail";
import type { StreamingService } from "@/shared/config/streamingServices";
import { ContentRow } from "@/ui/components/ContentRow";
import { EmptyState, SectionHeading } from "@/ui/components/UXPrimitives";
import { useNearViewport } from "@/ui/components/useNearViewport";
import { useCuratedPicks } from "@/features/catalog/queries/useContent";
import type { PlayHandler } from "@/shared/navigation/watchNavigation";
import { ANIMATION, CURATED, SERVICES, STUDIOS, type Collection } from "./collections";
import { useCollection } from "./useCollection";

export function CollectionRow({ collection, onPlay }: { collection: Collection; onPlay: PlayHandler }) {
  const { ref, near } = useNearViewport<HTMLDivElement>();
  const { items, isLoading } = useCollection(collection, 1, near);

  return (
    <div ref={ref} className="min-h-24">
      {!isLoading && items.length === 0 ? (
        <EmptyState title={`Nothing to show for ${collection.title}`} />
      ) : (
        <ContentRow
          title={collection.title}
          content={items}
          onPlay={onPlay}
          viewAllHref={`/collections/${collection.slug}`}
          filter={isLoading ? <></> : undefined}
        />
      )}
    </div>
  );
}

function Studios({ onPlay }: { onPlay: PlayHandler }) {
  const [selected, setSelected] = useState<(typeof STUDIOS)[number]>();
  const [logos, setLogos] = useState<Record<number, string>>({});
  const { ref, near } = useNearViewport<HTMLElement>();

  useEffect(() => {
    if (!near) return;
    const key = import.meta.env.TMDB_API_KEY?.trim();
    void import("@fishy/providers/metadata/tmdb").then(
      ({ createTMDBRequest, DEFAULT_TMDB_API_KEY }) => {
        const request = createTMDBRequest(key || DEFAULT_TMDB_API_KEY);
        for (const { companyId } of STUDIOS) {
          void request(`/company/${companyId}`, {})
            .then((data) => {
              const path = (data as { logo_path?: string }).logo_path;
              if (path) setLogos((all) => ({ ...all, [companyId]: path }));
            })
            .catch(() => {}); // The studio name stays as the label.
        }
      }
    );
  }, [near]);

  return (
    <section ref={ref}>
      <div className="page-shell-wide py-6">
        <SectionHeading
          title="Studios & Networks"
          actions={
            selected && (
              <Button variant="ghost" size="sm" onClick={() => setSelected(undefined)}>
                Reset
              </Button>
            )
          }
        />
        <div className="no-scrollbar flex gap-4 overflow-x-auto py-1.5">
          {STUDIOS.map((studio) => (
            <Button
              key={studio.slug}
              variant="ghost"
              aria-label={studio.title}
              aria-pressed={selected === studio}
              onClick={() => setSelected(selected === studio ? undefined : studio)}
              className={`h-20 w-40 shrink-0 rounded-xl bg-white p-4 text-sm font-semibold text-black hover:bg-white/90 dark:hover:bg-white/90 ${selected === studio ? "ring-2 ring-primary" : ""}`}
            >
              {logos[studio.companyId] ? (
                <img
                  src={`https://image.tmdb.org/t/p/w300${logos[studio.companyId]}`}
                  alt=""
                  loading="lazy"
                  className="max-h-full max-w-full object-contain"
                />
              ) : (
                studio.title
              )}
            </Button>
          ))}
        </div>
      </div>
      {selected && <CollectionRow key={selected.slug} collection={selected} onPlay={onPlay} />}
    </section>
  );
}

export function ServicePicker({ onPlay }: { onPlay: PlayHandler }) {
  const [selected, setSelected] = useState<StreamingService>();
  const collection = SERVICES.find((c) => c.slug === `service-${selected?.slug}`);
  return (
    <>
      <section className="page-shell-wide py-6 sm:py-9">
        <ServiceRail
          selected={selected}
          hrefFor={(service) => `/movies?service=${service.slug}`}
          onPick={(service) => setSelected(service.slug === selected?.slug ? undefined : service)}
          onReset={selected ? () => setSelected(undefined) : undefined}
        />
      </section>
      {collection && (
        <CollectionRow key={collection.slug} collection={collection} onPlay={onPlay} />
      )}
    </>
  );
}

function EditorsPicks({ onPlay }: { onPlay: PlayHandler }) {
  const { ref, near } = useNearViewport<HTMLDivElement>();
  const { movies, tv, isLoading } = useCuratedPicks({ enabled: near, anime: false });
  return (
    <div ref={ref}>
      <ContentRow
        title="Editor's Picks"
        content={[...movies, ...tv]}
        onPlay={onPlay}
        viewAllHref="/best"
        filter={isLoading ? <></> : undefined}
      />
    </div>
  );
}

export function HomeCollections({ onPlay }: { onPlay: PlayHandler }) {
  return (
    <>
      <EditorsPicks onPlay={onPlay} />
      {CURATED.map((c) => (
        <CollectionRow key={c.slug} collection={c} onPlay={onPlay} />
      ))}
      <Studios onPlay={onPlay} />
      <CollectionRow collection={ANIMATION} onPlay={onPlay} />
    </>
  );
}
