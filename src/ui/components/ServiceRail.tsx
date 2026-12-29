import { Link } from "react-router-dom";
import { STREAMING_SERVICES, type StreamingService } from "@/shared/config/streamingServices";
import { SectionHeading } from "./UXPrimitives";
import { useDragScroll } from "./useDragScroll";
import { useRailScroll } from "./useRailScroll";

interface ServiceRailProps {
  eyebrow?: string;
  selected?: StreamingService;
  hrefFor: (service: StreamingService) => string;
  onSelect?: () => void;
}

export function ServiceRail({ eyebrow, selected, hrefFor, onSelect }: ServiceRailProps) {
  const { scrollRef, updateEdges, arrows } = useRailScroll("services", STREAMING_SERVICES.length);
  const dragHandlers = useDragScroll();

  return (
    <>
      <SectionHeading eyebrow={eyebrow} title="Pick a service" actions={arrows} />
      <div
        ref={scrollRef}
        onScroll={updateEdges}
        {...dragHandlers}
        className="no-scrollbar -mx-2 flex cursor-grab gap-4 overflow-x-auto px-2 py-1.5 select-none active:cursor-grabbing sm:gap-4.5"
      >
        {STREAMING_SERVICES.map((service) => {
          const active = service.slug === selected?.slug;
          return (
            <Link
              key={service.slug}
              to={hrefFor(service)}
              onClick={onSelect}
              aria-current={active ? "true" : undefined}
              className="group focus-ring w-20 shrink-0 rounded-2xl text-center sm:w-25.5"
            >
              <span
                className={`block aspect-square overflow-hidden rounded-2xl border border-foreground/14 bg-card transition-[scale,box-shadow] duration-200 group-hover:scale-[1.04] ${
                  active ? "ring-2 ring-primary ring-offset-3 ring-offset-background" : ""
                }`}
              >
                <img
                  src={`/services/${service.slug}.webp`}
                  alt=""
                  width={320}
                  height={320}
                  className="h-full w-full object-cover"
                />
              </span>
              <span
                className={`mt-2.5 block truncate text-xs font-semibold transition-colors group-hover:text-foreground ${
                  active ? "text-foreground" : "text-muted-foreground"
                }`}
              >
                {service.name}
              </span>
            </Link>
          );
        })}
      </div>
    </>
  );
}
