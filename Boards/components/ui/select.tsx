import * as React from "react";
import { Check, ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";

interface SelectItemDef {
  value: string;
  label: string;
}

interface SelectContextValue {
  open: boolean;
  setOpen: React.Dispatch<React.SetStateAction<boolean>>;
  value: string;
  onValueChange: (val: string) => void;
  items?: SelectItemDef[];
}

const SelectContext = React.createContext<SelectContextValue | null>(null);

export function Select({
  value,
  onValueChange,
  items,
  children,
}: {
  value: string;
  onValueChange: (val: string) => void;
  items?: SelectItemDef[];
  children: React.ReactNode;
}) {
  const [open, setOpen] = React.useState(false);
  const rootRef = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    if (!open) return;
    const onPointerDown = (e: PointerEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    window.addEventListener("pointerdown", onPointerDown);
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("pointerdown", onPointerDown);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  return (
    <SelectContext.Provider value={{ open, setOpen, value, onValueChange, items }}>
      <div ref={rootRef} className="relative inline-flex">
        {children}
      </div>
    </SelectContext.Provider>
  );
}

export function SelectTrigger({
  className,
  children,
  "aria-label": ariaLabel,
}: {
  className?: string;
  children: React.ReactNode;
  "aria-label"?: string;
}) {
  const ctx = React.useContext(SelectContext);
  return (
    <button
      type="button"
      role="combobox"
      aria-label={ariaLabel}
      aria-expanded={ctx?.open ?? false}
      onClick={() => ctx?.setOpen((o) => !o)}
      className={cn(
        "flex h-8 w-fit items-center justify-between gap-2 rounded-lg border border-input bg-transparent px-2.5 py-1 text-sm whitespace-nowrap transition-colors outline-none hover:bg-muted/50 focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50",
        className
      )}
    >
      {children}
      <ChevronDown className="size-4 text-muted-foreground" />
    </button>
  );
}

export function SelectValue() {
  const ctx = React.useContext(SelectContext);
  const label = ctx?.items?.find((i) => i.value === ctx.value)?.label ?? ctx?.value ?? "";
  return <span>{label}</span>;
}

export function SelectContent({
  className,
  children,
}: {
  className?: string;
  children: React.ReactNode;
}) {
  const ctx = React.useContext(SelectContext);
  if (!ctx?.open) return null;
  return (
    <div
      role="listbox"
      className={cn(
        "absolute top-full right-0 z-50 mt-1 min-w-full rounded-lg border bg-popover p-1 text-popover-foreground shadow-md",
        className
      )}
    >
      {children}
    </div>
  );
}

export function SelectItem({
  value,
  children,
}: {
  value: string;
  children: React.ReactNode;
}) {
  const ctx = React.useContext(SelectContext);
  const selected = ctx?.value === value;
  return (
    <button
      type="button"
      role="option"
      aria-selected={selected}
      onClick={() => {
        ctx?.onValueChange(value);
        ctx?.setOpen(false);
      }}
      className="relative flex w-full cursor-default items-center rounded-md py-1.5 pr-7 pl-2 text-left text-sm outline-hidden select-none hover:bg-accent hover:text-accent-foreground"
    >
      <span>{children}</span>
      {selected ? <Check className="absolute right-2 size-3.5" /> : null}
    </button>
  );
}
