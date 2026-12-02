import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { BRUSH_KINDS } from "./workspace";

export interface KeybindDef {
  id: string;
  label: string;
  description: string;
  group: "Navigation" | "Sketch tools" | "Board";
  input: "pointer" | "wheel" | "key";
  default: string;
}

const BRUSH_DEFAULT_KEYS: Record<string, string> = {
  pen: "KeyP",
  highlighter: "KeyH",
  calligraphy: "KeyC",
  fountain: "KeyF",
  quill: "KeyQ",
  bamboo: "KeyB",
  suede: "KeyU",
  charcoal: "KeyD",
};

export const KEYBIND_DEFS: KeybindDef[] = [
  {
    id: "pan",
    label: "Pan the board",
    description: "Hold and drag to move around the board.",
    group: "Navigation",
    input: "pointer",
    default: "Mouse1",
  },
  {
    id: "zoom",
    label: "Zoom",
    description: "Zooms toward the pointer.",
    group: "Navigation",
    input: "wheel",
    default: "Wheel",
  },
  {
    id: "zoomIn",
    label: "Zoom in",
    description: "One step closer.",
    group: "Navigation",
    input: "key",
    default: "Equal",
  },
  {
    id: "zoomOut",
    label: "Zoom out",
    description: "One step back.",
    group: "Navigation",
    input: "key",
    default: "Minus",
  },
  {
    id: "resetView",
    label: "Reset view",
    description: "Back to 100% at the top left.",
    group: "Navigation",
    input: "key",
    default: "Digit0",
  },
  {
    id: "sketch",
    label: "Show or hide sketch tools",
    description: "Opens the second toolbar.",
    group: "Sketch tools",
    input: "key",
    default: "KeyS",
  },
  {
    id: "tool.hand",
    label: "Select tool",
    description: "Select and move cards and sketches instead of drawing.",
    group: "Sketch tools",
    input: "key",
    default: "KeyV",
  },
  ...BRUSH_KINDS.map((brush) => ({
    id: `tool.${brush.value}`,
    label: `${brush.label} brush`,
    description: brush.hint,
    group: "Sketch tools" as const,
    input: "key" as const,
    default: BRUSH_DEFAULT_KEYS[brush.value] ?? "",
  })),
  {
    id: "tool.eraser",
    label: "Eraser",
    description: "Wipes like chalk, or removes whole strokes.",
    group: "Sketch tools",
    input: "key",
    default: "KeyE",
  },
  {
    id: "undo",
    label: "Undo last stroke",
    description: "Removes the newest stroke.",
    group: "Sketch tools",
    input: "key",
    default: "Ctrl+KeyZ",
  },
  {
    id: "newCard",
    label: "New card",
    description: "Adds a card in the middle of the view.",
    group: "Board",
    input: "key",
    default: "KeyN",
  },
  {
    id: "newSticky",
    label: "New sticky",
    description: "Adds a sticky note.",
    group: "Board",
    input: "key",
    default: "Shift+KeyN",
  },
  {
    id: "newLabel",
    label: "New label",
    description: "Adds a text label.",
    group: "Board",
    input: "key",
    default: "KeyT",
  },
  {
    id: "connect",
    label: "Connect cards",
    description: "Then pick two cards to draw an arrow.",
    group: "Board",
    input: "key",
    default: "KeyL",
  },
  {
    id: "deleteSelected",
    label: "Delete selection",
    description: "Removes the selected card or link.",
    group: "Board",
    input: "key",
    default: "Delete",
  },
];

export const DEFAULT_KEYBINDS: Record<string, string> = Object.fromEntries(
  KEYBIND_DEFS.map((d) => [d.id, d.default])
);

const modifierPrefix = (e: { ctrlKey: boolean; altKey: boolean; shiftKey: boolean; metaKey: boolean }) =>
  (e.ctrlKey ? "Ctrl+" : "") +
  (e.altKey ? "Alt+" : "") +
  (e.shiftKey ? "Shift+" : "") +
  (e.metaKey ? "Meta+" : "");

const MODIFIER_CODES = [
  "ControlLeft",
  "ControlRight",
  "ShiftLeft",
  "ShiftRight",
  "AltLeft",
  "AltRight",
  "MetaLeft",
  "MetaRight",
];

export const eventToKeybind = (e: KeyboardEvent): string | null =>
  MODIFIER_CODES.includes(e.code) ? null : `${modifierPrefix(e)}${e.code}`;

export const pointerEventToKeybind = (e: React.PointerEvent | PointerEvent): string =>
  `${modifierPrefix(e)}Mouse${e.button}`;

export const wheelEventToKeybind = (e: WheelEvent): string =>
  `${modifierPrefix(e)}Wheel`;

const KEY_LABELS: Record<string, string> = {
  Space: "Space",
  Escape: "Esc",
  Delete: "Delete",
  Backspace: "Backspace",
  Enter: "Enter",
  Tab: "Tab",
  Equal: "=",
  Minus: "-",
  BracketLeft: "[",
  BracketRight: "]",
  Comma: ",",
  Period: ".",
  Slash: "/",
  Backslash: "\\",
  Semicolon: ";",
  Quote: "'",
  Backquote: "`",
  ArrowUp: "Up",
  ArrowDown: "Down",
  ArrowLeft: "Left",
  ArrowRight: "Right",
};

const MOUSE_LABELS: Record<string, string> = {
  0: "Left click",
  1: "Middle mouse",
  2: "Right click",
  3: "Back button",
  4: "Forward button",
};

export function formatKeybindParts(binding: string): string[] {
  if (binding === "") return [];
  return binding.split("+").map((part) => {
    if (part.startsWith("Mouse")) {
      const btn = part.slice(5);
      return MOUSE_LABELS[btn] ?? `Button ${btn}`;
    }
    if (part === "Wheel") return "Scroll wheel";
    if (part.startsWith("Key")) return part.slice(3);
    if (part.startsWith("Digit")) return part.slice(5);
    if (part.startsWith("Numpad")) return `Num ${part.slice(6)}`;
    return KEY_LABELS[part] ?? part;
  });
}

export const formatKeybind = (binding: string): string =>
  formatKeybindParts(binding).join(" + ") || "Unbound";

const STORAGE_KEY = "workspace-keybinds";

interface KeybindsContextValue {
  bindings: Record<string, string>;
  get: (id: string) => string;
  assign: (id: string, binding: string) => string[];
  reset: (id: string) => void;
  resetAll: () => void;
}

const KeybindsContext = createContext<KeybindsContextValue | null>(null);

function saveBindings(bindings: Record<string, string>) {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(bindings));
  } catch {
    // ignore storage errors
  }
}

export function KeybindsProvider({ children }: { children: React.ReactNode }) {
  const [bindings, setBindings] = useState<Record<string, string>>(DEFAULT_KEYBINDS);

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (raw === null) return;
      const parsed = JSON.parse(raw);
      if (typeof parsed !== "object" || !parsed) return;
      const next = { ...DEFAULT_KEYBINDS };
      for (const [key, val] of Object.entries(parsed)) {
        if (key in DEFAULT_KEYBINDS && typeof val === "string") {
          next[key] = val;
        }
      }
      setBindings(next);
    } catch {
      // ignore storage errors
    }
  }, []);

  const get = useCallback((id: string) => bindings[id] ?? "", [bindings]);

  const assign = useCallback(
    (id: string, binding: string) => {
      const conflicts = KEYBIND_DEFS.filter(
        (d) => d.id !== id && binding !== "" && bindings[d.id] === binding
      );
      const next = { ...bindings, [id]: binding };
      for (const c of conflicts) {
        next[c.id] = "";
      }
      setBindings(next);
      saveBindings(next);
      return conflicts.map((c) => c.label);
    },
    [bindings]
  );

  const reset = useCallback(
    (id: string) => {
      const def = DEFAULT_KEYBINDS[id] ?? "";
      const next = { ...bindings };
      for (const d of KEYBIND_DEFS) {
        if (d.id !== id && def !== "" && next[d.id] === def) {
          next[d.id] = "";
        }
      }
      next[id] = def;
      setBindings(next);
      saveBindings(next);
    },
    [bindings]
  );

  const resetAll = useCallback(() => {
    setBindings(DEFAULT_KEYBINDS);
    saveBindings(DEFAULT_KEYBINDS);
  }, []);

  const value = useMemo(
    () => ({ bindings, get, assign, reset, resetAll }),
    [bindings, get, assign, reset, resetAll]
  );

  return <KeybindsContext.Provider value={value}>{children}</KeybindsContext.Provider>;
}

export function useKeybinds(): KeybindsContextValue {
  const ctx = useContext(KeybindsContext);
  if (ctx === null) {
    throw new Error("useKeybinds needs a KeybindsProvider above it");
  }
  return ctx;
}
