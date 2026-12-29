import { useEffect, useRef, useState } from "react";
import { RotateCw, Settings2 } from "lucide-react";
import {
  getProviderByKey,
  type ProviderSourceSet,
  type StreamSource
} from "@fishy/providers/streaming";
import { Button, Label, Switch } from "@fishy/ui";
import type { ProviderIdType } from "@/features/playback/usePlaybackSession";
import type { PlaybackPlayer } from "@/features/playback/model/playbackUrl";
import {
  hasProviderSettings,
  ProviderSettingsDialog
} from "@/ui/components/ProviderSettingsDialog";
import { SegmentedControl } from "@/ui/components/UXPrimitives";
import { useRailScroll } from "@/ui/components/useRailScroll";

const BACKUP_COUNT = 5;
const CONTROL_SHAPE = "h-11 shrink-0 rounded-[0.625rem]! text-[0.8125rem] font-medium";

const PLAYERS = [
  { value: "embedded", label: "Embedded" },
  { value: "custom", label: "Custom" }
] as const;

/** Servers are ranked best first, so the label tells how strongly one is recommended. */
export function getServerLabel(index: number): string {
  if (index <= 0) return "Main Server";
  return index <= BACKUP_COUNT ? `Backup ${index}` : `Server ${index - BACKUP_COUNT}`;
}

function getSourceName({ key, name, server }: StreamSource): string {
  const providerName = getProviderByKey(key)?.name ?? name;
  return server.id === "default" ? providerName : `${providerName} · ${server.label}`;
}

export function ServerChooser({
  servers,
  selectedSource,
  selectedProviderSet,
  onSelect,
  onReload,
  auto,
  onAutoChange,
  player,
  onPlayerChange,
  providerIdType,
  onProviderIdTypeChange
}: {
  servers: StreamSource[];
  selectedSource: string;
  selectedProviderSet?: ProviderSourceSet;
  onSelect: (url: string, params?: Record<string, boolean | string | number>) => void;
  onReload: () => void;
  auto: boolean;
  onAutoChange: (enabled: boolean) => void;
  player: PlaybackPlayer;
  /** Omitted when no server supports the custom player. */
  onPlayerChange?: (player: PlaybackPlayer) => void;
  providerIdType: ProviderIdType;
  onProviderIdTypeChange: (idType: ProviderIdType) => void;
}) {
  const [settingsOpen, setSettingsOpen] = useState(false);
  const activeRef = useRef<HTMLButtonElement>(null);
  const { scrollRef, updateEdges, arrows } = useRailScroll("servers", servers.length);

  useEffect(() => {
    activeRef.current?.scrollIntoView({ block: "nearest", inline: "nearest" });
  }, [selectedSource]);

  return (
    <section aria-label="Servers" className="flex-none border-t border-foreground/10 bg-background">
      <div className="mx-auto w-full max-w-6xl px-4 pt-5 pb-[calc(1.5rem+env(safe-area-inset-bottom))]">
        <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
          <p className="text-[0.8125rem] text-muted-foreground">
            Not playing or loading too long?{" "}
            <span className="text-foreground">Try another server.</span>
          </p>
          <div className="flex items-center gap-3">
            <div className="flex min-h-11 items-center gap-2 md:min-h-0">
              <Switch id="auto-server" checked={auto} onCheckedChange={onAutoChange} />
              <Label htmlFor="auto-server" className="text-[0.8125rem] text-muted-foreground">
                Auto switch
              </Label>
            </div>
            {onPlayerChange ? (
              <SegmentedControl
                label="Player"
                value={player}
                options={PLAYERS}
                onChange={onPlayerChange}
              />
            ) : null}
            <div className="hidden items-center gap-1 md:flex">{arrows}</div>
          </div>
        </div>
        <div className="mt-4 flex items-center gap-1.5">
          <Button
            type="button"
            variant="outline"
            className={`${CONTROL_SHAPE} w-11 gap-2 border-foreground/20 bg-transparent px-0 sm:w-auto sm:px-3.5`}
            onClick={onReload}
            aria-label="Reload player"
          >
            <RotateCw className="size-3.5" />
            <span className="hidden sm:inline">Reload player</span>
          </Button>
          {selectedProviderSet && hasProviderSettings(selectedProviderSet.provider, true) ? (
            <Button
              type="button"
              variant="outline"
              className={`${CONTROL_SHAPE} w-11 border-foreground/20 bg-transparent p-0`}
              onClick={() => setSettingsOpen(true)}
              aria-label="Server settings"
              title="Server settings"
            >
              <Settings2 className="size-4" />
            </Button>
          ) : null}
          <div
            ref={scrollRef}
            onScroll={updateEdges}
            role="group"
            aria-label="Choose a server"
            className="no-scrollbar ml-2 flex min-w-0 flex-1 gap-1.5 overflow-x-auto"
          >
            {servers.map((source, index) => {
              const active = source.url === selectedSource;
              return (
                <Button
                  key={source.url}
                  ref={active ? activeRef : undefined}
                  type="button"
                  variant="ghost"
                  aria-pressed={active}
                  title={getSourceName(source)}
                  className={`${CONTROL_SHAPE} px-3.5 ${
                    active
                      ? "bg-primary text-primary-foreground hover:bg-primary hover:text-primary-foreground"
                      : "bg-foreground/7 text-foreground/85 hover:bg-foreground/14 hover:text-foreground"
                  }`}
                  onClick={() => !active && onSelect(source.url)}
                >
                  {getServerLabel(index)}
                </Button>
              );
            })}
          </div>
        </div>
      </div>
      <ProviderSettingsDialog
        providerSet={settingsOpen ? selectedProviderSet : undefined}
        selectedSource={selectedSource}
        onSelect={onSelect}
        onClose={() => setSettingsOpen(false)}
        providerIdType={providerIdType}
        onProviderIdTypeChange={onProviderIdTypeChange}
      />
    </section>
  );
}
