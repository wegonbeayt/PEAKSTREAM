import { useState } from "react";
import { Check } from "lucide-react";
import type {
  ProviderCatalogEntry,
  ProviderParamDef,
  ProviderSourceSet
} from "@fishy/providers/streaming";
import {
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  Input,
  Label,
  Switch
} from "@fishy/ui";
import type { ProviderIdType } from "@/features/playback/usePlaybackSession";

export function hasProviderSettings(
  provider: ProviderCatalogEntry,
  canChangeIdType: boolean
): boolean {
  return (
    (provider.servers?.length ?? 0) > 1 ||
    Object.keys(provider.params ?? {}).length > 0 ||
    (!!provider.getMalAnimeTVUrl && canChangeIdType)
  );
}

/** Settings of one provider. Open while `providerSet` is given. */
export function ProviderSettingsDialog({
  providerSet,
  selectedSource,
  onSelect,
  onClose,
  providerIdType,
  onProviderIdTypeChange
}: {
  providerSet?: ProviderSourceSet;
  selectedSource: string;
  onSelect: (url: string, params?: Record<string, boolean | string | number>) => void;
  onClose: () => void;
  providerIdType: ProviderIdType;
  onProviderIdTypeChange?: (idType: ProviderIdType) => void;
}) {
  const [paramValues, setParamValues] = useState<
    Record<string, Record<string, boolean | string | number>>
  >({});
  const currentServer = providerSet?.sources.find((source) => source.url === selectedSource)?.server
    .id;
  const params = Object.entries(providerSet?.provider.params ?? {});

  const applyParams = () => {
    if (!providerSet) return;
    const source =
      providerSet.sources.find((item) => item.url === selectedSource) ?? providerSet.sources[0];
    if (source) {
      const values = paramValues[providerSet.provider.key] ?? {};
      onSelect(
        source.url,
        Object.fromEntries(
          params.flatMap(([name, definition]) => {
            const value = values[name] ?? definition.default;
            return value === undefined ? [] : [[name, value]];
          })
        )
      );
    }
    onClose();
  };

  return (
    <Dialog open={providerSet !== undefined} onOpenChange={(isOpen) => !isOpen && onClose()}>
      <DialogContent
        data-content-modal="true"
        className="border-border/80 bg-card text-card-foreground"
      >
        <DialogHeader>
          <DialogTitle>{providerSet?.provider.name ?? "Provider"} settings</DialogTitle>
          <DialogDescription>Choose a server and anime ID for this provider.</DialogDescription>
        </DialogHeader>
        {providerSet ? (
          <div className="max-h-[60dvh] space-y-4 overflow-y-auto">
            {(providerSet.provider.servers?.length ?? 0) > 1 ? (
              <div className="space-y-2">
                <p className="text-sm font-medium">Server</p>
                <div className="grid gap-2">
                  {providerSet.sources.map((source) => (
                    <Button
                      key={source.url}
                      type="button"
                      variant={currentServer === source.server.id ? "default" : "outline"}
                      className="justify-between"
                      onClick={() => {
                        onSelect(source.url);
                        onClose();
                      }}
                    >
                      {source.server.label}
                      {currentServer === source.server.id ? <Check className="h-4 w-4" /> : null}
                    </Button>
                  ))}
                </div>
              </div>
            ) : null}
            {providerSet.provider.getMalAnimeTVUrl && onProviderIdTypeChange ? (
              <div className="space-y-2">
                <p className="text-sm font-medium">Anime ID</p>
                <div className="grid gap-2">
                  {(["anilist", "mal"] as const).map((idType) => (
                    <Button
                      key={idType}
                      type="button"
                      variant={providerIdType === idType ? "default" : "outline"}
                      className="justify-between"
                      onClick={() => onProviderIdTypeChange(idType)}
                    >
                      {idType === "anilist" ? "AniList" : "MyAnimeList (MAL)"}
                      {providerIdType === idType ? <Check className="h-4 w-4" /> : null}
                    </Button>
                  ))}
                </div>
              </div>
            ) : null}
            {params.map(([name, definition]) => (
              <ProviderParamControl
                key={name}
                name={name}
                label={name
                  .replace(/([a-z])([A-Z])/g, "$1 $2")
                  .replace(/^./, (letter) => letter.toUpperCase())}
                definition={definition}
                value={paramValues[providerSet.provider.key]?.[name] ?? definition.default}
                onChange={(next) =>
                  setParamValues((current) => ({
                    ...current,
                    [providerSet.provider.key]: {
                      ...current[providerSet.provider.key],
                      [name]: next
                    }
                  }))
                }
              />
            ))}
            {params.length > 0 ? (
              <Button type="button" className="w-full" onClick={applyParams}>
                Apply settings
              </Button>
            ) : null}
          </div>
        ) : null}
      </DialogContent>
    </Dialog>
  );
}

function ProviderParamControl({
  name,
  label,
  definition,
  value,
  onChange
}: {
  name: string;
  label: string;
  definition: ProviderParamDef;
  value: boolean | string | number | undefined;
  onChange: (value: boolean | string | number) => void;
}) {
  if (definition.type === "boolean") {
    return (
      <div className="flex items-center justify-between gap-4">
        <Label htmlFor={`provider-setting-${name}`} className="text-sm">
          {label}
        </Label>
        <Switch
          id={`provider-setting-${name}`}
          checked={typeof value === "boolean" ? value : false}
          onCheckedChange={onChange}
        />
      </div>
    );
  }

  return (
    <div className="space-y-1.5">
      <Label htmlFor={`provider-setting-${name}`} className="text-sm">
        {label}
      </Label>
      <Input
        id={`provider-setting-${name}`}
        type={definition.type === "number" || definition.type === "time" ? "number" : "text"}
        value={value === undefined ? "" : String(value)}
        placeholder={definition.type === "hex" ? "#RRGGBB" : undefined}
        onChange={(event) =>
          onChange(definition.type === "number" ? Number(event.target.value) : event.target.value)
        }
      />
    </div>
  );
}
