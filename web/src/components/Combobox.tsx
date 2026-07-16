// Searchable single-select combobox (Popover + cmdk). Used for relation fields
// where a plain <select> would be unwieldy.
import { Fragment, useEffect, useRef, useState } from "react";
import { Check, ChevronsUpDown, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandSeparator,
} from "@/components/ui/command";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { cn } from "@/lib/utils";
import type { Option, OptionGroup } from "../types.ts";

export function Combobox({
  options = [],
  groups,
  value,
  onChange,
  placeholder = "Select…",
  emptyText = "No matches.",
  clearable = true,
}: {
  options?: Option[];
  groups?: OptionGroup[];
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  emptyText?: string;
  clearable?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const listRef = useRef<HTMLDivElement>(null);

  // Attach a native wheel listener with stopImmediatePropagation so Radix's
  // document-level listeners (DismissableLayer) cannot call preventDefault()
  // and block the browser's native scroll on the CommandList.
  useEffect(() => {
    const el = listRef.current;
    if (!el) return;
    const handler = (e: WheelEvent) => e.stopImmediatePropagation();
    el.addEventListener("wheel", handler, { passive: true });
    return () => el.removeEventListener("wheel", handler);
  }, [open]);

  // Resolve the display label from either flat options or groups.
  const allOptions: Option[] = groups
    ? groups.flatMap((g) => g.options)
    : options;
  const selected = allOptions.find((o) => o.value === value);

  function renderItem(o: Option) {
    return (
      <CommandItem
        key={o.value}
        value={o.label}
        onSelect={() => {
          onChange(o.value === value ? "" : o.value);
          setOpen(false);
        }}
      >
        <Check
          className={cn(
            "mr-2 size-4",
            o.value === value ? "opacity-100" : "opacity-0",
          )}
        />
        {o.label}
      </CommandItem>
    );
  }

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          type="button"
          variant="outline"
          role="combobox"
          aria-expanded={open}
          className="w-full justify-between font-normal"
        >
          <span className={cn("truncate", !selected && "text-muted-foreground")}>
            {selected ? selected.label : placeholder}
          </span>
          <span className="flex items-center gap-1">
            {clearable && value ? (
              <X
                className="size-4 text-muted-foreground hover:text-foreground"
                onClick={(e) => {
                  e.stopPropagation();
                  onChange("");
                }}
              />
            ) : null}
            <ChevronsUpDown className="size-4 opacity-50" />
          </span>
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-[--radix-popover-trigger-width] p-0" align="start">
        <Command>
          <CommandInput placeholder="Search…" />
          <CommandList ref={listRef}>
            <CommandEmpty>{emptyText}</CommandEmpty>
            {groups ? (
              groups.map((g, i) => (
                <Fragment key={g.heading}>
                  {i > 0 && <CommandSeparator />}
                  <CommandGroup heading={g.heading}>
                    {g.options.map(renderItem)}
                  </CommandGroup>
                </Fragment>
              ))
            ) : (
              <CommandGroup>
                {options.map(renderItem)}
              </CommandGroup>
            )}
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}
