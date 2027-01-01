import { useState } from "react";
import { Navigate, useNavigate, useParams } from "react-router-dom";
import { Button } from "@fishy/ui";
import { Header } from "@/ui/components/Header";
import { MovieCard } from "@/ui/components/MovieCard";
import { EmptyState, GridSkeleton, PageHeader } from "@/ui/components/UXPrimitives";
import { ALL_COLLECTIONS, type Collection } from "@/features/collections/collections";
import { useCollection } from "@/features/collections/useCollection";
import { createPlayHandler } from "@/shared/navigation/watchNavigation";

function CollectionGrid({ collection }: { collection: Collection }) {
  const [pages, setPages] = useState(1);
  const { items, isLoading } = useCollection(collection, pages);
  const handlePlay = createPlayHandler(useNavigate());

  return (
    <div data-fishy-page="picks" className="app-canvas min-h-screen pb-20 text-foreground">
      <Header />
      <main id="main-content" className="page-shell-wide page-stack">
        <PageHeader title={collection.title} />
        {items.length === 0 ? (
          isLoading ? <GridSkeleton variant="picks" /> : <EmptyState title="Couldn't load titles. Refresh to try again." />
        ) : (
          <>
            <div className="grid grid-cols-2 gap-x-3 gap-y-8 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6">
              {items.map((content) => (
                <MovieCard
                  key={content._id}
                  content={content}
                  layout="grid"
                  onPlay={(id) => handlePlay(id, undefined, undefined, undefined, undefined, content.type)}
                />
              ))}
            </div>
            <Button className="mx-auto mt-8 flex" disabled={isLoading || pages >= 20} onClick={() => setPages(pages + 1)}>
              Load more
            </Button>
          </>
        )}
      </main>
    </div>
  );
}

export function CollectionPage() {
  const { slug } = useParams();
  const collection = ALL_COLLECTIONS.find((c) => c.slug === slug);
  return collection ? <CollectionGrid key={slug} collection={collection} /> : <Navigate to="/home" replace />;
}
