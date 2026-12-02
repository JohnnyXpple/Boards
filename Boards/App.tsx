import { useCallback, useEffect, useState } from "react";
import { Layers, PanelLeft, PenTool } from "lucide-react";
import { Toaster } from "sonner";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { KeybindsProvider } from "@/lib/keybinds";
import { cn } from "@/lib/utils";
import { WorkspaceProvider, useWorkspace } from "@/lib/workspace";
import { BoardDetailPage } from "@/pages/BoardDetailPage";
import { BoardsPage } from "@/pages/BoardsPage";

const isFileProtocol = () => window.location.protocol === "file:";

function getRouteFromLocation(): string {
  if (isFileProtocol()) {
    const hash = window.location.hash.replace(/^#/, "");
    return hash === "" || hash === "/" ? "/boards" : hash;
  }
  const path = window.location.pathname;
  if (path === "/" || path === "") return "/boards";
  return path;
}

function WorkspaceShell() {
  const { boards } = useWorkspace();
  const [route, setRoute] = useState<string>(getRouteFromLocation);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);

  const navigate = useCallback((to: string) => {
    if (isFileProtocol()) {
      window.location.hash = to;
    } else if (window.location.pathname !== to) {
      window.history.pushState(null, "", to);
    }
    setRoute(to);
  }, []);

  useEffect(() => {
    const onChange = () => setRoute(getRouteFromLocation());
    window.addEventListener("popstate", onChange);
    window.addEventListener("hashchange", onChange);
    return () => {
      window.removeEventListener("popstate", onChange);
      window.removeEventListener("hashchange", onChange);
    };
  }, []);

  useEffect(() => {
    const match = route.match(/^\/boards\/([^/]+)$/);
    document.title = match ? "Board · Canvas Workspace" : "Boards · Canvas Workspace";
  }, [route]);

  const activeBoardCount = boards.filter((b) => b.status !== "deleted").length;
  const boardMatch = route.match(/^\/boards\/([^/]+)$/);
  const boardId = boardMatch?.[1];

  return (
    <div className="flex min-h-screen w-full bg-background text-foreground">
      {/* Sidebar */}
      <aside
        data-collapsible={sidebarCollapsed ? "icon" : "expanded"}
        className={cn(
          "group hidden shrink-0 flex-col border-r bg-sidebar text-sidebar-foreground transition-[width] duration-200 md:flex",
          sidebarCollapsed ? "w-12" : "w-60"
        )}
      >
        <div className="flex h-14 items-center px-2">
          <a
            href="/boards"
            onClick={(e) => {
              e.preventDefault();
              navigate("/boards");
            }}
            aria-label="Canvas Workspace"
            className={cn(
              "flex w-full items-center gap-2 overflow-hidden rounded-md p-2 text-sm font-medium hover:bg-sidebar-accent hover:text-sidebar-accent-foreground",
              sidebarCollapsed && "justify-center px-0"
            )}
          >
            <Layers className="size-6 shrink-0 text-sidebar-primary" />
            {sidebarCollapsed ? null : <span className="truncate">Canvas Workspace</span>}
          </a>
        </div>

        <div className="flex-1 overflow-y-auto px-2 py-2">
          {sidebarCollapsed ? null : (
            <div className="px-2 py-1 text-xs font-medium text-sidebar-foreground/70">
              Workspace
            </div>
          )}
          <ul className="flex flex-col gap-1">
            <li className="relative">
              <a
                href="/boards"
                onClick={(e) => {
                  e.preventDefault();
                  navigate("/boards");
                }}
                title="Boards"
                className={cn(
                  "flex h-8 w-full items-center gap-2 rounded-md bg-sidebar-accent px-2 text-sm font-medium text-sidebar-accent-foreground",
                  sidebarCollapsed && "justify-center px-0"
                )}
              >
                <PenTool className="size-4 shrink-0" />
                {sidebarCollapsed ? null : (
                  <>
                    <span className="flex-1 truncate">Boards</span>
                    <span className="text-xs font-medium tabular-nums text-sidebar-foreground">
                      {activeBoardCount}
                    </span>
                  </>
                )}
              </a>
            </li>
          </ul>
        </div>

        {sidebarCollapsed ? null : (
          <div className="border-t p-3">
            <p className="truncate text-xs text-muted-foreground">johnathon · main</p>
          </div>
        )}
      </aside>

      {/* Main inset */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex h-14 shrink-0 items-center gap-2 border-b px-4">
          <Button
            variant="ghost"
            size="icon-sm"
            className="-ml-1"
            aria-label="Toggle Sidebar"
            onClick={() => setSidebarCollapsed((c) => !c)}
          >
            <PanelLeft />
          </Button>
          <Separator orientation="vertical" className="mr-2 h-4!" />
          <span className="text-sm text-muted-foreground">Mockup · nothing is saved</span>
        </header>

        <main className="@container/main flex flex-1 flex-col gap-4 p-4 md:p-6">
          {boardId !== undefined ? (
            <BoardDetailPage boardId={boardId} onNavigate={navigate} />
          ) : (
            <BoardsPage onNavigate={navigate} />
          )}
        </main>
      </div>

      <Toaster position="bottom-right" />
    </div>
  );
}

export function App() {
  return (
    <WorkspaceProvider>
      <KeybindsProvider>
        <WorkspaceShell />
      </KeybindsProvider>
    </WorkspaceProvider>
  );
}

export default App;
