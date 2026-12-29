import { Fragment, useEffect, useRef, useState } from "react";
import { Check, ChevronDown, Globe, MonitorPlay, Settings2, Sparkles } from "lucide-react";
import type { ProviderGroupedSources } from "@fishy/providers/streaming";
import { Button } from "@fishy/ui";
import type { ProviderIdType } from "@/features/playback/usePlaybackSession";
import {
  hasProviderSettings,
  ProviderSettingsDialog
} from "@/ui/components/ProviderSettingsDialog";

export type ProviderUiMode = "custom" | "embedded";

export interface ProviderSourceSelectProps {
  groupedSources: ProviderGroupedSources[];
  selectedSource: string;
  useCustomPlayer: boolean;
  autoSelected?: boolean;
  autoResolvedSource?: string | null;
  onNextAutoSource?: () => void;
  hasNextAutoSource?: boolean;
  onSelect: (
    url: string,
    mode: ProviderUiMode,
    providerParams?: Record<string, boolean | string | number>
  ) => void;
  onAutoSelect?: () => void;
  providerIdType?: ProviderIdType;
  onProviderIdTypeChange?: (idType: ProviderIdType) => void;
}

function filterGroupsBycanBeScraped(groups: ProviderGroupedSources[]): ProviderGroupedSources[] {
  return groups
    .map((group) => ({
      ...group,
      providers: group.providers.filter(({ provider }) => provider.canBeScraped)
    }))
    .filter((group) => group.providers.length > 0);
}

export function ProviderSourceSelect({
  groupedSources,
  selectedSource,
  useCustomPlayer,
  autoSelected = false,
  autoResolvedSource,
  onNextAutoSource,
  hasNextAutoSource = false,
  onSelect,
  onAutoSelect,
  providerIdType = "anilist",
  onProviderIdTypeChange
}: ProviderSourceSelectProps) {
  const containerRef = useRef<HTMLDivElement>(null);

  const customGroups = filterGroupsBycanBeScraped(groupedSources);
  const hasCustomOption = customGroups.length > 0;

  const [open, setOpen] = useState(false);
  const [settingsProviderKey, setSettingsProviderKey] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<ProviderUiMode>(
    useCustomPlayer && hasCustomOption ? "custom" : "embedded"
  );

  useEffect(() => {
    if (!open) return;
    setActiveTab(useCustomPlayer && hasCustomOption ? "custom" : "embedded");
  }, [open, useCustomPlayer, hasCustomOption]);

  useEffect(() => {
    if (!open) return;
    const handleClickOutside = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [open]);

  const activeGroups = activeTab === "custom" ? customGroups : groupedSources;

  const selectedSourceEntry = groupedSources
    .flatMap((group) => group.providers)
    .flatMap(({ provider, sources }) => sources.map((source) => ({ provider, source })))
    .find(({ source }) => source.url === selectedSource);
  const selectedSourceName = selectedSourceEntry
    ? `${selectedSourceEntry.provider.name}${
        selectedSourceEntry.source.server.id === "default"
          ? ""
          : ` · ${selectedSourceEntry.source.server.label}`
      }`
    : undefined;

  return (
    <div ref={containerRef} data-fishy-provider-select className="relative">
      <Button
        type="button"
        variant="ghost"
        onClick={() => setOpen((prev) => !prev)}
        aria-haspopup="listbox"
        aria-expanded={open}
        className="flex w-full items-center justify-start gap-1.5 rounded-lg border border-border/70 bg-card/80 px-2.5 py-2 h-auto text-xs font-normal text-foreground hover:bg-accent"
      >
        <MonitorPlay className="w-3.5 h-3.5 shrink-0" />
        <span className="flex-1 truncate text-left">
          {autoSelected ? "Auto" : (selectedSourceName ?? "Source")}
        </span>
        {useCustomPlayer && hasCustomOption ? (
          <Sparkles className="w-3 h-3 text-primary shrink-0" />
        ) : null}
        <ChevronDown className={`shrink-0 opacity-60 ${open ? "rotate-180" : ""} w-3.5 h-3.5`} />
      </Button>

      {open ? (
        <div
          role="listbox"
          className="mt-2 w-full overflow-hidden rounded-xl border border-border/70 bg-popover/98 text-popover-foreground shadow-lg"
        >
          <div className="flex border-b border-border/70">
            <Button
              type="button"
              variant="ghost"
              onClick={() => hasCustomOption && setActiveTab("custom")}
              disabled={!hasCustomOption}
              className={`flex flex-1 items-center justify-center gap-1.5 rounded-none py-2 h-auto text-xs font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-40 ${
                activeTab === "custom"
                  ? "border-b-2 border-primary text-primary hover:text-primary"
                  : "text-muted-foreground hover:text-foreground hover:bg-transparent"
              }`}
            >
              <Sparkles className="w-3.5 h-3.5" />
              Custom
            </Button>
            <Button
              type="button"
              variant="ghost"
              onClick={() => setActiveTab("embedded")}
              className={`flex flex-1 items-center justify-center gap-1.5 rounded-none py-2 h-auto text-xs font-medium transition-colors ${
                activeTab === "embedded"
                  ? "border-b-2 border-primary text-primary hover:text-primary"
                  : "text-muted-foreground hover:text-foreground hover:bg-transparent"
              }`}
            >
              <Globe className="w-3.5 h-3.5" />
              Embedded
            </Button>
          </div>

          <div className="max-h-72 overflow-y-auto overscroll-contain py-1">
            {activeTab === "custom" && onAutoSelect ? (
              <Button
                type="button"
                variant="ghost"
                aria-selected={autoSelected}
                className={`h-10 min-h-10 w-full shrink-0 justify-between rounded-none px-3 text-sm font-medium ${
                  autoSelected ? "text-primary" : "text-popover-foreground"
                }`}
                onClick={() => {
                  onAutoSelect();
                  setOpen(false);
                }}
              >
                Auto
                {autoSelected ? <Check className="h-3.5 w-3.5" /> : null}
              </Button>
            ) : null}
            {activeTab === "custom" && autoSelected && onNextAutoSource ? (
              <Button
                type="button"
                variant="ghost"
                className="h-10 min-h-10 w-full justify-start rounded-none px-3 text-sm"
                disabled={!hasNextAutoSource}
                onClick={() => {
                  onNextAutoSource();
                  setOpen(false);
                }}
              >
                Next working provider
              </Button>
            ) : null}
            {activeGroups.length === 0 ? (
              <p className="px-3 py-4 text-center text-xs text-muted-foreground">
                No sources available
              </p>
            ) : (
              activeGroups.map((group, index) => (
                <Fragment key={group.key}>
                  {index > 0 ? <div className="my-1 border-t border-border/70" /> : null}
                  <p className="px-3 pt-2 pb-1 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                    {group.label}
                  </p>
                  {group.providers.map(({ provider, sources }) => {
                    const selectedProviderSource = sources.find((source) =>
                      autoSelected
                        ? Boolean(autoResolvedSource) && source.url === autoResolvedSource
                        : source.url === selectedSource
                    );
                    const displayedSource = selectedProviderSource ?? sources[0];
                    const isSelected =
                      selectedProviderSource !== undefined &&
                      activeTab === (useCustomPlayer ? "custom" : "embedded");

                    return (
                      <div
                        key={provider.key}
                        role="option"
                        aria-selected={isSelected}
                        tabIndex={0}
                        onClick={() => {
                          if (displayedSource) onSelect(displayedSource.url, activeTab);
                          setOpen(false);
                        }}
                        onKeyDown={(event) => {
                          if (event.key !== "Enter" && event.key !== " ") return;
                          event.preventDefault();
                          if (displayedSource) onSelect(displayedSource.url, activeTab);
                          setOpen(false);
                        }}
                        className={`flex h-10 min-h-10 w-full shrink-0 items-center justify-between gap-2 rounded-none px-3 text-left text-xs font-normal hover:bg-accent ${
                          isSelected ? "text-primary" : "text-popover-foreground"
                        }`}
                      >
                        <span className="min-w-0 flex-1 truncate">{provider.name}</span>
                        <span className="flex shrink-0 items-center gap-1">
                          {hasProviderSettings(provider, !!onProviderIdTypeChange) ? (
                            <Button
                              type="button"
                              variant="ghost"
                              size="icon"
                              aria-label={`${provider.name} settings`}
                              title={`${provider.name} settings`}
                              onClick={(event) => {
                                event.stopPropagation();
                                setSettingsProviderKey(provider.key);
                              }}
                              className={`h-6 w-6 ${isSelected ? "text-primary" : "opacity-60"}`}
                            >
                              <Settings2 className="h-3.5 w-3.5" />
                            </Button>
                          ) : null}
                          {isSelected ? <Check className="w-3.5 h-3.5" /> : null}
                        </span>
                      </div>
                    );
                  })}
                </Fragment>
              ))
            )}
          </div>
        </div>
      ) : null}

      <ProviderSettingsDialog
        providerSet={groupedSources
          .flatMap((group) => group.providers)
          .find(({ provider }) => provider.key === settingsProviderKey)}
        selectedSource={selectedSource}
        onSelect={(url, params) => {
          onSelect(url, activeTab, params);
          setOpen(false);
        }}
        onClose={() => setSettingsProviderKey(null)}
        providerIdType={providerIdType}
        onProviderIdTypeChange={onProviderIdTypeChange}
      />
    </div>
  );
}
