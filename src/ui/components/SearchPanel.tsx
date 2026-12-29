import { useState, type CSSProperties } from "react";
import { ArrowRight, History, Search } from "lucide-react";
import {
  Button,
  Command,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  Dialog,
  DialogContent,
  DialogTitle
} from "@fishy/ui";
import { useHomepageContent } from "@/features/catalog/queries/useContent";
import { popularTitles } from "@/features/catalog/popularTitles";
import {
  addRecentSearch,
  clearRecentSearches,
  readRecentSearches
} from "@/shared/storage/recentSearchStorage";
import type { ContentCard } from "@content/contentMetadata";
import type { NavItem } from "./Header";
import { MetaLine, ScoreLabel } from "./UXPrimitives";

const ROW_CLASS =
  "min-h-11 gap-3.5 px-3 py-2 text-sm in-data-[slot=dialog-content]:rounded-xl! data-selected:bg-foreground/8";

interface SearchPanelProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Distance from the right edge of the window, so the panel lines up with the header field. */
  rightOffset: number;
  pages: NavItem[];
  onNavigate: (href: string) => void;
  onSelectTitle: (title: ContentCard) => void;
}

export function SearchPanel({ open, onOpenChange, rightOffset, ...props }: SearchPanelProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        data-content-modal="true"
        showCloseButton={false}
        style={{ "--panel-right": `${rightOffset}px` } as CSSProperties}
        className="search-panel z-modal top-3 right-3 left-3 w-auto max-w-none translate-x-0 translate-y-0 gap-0 bg-transparent p-0 ring-0 sm:max-w-none md:top-4 md:right-(--panel-right) md:left-auto md:w-110"
      >
        <DialogTitle className="sr-only">Search</DialogTitle>
        <SearchPanelBody {...props} />
      </DialogContent>
    </Dialog>
  );
}

function SearchPanelBody({
  pages,
  onNavigate,
  onSelectTitle
}: Pick<SearchPanelProps, "pages" | "onNavigate" | "onSelectTitle">) {
  const [input, setInput] = useState("");
  const [recent, setRecent] = useState(readRecentSearches);
  const homepage = useHomepageContent();
  const query = input.trim();
  const trending = popularTitles(homepage?.categories).slice(0, 6);
  const matchingPages = pages.filter((page) =>
    page.label.toLowerCase().includes(query.toLowerCase())
  );

  const search = (value: string) => {
    addRecentSearch(value);
    onNavigate(`/search?q=${encodeURIComponent(value)}`);
  };

  return (
    <Command
      shouldFilter={false}
      className="h-auto gap-2.5 overflow-visible rounded-none bg-transparent"
    >
      <CommandInput
        autoFocus
        value={input}
        onValueChange={setInput}
        placeholder="Search films and series"
        className="h-full px-2 text-sm placeholder:text-muted-foreground"
      />
      <CommandList>
        {query ? (
          <CommandGroup>
            <CommandItem
              value={`search:${query}`}
              onSelect={() => search(query)}
              className={ROW_CLASS}
            >
              <Search className="text-muted-foreground" />
              <span className="truncate">
                Search for <b className="font-semibold">{query}</b>
              </span>
            </CommandItem>
            {matchingPages.map((page) => (
              <CommandItem
                key={page.href}
                value={`page:${page.href}`}
                onSelect={() => onNavigate(page.href)}
                className={ROW_CLASS}
              >
                <page.icon className="text-muted-foreground" />
                {page.label}
              </CommandItem>
            ))}
          </CommandGroup>
        ) : (
          <div className="space-y-7">
            {recent.length > 0 ? (
              <section>
                <div className="mb-3 flex items-center justify-between px-2">
                  <p className="eyebrow text-muted-foreground">You looked for</p>
                  <Button
                    variant="ghost"
                    size="xs"
                    className="eyebrow text-muted-foreground hover:bg-transparent hover:text-foreground"
                    onClick={() => {
                      clearRecentSearches();
                      setRecent([]);
                    }}
                  >
                    Clear
                  </Button>
                </div>
                <CommandGroup className="recent-searches px-2">
                  {recent.map((item) => (
                    <CommandItem
                      key={item}
                      value={`recent:${item}`}
                      onSelect={() => search(item)}
                      className="max-w-full gap-2 border border-foreground/14 px-3.5 py-2 text-[0.8125rem] text-muted-foreground in-data-[slot=dialog-content]:rounded-(--radius-control)! data-selected:bg-foreground/8"
                    >
                      <History className="size-3.5" />
                      <span className="truncate">{item}</span>
                    </CommandItem>
                  ))}
                </CommandGroup>
              </section>
            ) : null}
            {trending.length > 0 ? (
              <section>
                <p className="eyebrow mb-3 px-2">Everyone’s watching</p>
                <CommandGroup>
                  {trending.map((title, index) => (
                    <CommandItem
                      key={title._id}
                      value={title._id}
                      onSelect={() => onSelectTitle(title)}
                      className={ROW_CLASS}
                    >
                      <span className="w-4 shrink-0 text-center font-bold text-muted-foreground/70 tabular-nums">
                        {index + 1}
                      </span>
                      <img
                        src={title.posterUrl}
                        alt=""
                        className="h-13 w-9.5 shrink-0 rounded-md bg-muted object-cover"
                      />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate font-semibold">{title.title}</span>
                        <MetaLine
                          parts={[
                            title.type === "tv" ? "Series" : "Film",
                            title.year,
                            title.voteAverage ? <ScoreLabel score={title.voteAverage} /> : null
                          ]}
                        />
                      </span>
                      <ArrowRight className="text-muted-foreground" />
                    </CommandItem>
                  ))}
                </CommandGroup>
              </section>
            ) : null}
          </div>
        )}
      </CommandList>
    </Command>
  );
}
