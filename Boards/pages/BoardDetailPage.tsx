import React, { useEffect, useRef, useState } from "react";
import {
  ArrowLeft,
  Brush,
  Cable,
  ChevronDown,
  Cloud,
  Eraser,
  Feather,
  Highlighter,
  Lasso,
  Minus,
  MousePointer2,
  Pen,
  PenLine,
  PenTool,
  Pencil,
  Plus,
  RotateCcw,
  ScanSearch,
  Spline,
  Square,
  SquareDashed,
  StickyNote,
  Trash2,
  Type,
  Undo2,
} from "lucide-react";
import { toast } from "sonner";
import { PurgeDialog } from "@/components/PurgeDialog";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { EmptyState } from "@/components/ui/empty-state";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  eventToKeybind,
  formatKeybind,
  pointerEventToKeybind,
  useKeybinds,
  wheelEventToKeybind,
} from "@/lib/keybinds";
import { cn } from "@/lib/utils";
import {
  BOARD_STATUSES,
  BRUSH_KINDS,
  INK_COLORS,
  boardFilePath,
  useWorkspace,
  type Board,
  type BoardCard,
  type BoardStatus,
  type BoardStroke,
  type BrushKind,
  type CardKind,
  type CardTone,
  type InkColor,
  type StrokePoint,
} from "@/lib/workspace";

const STROKE_COLOR_CLASS: Record<InkColor, string> = {
  foreground: "stroke-foreground",
  primary: "stroke-primary",
  destructive: "stroke-destructive",
  "chart-2": "stroke-chart-2",
  "chart-3": "stroke-chart-3",
};

const FILL_COLOR_CLASS: Record<InkColor, string> = {
  foreground: "fill-foreground",
  primary: "fill-primary",
  destructive: "fill-destructive",
  "chart-2": "fill-chart-2",
  "chart-3": "fill-chart-3",
};

const INK_BG_CLASS: Record<InkColor, string> = {
  foreground: "bg-foreground",
  primary: "bg-primary",
  destructive: "bg-destructive",
  "chart-2": "bg-chart-2",
  "chart-3": "bg-chart-3",
};

const round1 = (n: number) => Math.round(n * 10) / 10;

const pseudoRand = (i: number, seed: number) => {
  const x = Math.sin(i * 12.9898 + seed * 78.233) * 43758.5453;
  return x - Math.floor(x);
};

const hashString = (s: string) =>
  Array.from(s).reduce((acc, ch) => (acc * 31 + ch.charCodeAt(0)) % 9973, 7);

const taper = (idx: number, lastIdx: number, len: number) =>
  Math.min(1, (idx + 1) / len, (lastIdx - idx) / len);

const pointsToPath = (pts: StrokePoint[]) => {
  const [first, ...rest] = pts;
  if (first === undefined) return "";
  return (
    `M${round1(first.x)} ${round1(first.y)}` +
    rest.map((p) => ` L${round1(p.x)} ${round1(p.y)}`).join("") +
    (rest.length === 0 ? " l0.1 0" : "")
  );
};

function nibPolygonPath(pts: StrokePoint[], angleDeg: number, width: number) {
  const rad = (angleDeg * Math.PI) / 180;
  const dx = (Math.cos(rad) * width) / 2;
  const dy = (-Math.sin(rad) * width) / 2;
  const single = pts.length === 1 ? pts[0] : undefined;
  const list = single === undefined ? pts : [single, { x: single.x + 0.1, y: single.y }];
  let d = "";
  for (let i = 0; i < list.length - 1; i++) {
    const a = list[i];
    const b = list[i + 1];
    if (a === undefined || b === undefined) continue;
    const quad = [
      { x: a.x + dx, y: a.y + dy },
      { x: b.x + dx, y: b.y + dy },
      { x: b.x - dx, y: b.y - dy },
      { x: a.x - dx, y: a.y - dy },
    ];
    const ordered = (b.x - a.x) * dy - (b.y - a.y) * dx < 0 ? [...quad].reverse() : quad;
    d += ordered.map((p, idx) => `${idx === 0 ? "M" : "L"}${round1(p.x)} ${round1(p.y)}`).join(" ");
    d += " Z ";
  }
  return d;
}

function StrokePath({ s }: { s: BoardStroke }) {
  const pts = s.points;
  const n = pts.length;
  const seed = hashString(s.id);
  const strokeClass = STROKE_COLOR_CLASS[s.color] ?? "stroke-foreground";
  const fillClass = FILL_COLOR_CLASS[s.color] ?? "fill-foreground";
  const baseProps = {
    fill: "none",
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
    className: strokeClass,
  };

  if (s.kind === "highlighter") {
    return (
      <path
        d={pointsToPath(pts)}
        {...baseProps}
        strokeWidth={s.width * 4}
        strokeLinecap="square"
        opacity={0.35}
      />
    );
  }

  if (s.kind === "calligraphy" || s.kind === "quill") {
    const isCal = s.kind === "calligraphy";
    return (
      <path
        d={nibPolygonPath(pts, isCal ? 45 : 68, s.width * (isCal ? 3.4 : 2.4))}
        className={`${fillClass} ${strokeClass}`}
        strokeWidth={isCal ? 0.8 : 0.5}
        strokeLinejoin="round"
      />
    );
  }

  if (s.kind === "fountain" || s.kind === "bamboo") {
    let w = s.width;
    const segs = pts.slice(1).map((p, i) => {
      const prev = pts[i];
      if (prev === undefined) return null;
      const dist = Math.hypot(p.x - prev.x, p.y - prev.y);
      let sw: number;
      if (s.kind === "fountain") {
        const target = Math.min(1.8, Math.max(0.35, 1.9 - dist / 5)) * s.width;
        w = w * 0.65 + target * 0.35;
        sw = w * (0.35 + 0.65 * taper(i, n - 1, 4));
      } else {
        sw = s.width * 1.8 * (0.15 + 0.85 * taper(i, n - 1, 10)) * (0.8 + 0.4 * pseudoRand(i, seed));
      }
      return (
        <path
          key={i}
          d={`M${round1(prev.x)} ${round1(prev.y)} L${round1(p.x)} ${round1(p.y)}`}
          strokeWidth={Math.max(0.6, sw)}
        />
      );
    });
    return (
      <g {...baseProps}>
        {n === 1 ? <path d={pointsToPath(pts)} strokeWidth={s.width} /> : segs}
      </g>
    );
  }

  if (s.kind === "suede") {
    return (
      <g {...baseProps}>
        {[
          { k: 4.2, o: 0.14 },
          { k: 3.2, o: 0.2 },
          { k: 2.2, o: 0.28 },
          { k: 1.2, o: 0.36 },
        ].map((layer) => (
          <path
            key={layer.k}
            d={pointsToPath(pts)}
            strokeWidth={s.width * layer.k}
            strokeOpacity={layer.o}
          />
        ))}
      </g>
    );
  }

  if (s.kind === "charcoal") {
    return (
      <g {...baseProps}>
        {[0, 1, 2].map((layer) => (
          <path
            key={layer}
            d={pointsToPath(
              pts.map((p, idx) => ({
                x: p.x + (pseudoRand(idx, seed + layer) - 0.5) * s.width * 1.4,
                y: p.y + (pseudoRand(idx, seed + layer + 5) - 0.5) * s.width * 1.4,
              }))
            )}
            strokeWidth={s.width * 0.8}
            strokeOpacity={0.55}
            strokeDasharray={`${round1(s.width * (2 + layer))} ${round1(s.width * 0.7)}`}
          />
        ))}
      </g>
    );
  }

  return <path d={pointsToPath(pts)} {...baseProps} strokeWidth={s.width} />;
}

const distToSegment = (p: StrokePoint, a: StrokePoint, b: StrokePoint) => {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const len2 = dx * dx + dy * dy;
  const t = len2 === 0 ? 0 : Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / len2));
  return Math.hypot(p.x - (a.x + t * dx), p.y - (a.y + t * dy));
};

function hitsStroke(s: BoardStroke, pt: StrokePoint, radius: number) {
  const threshold = radius + s.width * (s.kind === "highlighter" ? 2 : 1.5);
  return s.points.some((p, i) => distToSegment(pt, p, s.points[i + 1] ?? p) <= threshold);
}

const BRUSH_ICONS: Record<BrushKind, typeof Pen> = {
  pen: Pencil,
  highlighter: Highlighter,
  calligraphy: PenTool,
  fountain: Pen,
  quill: Feather,
  bamboo: Brush,
  suede: Cloud,
  charcoal: Spline,
};

const SKETCH_TOOLS = [
  {
    value: "hand",
    label: "Select",
    hint: "Select and move cards and sketches",
    icon: MousePointer2,
  },
  ...BRUSH_KINDS.map((b) => ({
    value: b.value,
    label: b.label,
    hint: b.hint,
    icon: BRUSH_ICONS[b.value],
  })),
  {
    value: "eraser",
    label: "Eraser",
    hint: "Wipes like chalk, or removes whole strokes",
    icon: Eraser,
  },
];

const STROKE_WIDTHS = [2, 4, 8];

type SelectMode = "click" | "box" | "lasso";

const SELECT_MODES: { value: SelectMode; label: string; hint: string; icon: typeof MousePointer2 }[] = [
  {
    value: "click",
    label: "Click to select",
    hint: "Click a card, or drag on empty space for a box",
    icon: MousePointer2,
  },
  {
    value: "box",
    label: "Box select",
    hint: "Drag a rectangle anywhere",
    icon: SquareDashed,
  },
  {
    value: "lasso",
    label: "Lasso select",
    hint: "Draw a loop around what you want",
    icon: Lasso,
  },
];

interface MultiSelection {
  cards: string[];
  strokes: string[];
}

const EMPTY_SELECTION: MultiSelection = { cards: [], strokes: [] };

function pointInPolygon(pt: StrokePoint, poly: StrokePoint[]) {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const a = poly[i];
    const b = poly[j];
    if (
      a !== undefined &&
      b !== undefined &&
      a.y > pt.y !== b.y > pt.y &&
      pt.x < ((b.x - a.x) * (pt.y - a.y)) / (b.y - a.y) + a.x
    ) {
      inside = !inside;
    }
  }
  return inside;
}

function marqueePolygon(m: { mode: "box" | "lasso"; pts: StrokePoint[] }): StrokePoint[] {
  const first = m.pts[0];
  const last = m.pts[m.pts.length - 1];
  if (m.mode === "lasso" || first === undefined || last === undefined) return m.pts;
  return [first, { x: last.x, y: first.y }, last, { x: first.x, y: last.y }];
}

function strokeBBox(s: BoardStroke) {
  const xs = s.points.map((p) => p.x);
  const ys = s.points.map((p) => p.y);
  const pad = s.width + 2;
  const x = Math.min(...xs) - pad;
  const y = Math.min(...ys) - pad;
  return { x, y, w: Math.max(...xs) + pad - x, h: Math.max(...ys) + pad - y };
}

const TONE_CLASS: Record<CardTone, string> = {
  plain: "bg-card",
  accent: "bg-accent",
  primary: "bg-primary/15",
  muted: "bg-muted",
};

const TONES: CardTone[] = ["plain", "accent", "primary", "muted"];

function edgeAnchor(from: BoardCard, to: BoardCard): StrokePoint {
  const cx = from.x + from.w / 2;
  const cy = from.y + from.h / 2;
  const dx = to.x + to.w / 2 - cx;
  const dy = to.y + to.h / 2 - cy;
  if (dx === 0 && dy === 0) return { x: cx, y: cy };
  const t = Math.min(from.w / 2 / Math.abs(dx || 1e-9), from.h / 2 / Math.abs(dy || 1e-9));
  return { x: cx + dx * t, y: cy + dy * t };
}

let strokeSeq = 0;
const newStrokeId = () => {
  strokeSeq += 1;
  return `s${Date.now().toString(36)}${strokeSeq.toString(36)}`;
};

const clampZoom = (z: number) => Math.min(3, Math.max(0.3, z));

type DragState =
  | { type: "pan"; sx: number; sy: number; ox: number; oy: number }
  | {
      type: "group";
      sx: number;
      sy: number;
      cards: { id: string; ox: number; oy: number }[];
      strokes: string[];
      moved: boolean;
    }
  | { type: "card"; id: string; sx: number; sy: number; ox: number; oy: number; moved: boolean };

function CardBody({ card }: { card: BoardCard }) {
  if (card.kind !== "card") {
    return <span className="whitespace-pre-wrap">{card.text}</span>;
  }
  const [title = "", ...rest] = card.text.split("\n");
  return (
    <>
      <p className="font-medium">{title}</p>
      <p className="mt-1 whitespace-pre-wrap text-muted-foreground">{rest.join("\n")}</p>
    </>
  );
}

function BoardCanvas({ board }: { board: Board }) {
  const { addCard, patchCard, removeCard, addEdge, removeEdge, setStrokes } = useWorkspace();
  const { get: getKeybind } = useKeybinds();

  const [sketchOpen, setSketchOpen] = useState(false);
  const [activeTool, setActiveTool] = useState<string>("pen");
  const [inkColor, setInkColor] = useState<InkColor>("foreground");
  const [strokeWidth, setStrokeWidth] = useState<number>(4);
  const [liveStroke, setLiveStroke] = useState<BoardStroke | null>(null);
  const liveStrokeRef = useRef<BoardStroke | null>(null);

  const strokes = board.strokes ?? [];
  const strokesRef = useRef<BoardStroke[]>(strokes);
  useEffect(() => {
    strokesRef.current = board.strokes ?? [];
  }, [board.strokes]);

  const [eraserMode, setEraserMode] = useState<"rub" | "stroke">("rub");
  const [eraserCursor, setEraserCursor] = useState<StrokePoint | null>(null);
  const isDrawing = sketchOpen && activeTool !== "hand";

  const [selectMode, setSelectMode] = useState<SelectMode>("click");
  const [multiSel, setMultiSel] = useState<MultiSelection>(EMPTY_SELECTION);
  const [marquee, setMarquee] = useState<{ mode: "box" | "lasso"; pts: StrokePoint[] } | null>(
    null
  );
  const marqueeRef = useRef<{ mode: "box" | "lasso"; pts: StrokePoint[] } | null>(null);
  const [groupStrokeOffset, setGroupStrokeOffset] = useState<StrokePoint | null>(null);
  const multiCount = multiSel.cards.length + multiSel.strokes.length;

  const [view, setView] = useState({ x: 40, y: 40, z: 1 });
  const [selectedCardId, setSelectedCardId] = useState<string | null>(null);
  const [editingCardId, setEditingCardId] = useState<string | null>(null);
  const [connectMode, setConnectMode] = useState(false);
  const [connectFromId, setConnectFromId] = useState<string | null>(null);
  const [selectedEdgeId, setSelectedEdgeId] = useState<string | null>(null);
  const [isPanning, setIsPanning] = useState(false);

  const dragRef = useRef<DragState | null>(null);
  const canvasRef = useRef<HTMLDivElement>(null);
  const heldKeysRef = useRef<Map<string, string>>(new Map());

  const panBinding = getKeybind("pan");
  const zoomBinding = getKeybind("zoom");
  const activeToolMeta = SKETCH_TOOLS.find((t) => t.value === activeTool);
  const selectedCard = board.cards.find((c) => c.id === selectedCardId);

  const zoomAt = (factor: number, cx: number, cy: number) =>
    setView((v) => {
      const nextZ = clampZoom(v.z * factor);
      const ratio = nextZ / v.z;
      return {
        z: nextZ,
        x: cx - (cx - v.x) * ratio,
        y: cy - (cy - v.y) * ratio,
      };
    });

  const zoomCenter = (factor: number) => {
    const rect = canvasRef.current?.getBoundingClientRect();
    zoomAt(factor, (rect?.width ?? 800) / 2, (rect?.height ?? 500) / 2);
  };

  const spawnCard = (kind: CardKind) => {
    const rect = canvasRef.current?.getBoundingClientRect();
    const w = rect?.width ?? 800;
    const h = rect?.height ?? 500;
    const offset = (board.cards.length % 5) * 24;
    const x = (w / 2 - view.x) / view.z - 90 + offset;
    const y = (h / 2 - view.y) / view.z - 60 + offset;
    const id = addCard(board.id, kind, Math.round(x), Math.round(y));
    setSelectedCardId(id);
    setSelectedEdgeId(null);
  };

  const deleteMultiSelection = () => {
    for (const cid of multiSel.cards) {
      removeCard(board.id, cid);
    }
    if (multiSel.strokes.length > 0) {
      setStrokes(
        board.id,
        strokes.filter((s) => !multiSel.strokes.includes(s.id))
      );
    }
    setMultiSel(EMPTY_SELECTION);
  };

  const selectModeMeta = SELECT_MODES.find((m) => m.value === selectMode) ?? SELECT_MODES[0]!;
  const SelectModeIcon = selectModeMeta.icon;
  const handKeyLabel = formatKeybind(getKeybind("tool.hand"));

  const chooseSelectMode = (mode: SelectMode) => {
    setSelectMode(mode);
    setConnectMode(false);
    setConnectFromId(null);
    setActiveTool("hand");
  };

  const toggleConnect = () => {
    setConnectMode((c) => !c);
    setConnectFromId(null);
    setSketchOpen(false);
  };

  const runAction = (actionId: string) => {
    switch (actionId) {
      case "sketch":
        setSketchOpen((s) => !s);
        setConnectMode(false);
        setConnectFromId(null);
        return;
      case "zoomIn":
        zoomCenter(1.2);
        return;
      case "zoomOut":
        zoomCenter(1 / 1.2);
        return;
      case "resetView":
        setView({ x: 40, y: 40, z: 1 });
        return;
      case "undo":
        if (strokes.length > 0) {
          setStrokes(board.id, strokes.slice(0, -1));
        }
        return;
      case "newCard":
        spawnCard("card");
        return;
      case "newSticky":
        spawnCard("sticky");
        return;
      case "newLabel":
        spawnCard("label");
        return;
      case "connect":
        toggleConnect();
        return;
      case "deleteSelected":
        if (multiCount > 0) {
          deleteMultiSelection();
        } else if (selectedCard !== undefined) {
          removeCard(board.id, selectedCard.id);
          setSelectedCardId(null);
        } else if (selectedEdgeId !== null) {
          removeEdge(board.id, selectedEdgeId);
          setSelectedEdgeId(null);
        }
        return;
      default: {
        const tool = SKETCH_TOOLS.find((t) => `tool.${t.value}` === actionId);
        if (tool !== undefined) {
          if (tool.value !== "hand") setSketchOpen(true);
          setConnectMode(false);
          setConnectFromId(null);
          setActiveTool(tool.value);
        }
      }
    }
  };

  useEffect(() => {
    const actionIds = [
      "sketch",
      "zoomIn",
      "zoomOut",
      "resetView",
      "undo",
      "newCard",
      "newSticky",
      "newLabel",
      "connect",
      "deleteSelected",
      ...SKETCH_TOOLS.map((t) => `tool.${t.value}`),
    ];

    const onKeyDown = (e: KeyboardEvent) => {
      const kb = eventToKeybind(e);
      heldKeysRef.current.set(e.code, kb ?? "");
      const target = e.target;
      if (
        (target instanceof HTMLElement &&
          (target.isContentEditable ||
            target.tagName === "INPUT" ||
            target.tagName === "TEXTAREA" ||
            target.tagName === "SELECT")) ||
        kb === null
      ) {
        return;
      }
      const matched = actionIds.find((id) => getKeybind(id) === kb);
      if (matched !== undefined) {
        if (e.repeat && matched !== "zoomIn" && matched !== "zoomOut" && matched !== "undo") {
          return;
        }
        e.preventDefault();
        runAction(matched);
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      heldKeysRef.current.delete(e.code);
    };

    const onBlur = () => {
      heldKeysRef.current.clear();
    };

    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    window.addEventListener("blur", onBlur);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
      window.removeEventListener("blur", onBlur);
    };
  });

  useEffect(() => {
    const el = canvasRef.current;
    if (el === null) return;
    const onWheel = (e: WheelEvent) => {
      if (zoomBinding === "" || wheelEventToKeybind(e) !== zoomBinding) return;
      e.preventDefault();
      const rect = el.getBoundingClientRect();
      zoomAt(e.deltaY < 0 ? 1.1 : 1 / 1.1, e.clientX - rect.left, e.clientY - rect.top);
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, [zoomBinding]);

  const toCanvasPoint = (e: React.PointerEvent<Element>): StrokePoint => {
    const rect = canvasRef.current?.getBoundingClientRect() ?? e.currentTarget.getBoundingClientRect();
    return {
      x: Math.round(((e.clientX - rect.left - view.x) / view.z) * 10) / 10,
      y: Math.round(((e.clientY - rect.top - view.y) / view.z) * 10) / 10,
    };
  };

  const onPointerDownCapture = (e: React.PointerEvent<HTMLDivElement>) => {
    if (panBinding === "") return;
    const matched = panBinding.includes("Mouse")
      ? pointerEventToKeybind(e) === panBinding
      : e.button === 0 && Array.from(heldKeysRef.current.values()).includes(panBinding);
    if (!matched) return;
    e.preventDefault();
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
    dragRef.current = {
      type: "pan",
      sx: e.clientX,
      sy: e.clientY,
      ox: view.x,
      oy: view.y,
    };
    setIsPanning(true);
  };

  const isSelectActive = !isDrawing && !connectMode;
  const activeMarqueeMode: "box" | "lasso" = selectMode === "lasso" ? "lasso" : "box";

  const onCanvasPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0) return;
    const isBg =
      e.target === e.currentTarget ||
      (e.target instanceof SVGElement && e.target.dataset.bg === "1");
    if (!isBg && (!isSelectActive || selectMode === "click")) return;
    setSelectedCardId(null);
    setSelectedEdgeId(null);
    setEditingCardId(null);
    setConnectFromId(null);
    setMultiSel(EMPTY_SELECTION);
    if (!isSelectActive) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    const nextMarquee = { mode: activeMarqueeMode, pts: [toCanvasPoint(e)] };
    marqueeRef.current = nextMarquee;
    setMarquee(nextMarquee);
  };

  const finishMarquee = () => {
    const m = marqueeRef.current;
    marqueeRef.current = null;
    setMarquee(null);
    if (m === null || m.pts.length < 3) return;
    const poly = marqueePolygon(m);
    const hitCards = board.cards.filter((c) =>
      [
        { x: c.x + c.w / 2, y: c.y + c.h / 2 },
        { x: c.x, y: c.y },
        { x: c.x + c.w, y: c.y },
        { x: c.x, y: c.y + c.h },
        { x: c.x + c.w, y: c.y + c.h },
      ].some((pt) => pointInPolygon(pt, poly))
    );
    const hitStrokes = strokes.filter((s) => s.points.some((pt) => pointInPolygon(pt, poly)));
    setMultiSel({
      cards: hitCards.map((c) => c.id),
      strokes: hitStrokes.map((s) => s.id),
    });
    if (hitCards.length === 1 && hitStrokes.length === 0) {
      setSelectedCardId(hitCards[0]?.id ?? null);
      setMultiSel(EMPTY_SELECTION);
    }
  };

  const onCanvasPointerMove = (e: React.PointerEvent<Element>) => {
    const m = marqueeRef.current;
    if (m !== null) {
      const pt = toCanvasPoint(e);
      const next = {
        ...m,
        pts: m.mode === "lasso" ? [...m.pts, pt] : [m.pts[0] ?? pt, pt],
      };
      marqueeRef.current = next;
      setMarquee(next);
      return;
    }
    const drag = dragRef.current;
    if (drag === null) return;
    if (drag.type === "pan") {
      setView((v) => ({
        ...v,
        x: drag.ox + e.clientX - drag.sx,
        y: drag.oy + e.clientY - drag.sy,
      }));
    } else if (drag.type === "group") {
      const dx = (e.clientX - drag.sx) / view.z;
      const dy = (e.clientY - drag.sy) / view.z;
      if (Math.abs(dx) + Math.abs(dy) > 2) drag.moved = true;
      for (const c of drag.cards) {
        patchCard(board.id, c.id, {
          x: Math.round(c.ox + dx),
          y: Math.round(c.oy + dy),
        });
      }
      if (drag.strokes.length > 0) {
        setGroupStrokeOffset({ x: dx, y: dy });
      }
    } else {
      const dx = (e.clientX - drag.sx) / view.z;
      const dy = (e.clientY - drag.sy) / view.z;
      if (Math.abs(dx) + Math.abs(dy) > 2) drag.moved = true;
      patchCard(board.id, drag.id, {
        x: Math.round(drag.ox + dx),
        y: Math.round(drag.oy + dy),
      });
    }
  };

  const onCanvasPointerUp = () => {
    const drag = dragRef.current;
    if (drag?.type === "group" && groupStrokeOffset !== null) {
      const { x: ox, y: oy } = groupStrokeOffset;
      setStrokes(
        board.id,
        strokes.map((s) =>
          drag.strokes.includes(s.id)
            ? { ...s, points: s.points.map((p) => ({ x: p.x + ox, y: p.y + oy })) }
            : s
        )
      );
    }
    setGroupStrokeOffset(null);
    if (marqueeRef.current !== null) finishMarquee();
    dragRef.current = null;
    setIsPanning(false);
  };

  const onCardPointerDown = (e: React.PointerEvent<HTMLDivElement>, card: BoardCard) => {
    if (isSelectActive && selectMode !== "click") return;
    e.stopPropagation();
    if (editingCardId === card.id) return;
    if (connectMode) {
      if (connectFromId === null) {
        setConnectFromId(card.id);
      } else if (connectFromId !== card.id) {
        addEdge(board.id, connectFromId, card.id);
        setConnectFromId(null);
        setConnectMode(false);
      }
      return;
    }
    e.currentTarget.setPointerCapture(e.pointerId);
    if (multiSel.cards.includes(card.id)) {
      dragRef.current = {
        type: "group",
        sx: e.clientX,
        sy: e.clientY,
        cards: board.cards
          .filter((c) => multiSel.cards.includes(c.id))
          .map((c) => ({ id: c.id, ox: c.x, oy: c.y })),
        strokes: multiSel.strokes,
        moved: false,
      };
    } else {
      setMultiSel(EMPTY_SELECTION);
      setSelectedCardId(card.id);
      setSelectedEdgeId(null);
      dragRef.current = {
        type: "card",
        id: card.id,
        sx: e.clientX,
        sy: e.clientY,
        ox: card.x,
        oy: card.y,
        moved: false,
      };
    }
  };

  const eraserRadius = strokeWidth * 3;

  const applyEraser = (pt: StrokePoint) => {
    const r = eraserRadius;
    const current = strokesRef.current;
    let changed = false;
    const next: BoardStroke[] = [];
    for (const s of current) {
      if (!hitsStroke(s, pt, r)) {
        next.push(s);
        continue;
      }
      changed = true;
      if (eraserMode === "stroke") continue;
      const step = Math.max(r / 2, 1);
      const densified: StrokePoint[] = [];
      s.points.forEach((p, idx) => {
        densified.push(p);
        const nxt = s.points[idx + 1];
        if (nxt === undefined) return;
        const count = Math.floor(Math.hypot(nxt.x - p.x, nxt.y - p.y) / step);
        for (let k = 1; k <= count; k++) {
          const t = k / (count + 1);
          densified.push({
            x: p.x + (nxt.x - p.x) * t,
            y: p.y + (nxt.y - p.y) * t,
          });
        }
      });
      let seg: StrokePoint[] = [];
      let sub = 0;
      const flush = () => {
        if (seg.length >= 2) {
          next.push({ ...s, id: `${s.id}.${sub}`, points: seg });
          sub += 1;
        }
        seg = [];
      };
      for (const p of densified) {
        if (Math.hypot(p.x - pt.x, p.y - pt.y) <= r) {
          flush();
        } else {
          seg.push(p);
        }
      }
      flush();
    }
    if (changed) {
      strokesRef.current = next;
      setStrokes(board.id, next);
    }
  };

  const onDrawPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    const pt = toCanvasPoint(e);
    setSelectedCardId(null);
    setSelectedEdgeId(null);
    if (activeTool === "eraser") {
      applyEraser(pt);
      liveStrokeRef.current = null;
      return;
    }
    if (activeTool === "hand") return;
    const stroke: BoardStroke = {
      id: newStrokeId(),
      kind: activeTool,
      color: inkColor,
      width: strokeWidth,
      points: [pt],
    };
    liveStrokeRef.current = stroke;
    setLiveStroke(stroke);
  };

  const onDrawPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.buttons === 0 || dragRef.current !== null) return;
    const pt = toCanvasPoint(e);
    if (activeTool === "eraser") {
      applyEraser(pt);
      return;
    }
    const cur = liveStrokeRef.current;
    if (cur === null) return;
    const last = cur.points[cur.points.length - 1];
    if (last !== undefined && Math.hypot(pt.x - last.x, pt.y - last.y) < 1.5 / view.z) return;
    const updated: BoardStroke = { ...cur, points: [...cur.points, pt] };
    liveStrokeRef.current = updated;
    setLiveStroke(updated);
  };

  const onDrawPointerUp = () => {
    const cur = liveStrokeRef.current;
    liveStrokeRef.current = null;
    setLiveStroke(null);
    if (cur !== null) {
      setStrokes(board.id, [...strokes, cur]);
    }
  };

  const updateEraserCursor = (e: React.PointerEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    setEraserCursor({ x: e.clientX - rect.left, y: e.clientY - rect.top });
  };

  const panLabel = formatKeybind(panBinding);
  const zoomLabel = formatKeybind(zoomBinding);

  return (
    <div className="flex flex-1 flex-col gap-2">
      {/* Main toolbar */}
      <div className="flex flex-wrap items-center gap-1.5 rounded-lg border bg-card p-1.5">
        <div className="flex items-center">
          <Button
            size="sm"
            className="rounded-r-none"
            variant={isSelectActive ? "secondary" : "ghost"}
            aria-pressed={isSelectActive}
            title={`Select · ${selectModeMeta.label}${handKeyLabel === "Unbound" ? "" : ` (${handKeyLabel})`}`}
            onClick={() => runAction("tool.hand")}
          >
            <SelectModeIcon /> Select
          </Button>
          <DropdownMenu>
            <DropdownMenuTrigger
              render={
                <Button
                  size="icon-sm"
                  className="rounded-l-none"
                  variant={isSelectActive ? "secondary" : "ghost"}
                  aria-label="Selection mode"
                />
              }
            >
              <ChevronDown />
            </DropdownMenuTrigger>
            <DropdownMenuContent align="start" className="w-64">
              <DropdownMenuRadioGroup
                value={selectMode}
                onValueChange={(v) => chooseSelectMode(v as SelectMode)}
              >
                {SELECT_MODES.map((m) => {
                  const Icon = m.icon;
                  return (
                    <DropdownMenuRadioItem key={m.value} value={m.value}>
                      <Icon />
                      <span className="flex flex-col">
                        <span>{m.label}</span>
                        <span className="text-xs text-muted-foreground">{m.hint}</span>
                      </span>
                    </DropdownMenuRadioItem>
                  );
                })}
              </DropdownMenuRadioGroup>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>

        <span className="mx-1 h-5 w-px bg-border" />

        <Button size="sm" variant="ghost" onClick={() => spawnCard("card")}>
          <Square /> Card
        </Button>
        <Button size="sm" variant="ghost" onClick={() => spawnCard("sticky")}>
          <StickyNote /> Sticky
        </Button>
        <Button size="sm" variant="ghost" onClick={() => spawnCard("label")}>
          <Type /> Label
        </Button>

        <span className="mx-1 h-5 w-px bg-border" />

        <Button
          size="sm"
          variant={sketchOpen ? "secondary" : "ghost"}
          aria-pressed={sketchOpen}
          onClick={() => runAction("sketch")}
        >
          <PenLine /> Sketch
        </Button>

        <Button size="sm" variant={connectMode ? "secondary" : "ghost"} onClick={toggleConnect}>
          <Cable />{" "}
          {connectMode
            ? connectFromId === null
              ? "Pick first card"
              : "Pick second card"
            : "Connect"}
        </Button>

        {selectedCard !== undefined ? (
          <>
            {TONES.map((tone) => (
              <button
                key={tone}
                type="button"
                aria-label={`Colour ${tone}`}
                onClick={() => patchCard(board.id, selectedCard.id, { tone })}
                className={cn(
                  "size-6 rounded-full border",
                  TONE_CLASS[tone],
                  selectedCard.tone === tone && "ring-2 ring-ring"
                )}
              />
            ))}
            <Button
              size="sm"
              variant="ghost"
              onClick={() => {
                removeCard(board.id, selectedCard.id);
                setSelectedCardId(null);
              }}
            >
              <Trash2 className="text-destructive" /> Delete card
            </Button>
          </>
        ) : null}

        {multiCount > 0 && multiSel.cards.length > 0
          ? TONES.map((tone) => (
              <button
                key={tone}
                type="button"
                aria-label={`Colour selected cards ${tone}`}
                onClick={() => {
                  for (const cid of multiSel.cards) {
                    patchCard(board.id, cid, { tone });
                  }
                }}
                className={cn("size-6 rounded-full border", TONE_CLASS[tone])}
              />
            ))
          : null}

        {multiCount > 0 ? (
          <Button size="sm" variant="ghost" onClick={deleteMultiSelection}>
            <Trash2 className="text-destructive" /> Delete {multiCount} selected
          </Button>
        ) : null}

        {selectedEdgeId !== null ? (
          <Button
            size="sm"
            variant="ghost"
            onClick={() => {
              removeEdge(board.id, selectedEdgeId);
              setSelectedEdgeId(null);
            }}
          >
            <Trash2 className="text-destructive" /> Remove link
          </Button>
        ) : null}

        <div className="ml-auto flex items-center gap-1">
          <Button
            size="icon-sm"
            variant="ghost"
            aria-label="Zoom out"
            onClick={() => zoomCenter(0.85)}
          >
            <Minus />
          </Button>
          <span className="w-10 text-center text-xs tabular-nums text-muted-foreground">
            {Math.round(view.z * 100)}%
          </span>
          <Button
            size="icon-sm"
            variant="ghost"
            aria-label="Zoom in"
            onClick={() => zoomCenter(1.15)}
          >
            <Plus />
          </Button>
          <Button
            size="icon-sm"
            variant="ghost"
            aria-label="Reset view"
            onClick={() => setView({ x: 40, y: 40, z: 1 })}
          >
            <ScanSearch />
          </Button>
        </div>
      </div>

      {/* Sketch toolbar */}
      {sketchOpen ? (
        <div
          role="toolbar"
          aria-label="Sketch tools"
          className="flex flex-wrap items-center gap-1.5 rounded-lg border bg-card p-1.5"
        >
          <span className="px-1.5 text-xs font-medium text-muted-foreground">Sketch</span>
          {SKETCH_TOOLS.filter((t) => t.value !== "hand").map((tool) => {
            const Icon = tool.icon;
            const keyLabel = formatKeybind(getKeybind(`tool.${tool.value}`));
            return (
              <Button
                key={tool.value}
                size="icon-sm"
                variant={activeTool === tool.value ? "secondary" : "ghost"}
                aria-label={tool.label}
                aria-pressed={activeTool === tool.value}
                title={`${tool.label} · ${tool.hint}${keyLabel === "Unbound" ? "" : ` (${keyLabel})`}`}
                onClick={() => runAction(`tool.${tool.value}`)}
              >
                <Icon />
              </Button>
            );
          })}

          <span className="mx-1 h-5 w-px bg-border" />

          {activeTool === "eraser" ? (
            <>
              <Button
                size="sm"
                variant={eraserMode === "rub" ? "secondary" : "ghost"}
                aria-pressed={eraserMode === "rub"}
                onClick={() => setEraserMode("rub")}
              >
                Rub out
              </Button>
              <Button
                size="sm"
                variant={eraserMode === "stroke" ? "secondary" : "ghost"}
                aria-pressed={eraserMode === "stroke"}
                onClick={() => setEraserMode("stroke")}
              >
                Whole stroke
              </Button>
            </>
          ) : (
            INK_COLORS.map((color) => (
              <button
                key={color}
                type="button"
                aria-label={`Ink ${color}`}
                onClick={() => setInkColor(color)}
                className={cn(
                  "size-6 rounded-full border",
                  INK_BG_CLASS[color],
                  inkColor === color && "ring-2 ring-ring ring-offset-2 ring-offset-card"
                )}
              />
            ))
          )}

          <span className="mx-1 h-5 w-px bg-border" />

          {STROKE_WIDTHS.map((w) => (
            <Button
              key={w}
              size="icon-sm"
              variant={strokeWidth === w ? "secondary" : "ghost"}
              aria-label={activeTool === "eraser" ? `Eraser size ${w}` : `Stroke width ${w}`}
              onClick={() => setStrokeWidth(w)}
            >
              <span
                className="block rounded-full bg-foreground"
                style={{ width: w + 4, height: w + 4 }}
              />
            </Button>
          ))}

          <span className="mx-1 h-5 w-px bg-border" />

          <Button
            size="sm"
            variant="ghost"
            disabled={strokes.length === 0}
            onClick={() => runAction("undo")}
          >
            <Undo2 /> Undo
          </Button>
          <Button
            size="sm"
            variant="ghost"
            disabled={strokes.length === 0}
            onClick={() => setStrokes(board.id, [])}
          >
            <Trash2 className="text-destructive" /> Clear sketch
          </Button>

          {activeToolMeta !== undefined ? (
            <span className="ml-auto hidden text-xs text-muted-foreground md:inline">
              {activeToolMeta.label}: {activeToolMeta.hint}
            </span>
          ) : null}
        </div>
      ) : null}

      {/* Infinite dot-grid canvas */}
      <div
        ref={canvasRef}
        className="relative min-h-[28rem] flex-1 touch-none overflow-hidden rounded-lg border bg-muted/30"
        style={{
          backgroundImage: "radial-gradient(var(--border) 1px, transparent 1px)",
          backgroundSize: `${24 * view.z}px ${24 * view.z}px`,
          backgroundPosition: `${view.x}px ${view.y}px`,
          cursor: isPanning
            ? "grabbing"
            : connectMode || isDrawing || (isSelectActive && selectMode !== "click")
              ? "crosshair"
              : undefined,
        }}
        onPointerDownCapture={onPointerDownCapture}
        onPointerDown={onCanvasPointerDown}
        onPointerMove={onCanvasPointerMove}
        onPointerUp={onCanvasPointerUp}
        onPointerCancel={onCanvasPointerUp}
        onMouseDown={(e) => {
          if (e.button === 1) e.preventDefault();
        }}
        onContextMenu={(e) => {
          if (panBinding.endsWith("Mouse2")) e.preventDefault();
        }}
      >
        <div
          className="absolute top-0 left-0 origin-top-left"
          style={{ transform: `translate(${view.x}px, ${view.y}px) scale(${view.z})` }}
        >
          {/* Edges SVG */}
          <svg
            className="pointer-events-none absolute top-0 left-0 overflow-visible"
            width="1"
            height="1"
          >
            <defs>
              <marker
                id="arrow"
                viewBox="0 0 10 10"
                refX="9"
                refY="5"
                markerWidth="7"
                markerHeight="7"
                orient="auto-start-reverse"
              >
                <path d="M0,0 L10,5 L0,10 z" className="fill-muted-foreground" />
              </marker>
            </defs>
            {board.edges.map((edge) => {
              const fromCard = board.cards.find((c) => c.id === edge.from);
              const toCard = board.cards.find((c) => c.id === edge.to);
              if (fromCard === undefined || toCard === undefined) return null;
              const p1 = edgeAnchor(fromCard, toCard);
              const p2 = edgeAnchor(toCard, fromCard);
              return (
                <g
                  key={edge.id}
                  className="pointer-events-auto cursor-pointer"
                  onPointerDown={(e) => {
                    e.stopPropagation();
                    setSelectedEdgeId(edge.id);
                    setSelectedCardId(null);
                  }}
                >
                  <line
                    x1={p1.x}
                    y1={p1.y}
                    x2={p2.x}
                    y2={p2.y}
                    stroke="transparent"
                    strokeWidth="14"
                  />
                  <line
                    x1={p1.x}
                    y1={p1.y}
                    x2={p2.x}
                    y2={p2.y}
                    strokeWidth={selectedEdgeId === edge.id ? 3 : 2}
                    className={
                      selectedEdgeId === edge.id ? "stroke-primary" : "stroke-muted-foreground"
                    }
                    markerEnd="url(#arrow)"
                  />
                </g>
              );
            })}
          </svg>

          {/* Cards */}
          {board.cards.map((card) => (
            <div
              key={card.id}
              role="group"
              aria-label={card.text.split("\n")[0]}
              onPointerDown={(e) => onCardPointerDown(e, card)}
              onPointerMove={onCanvasPointerMove}
              onPointerUp={onCanvasPointerUp}
              onDoubleClick={() => {
                setEditingCardId(card.id);
                setSelectedCardId(card.id);
              }}
              className={cn(
                "absolute overflow-hidden rounded-lg border p-3 text-sm shadow-sm select-none",
                TONE_CLASS[card.tone],
                card.kind === "label" &&
                  "flex items-center border-transparent bg-transparent text-xl font-semibold shadow-none",
                card.kind === "sticky" && "rotate-1",
                connectMode ? "cursor-crosshair" : "cursor-grab active:cursor-grabbing",
                selectedCardId === card.id && "ring-2 ring-ring",
                multiSel.cards.includes(card.id) && "ring-2 ring-primary",
                connectFromId === card.id && "ring-2 ring-primary"
              )}
              style={{ left: card.x, top: card.y, width: card.w, height: card.h }}
            >
              {editingCardId === card.id ? (
                <textarea
                  autoFocus
                  aria-label="Card text"
                  className="size-full resize-none bg-transparent outline-none"
                  value={card.text}
                  onChange={(e) => patchCard(board.id, card.id, { text: e.target.value })}
                  onBlur={() => setEditingCardId(null)}
                  onPointerDown={(e) => e.stopPropagation()}
                />
              ) : (
                <CardBody card={card} />
              )}
            </div>
          ))}

          {/* Sketch strokes SVG */}
          <svg
            className="pointer-events-none absolute top-0 left-0 overflow-visible"
            width="1"
            height="1"
            aria-hidden="true"
          >
            {strokes.map((s) => {
              if (!multiSel.strokes.includes(s.id)) {
                return <StrokePath key={s.id} s={s} />;
              }
              const box = strokeBBox(s);
              return (
                <g
                  key={s.id}
                  transform={`translate(${groupStrokeOffset?.x ?? 0} ${groupStrokeOffset?.y ?? 0})`}
                >
                  <StrokePath s={s} />
                  <rect
                    x={box.x}
                    y={box.y}
                    width={box.w}
                    height={box.h}
                    rx={4}
                    strokeWidth={1.5 / view.z}
                    strokeDasharray={`${5 / view.z} ${4 / view.z}`}
                    className="pointer-events-auto cursor-grab fill-primary/5 stroke-primary"
                    onPointerDown={(e) => {
                      e.stopPropagation();
                      e.currentTarget.ownerSVGElement?.setPointerCapture(e.pointerId);
                      dragRef.current = {
                        type: "group",
                        sx: e.clientX,
                        sy: e.clientY,
                        cards: board.cards
                          .filter((c) => multiSel.cards.includes(c.id))
                          .map((c) => ({ id: c.id, ox: c.x, oy: c.y })),
                        strokes: multiSel.strokes,
                        moved: false,
                      };
                    }}
                    onPointerMove={onCanvasPointerMove}
                    onPointerUp={onCanvasPointerUp}
                  />
                </g>
              );
            })}
            {liveStroke !== null ? <StrokePath s={liveStroke} /> : null}
          </svg>

          {/* Selection marquee */}
          {marquee !== null && marquee.pts.length > 1 ? (
            <svg
              className="pointer-events-none absolute top-0 left-0 overflow-visible"
              width="1"
              height="1"
              aria-hidden="true"
            >
              <polygon
                points={marqueePolygon(marquee)
                  .map((p) => `${p.x},${p.y}`)
                  .join(" ")}
                strokeWidth={1.5 / view.z}
                strokeDasharray={`${5 / view.z} ${4 / view.z}`}
                className="fill-primary/10 stroke-primary"
              />
            </svg>
          ) : null}
        </div>

        {/* Drawing overlay */}
        {isDrawing ? (
          <div
            className={cn("absolute inset-0", activeTool === "eraser" ? "cursor-none" : "cursor-crosshair")}
            onPointerDown={onDrawPointerDown}
            onPointerMove={(e) => {
              updateEraserCursor(e);
              onDrawPointerMove(e);
            }}
            onPointerLeave={() => setEraserCursor(null)}
            onPointerUp={onDrawPointerUp}
            onPointerCancel={onDrawPointerUp}
          />
        ) : null}

        {/* Eraser cursor ring */}
        {isDrawing && activeTool === "eraser" && eraserCursor !== null ? (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute rounded-full border-2 border-foreground/70 bg-background/20"
            style={{
              width: eraserRadius * 2 * view.z,
              height: eraserRadius * 2 * view.z,
              left: eraserCursor.x - eraserRadius * view.z,
              top: eraserCursor.y - eraserRadius * view.z,
            }}
          />
        ) : null}

        {board.cards.length === 0 && strokes.length === 0 ? (
          <p className="pointer-events-none absolute inset-0 flex items-center justify-center text-sm text-muted-foreground">
            Empty board. Add a card, sticky or label from the toolbar.
          </p>
        ) : null}
      </div>

      <p className="text-xs text-muted-foreground">
        Pan: {panLabel}. Zoom: {zoomLabel}. Click a card to select it, or drag on empty space to
        select several. Double-click a card to edit it. Use Connect to draw an arrow between two
        cards, or Sketch to open the drawing tools.
      </p>
    </div>
  );
}

const BOARD_STATE_ITEMS = BOARD_STATUSES.filter((s) => s.value !== "deleted").map((s) => ({
  value: s.value,
  label: s.label,
}));

export function BoardDetailPage({
  boardId,
  onNavigate,
}: {
  boardId: string;
  onNavigate: (to: string) => void;
}) {
  const { boards, renameBoard, setBoardStatus, purgeBoard } = useWorkspace();
  const [purgeOpen, setPurgeOpen] = useState(false);

  const board = boards.find((b) => b.id === boardId);

  if (board === undefined) {
    return (
      <EmptyState title="Board not found" description="It may have been deleted.">
        <Button variant="outline" onClick={() => onNavigate("/boards")}>
          Back to boards
        </Button>
      </EmptyState>
    );
  }

  return (
    <div className="flex flex-1 flex-col gap-3">
      <div className="flex flex-wrap items-center gap-2">
        <Button
          variant="ghost"
          size="icon"
          aria-label="Back to boards"
          onClick={() => onNavigate("/boards")}
        >
          <ArrowLeft />
        </Button>
        <h1 className="sr-only">{board.name}</h1>
        <Input
          aria-label="Board name"
          className="max-w-xs text-base font-semibold"
          disabled={board.status === "deleted"}
          value={board.name}
          onChange={(e) => renameBoard(board.id, e.target.value)}
        />
        <span className="hidden font-mono text-xs text-muted-foreground sm:inline">
          {boardFilePath(board)}
        </span>

        <div className="ml-auto flex items-center gap-2">
          {board.status === "deleted" ? null : (
            <>
              <Select
                items={BOARD_STATE_ITEMS}
                value={board.status}
                onValueChange={(val) => {
                  setBoardStatus(board.id, val as BoardStatus);
                  toast("Board moved");
                }}
              >
                <SelectTrigger aria-label="Board state" className="w-36">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {BOARD_STATE_ITEMS.map((item) => (
                    <SelectItem key={item.value} value={item.value}>
                      {item.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  setBoardStatus(board.id, "deleted");
                  toast(`${board.name} moved to Deleted. You can restore it there.`);
                  onNavigate("/boards");
                }}
              >
                <Trash2 className="text-destructive" /> Delete
              </Button>
            </>
          )}
        </div>
      </div>

      {board.status === "deleted" ? (
        <div className="flex flex-wrap items-center gap-2 rounded-lg border bg-muted/50 p-3 text-sm">
          <span className="flex-1">
            This board is in Deleted. Restore it to edit again, or delete it forever.
          </span>
          <Button
            size="sm"
            onClick={() => {
              setBoardStatus(board.id, board.previousStatus ?? "draft");
              toast("Board restored");
            }}
          >
            <RotateCcw /> Restore
          </Button>
          <Button variant="outline" size="sm" onClick={() => setPurgeOpen(true)}>
            <Trash2 className="text-destructive" /> Delete forever
          </Button>
        </div>
      ) : null}

      <div
        className={
          board.status === "deleted"
            ? "pointer-events-none flex flex-1 flex-col opacity-60"
            : "flex flex-1 flex-col"
        }
      >
        <BoardCanvas key={board.id} board={board} />
      </div>

      <PurgeDialog
        open={purgeOpen}
        onOpenChange={setPurgeOpen}
        subject={board.name}
        phrase={board.name}
        onConfirm={() => {
          purgeBoard(board.id);
          toast(`${board.name} deleted forever`);
          onNavigate("/boards");
        }}
      />
    </div>
  );
}
