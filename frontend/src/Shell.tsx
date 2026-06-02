// Navigation and page actions adapted from Ingot UI Loopo Sidebar, SidebarNav and PageHeader.
import { useEffect, useRef, useState, type ReactNode } from "react";
import {
  LayoutDashboard,
  UserRoundCheck,
  Files,
  Calculator,
  Activity,
  Boxes,
  Database,
  ChevronRight,
  PanelLeft,
  Search,
  SlidersHorizontal,
  X,
  ArrowUpRight,
  FileUp,
  Settings2,
  CornerDownLeft,
} from "lucide-react";
import type { Info } from "./api";
const brand = import.meta.env.VITE_APP_NAME || "ChurnScope";
export const pages = [
  {
    name: "Overview",
    icon: LayoutDashboard,
    title: "Customer overview",
    description:
      "Compare churn across tenure, contract types and services in the IBM Telco dataset.",
  },
  {
    name: "Predict risk",
    icon: UserRoundCheck,
    title: "Individual prediction",
    description:
      "Score a customer profile and inspect the factors behind the estimate.",
  },
  {
    name: "Batch scoring",
    icon: Files,
    title: "Batch scoring",
    description:
      "Score customer records together and download the results in their original order.",
  },
  {
    name: "Retention plan",
    icon: Calculator,
    title: "Retention simulator",
    description: "Compare hypothetical outcomes under a fixed outreach budget.",
  },
  {
    name: "Data drift",
    icon: Activity,
    title: "Data drift",
    description:
      "Check how customer inputs and predicted risks differ from training.",
  },
  {
    name: "Model report",
    icon: Boxes,
    title: "Model report",
    description:
      "Review held-out performance, candidate models and feature importance.",
  },
];
const groups = [
  { group: "Workspace", items: pages.slice(0, 1) },
  { group: "Retention", items: pages.slice(1, 4) },
  { group: "Model health", items: pages.slice(4) },
];
export function current() {
  return Math.max(
    0,
    pages.findIndex((p) => encodeURI(p.name) === location.hash.slice(1)),
  );
}

function Popup({
  title,
  close,
  children,
}: {
  title: string;
  close: () => void;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current!;
    d.showModal();
    return () => d.close();
  }, []);
  return (
    <dialog
      ref={ref}
      aria-label={title}
      onCancel={close}
      onClick={(e) => {
        if (e.target === ref.current) close();
      }}
    >
      <div className="popup">
        <div className="line">
          <h2>{title}</h2>
          <button aria-label="Close" className="icon" onClick={close}>
            <X />
          </button>
        </div>
        {children}
      </div>
    </dialog>
  );
}
export function Shell({
  index,
  info,
  loading,
  children,
}: {
  index: number;
  info?: Info;
  loading: boolean;
  children: ReactNode;
}) {
  const [compact, change] = useState(
    () => localStorage.getItem("cs-density") === "compact",
  );
  const [collapsed, toggle] = useState(false);
  const [modal, open] = useState<"Search" | "Settings" | "">("");
  const [query, set] = useState("");
  const active = pages[index];
  const matches = pages.filter((p) =>
    (p.name + " " + p.description)
      .toLowerCase()
      .includes(query.trim().toLowerCase()),
  );
  const close = () => {
    open("");
    set("");
  };
  useEffect(() => {
    function shortcut(e: KeyboardEvent) {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        open("Search");
      }
    }
    window.addEventListener("keydown", shortcut);
    return () => window.removeEventListener("keydown", shortcut);
  }, []);
  useEffect(() => {
    document.title = active.name + " · " + brand;
    window.scrollTo(0, 0);
    document
      .querySelector("[aria-current=page]")
      ?.scrollIntoView({ block: "nearest", inline: "nearest" });
  }, [active]);
  return (
    <div
      className={
        "shell" + (collapsed ? " collapsed" : "") + (compact ? " compact" : "")
      }
    >
      <aside>
        <a className="brand" href="#Overview">
          <img src="/icon.svg" width={30} height={30} alt="" />
          {brand}
        </a>
        <nav data-slot="sidebar-nav" aria-label="Main">
          {groups.map((g) => (
            <div key={g.group} data-slot="sidebar-nav-group" className="group">
              <div className="group-title">{g.group}</div>
              {g.items.map((it) => {
                const on = it.name === active.name;
                return (
                  <a
                    key={it.name}
                    data-slot="sidebar-nav-item"
                    aria-current={on ? "page" : undefined}
                    href={"#" + it.name}
                  >
                    <it.icon size={17} />
                    {it.name}
                  </a>
                );
              })}
            </div>
          ))}
        </nav>
        <div className="foot">
          <button className="quiet" onClick={() => open("Settings")}>
            <Settings2 />
            Workspace settings
          </button>
          <div className="source">
            <span>
              <Database />
            </span>
            <div>
              IBM Telco
              <p className={info ? "online" : ""}>
                {loading
                  ? "Connecting"
                  : info
                    ? "Model ready"
                    : "Model unavailable"}
              </p>
            </div>
          </div>
        </div>
      </aside>
      <main>
        <header>
          <button
            className="rail-toggle icon"
            aria-label="Toggle sidebar"
            aria-expanded={!collapsed}
            onClick={() => toggle(!collapsed)}
          >
            <PanelLeft />
          </button>
          <span className="crumb">Workspace</span>
          <ChevronRight className="crumb" />
          <b>{active.name}</b>
          <button
            className="search"
            onClick={() => open("Search")}
            aria-label="Search workspace"
          >
            <Search />
            <span>Search</span>
            <kbd>Ctrl K</kbd>
          </button>
          <button
            className="settings icon"
            aria-label="Settings"
            onClick={() => open("Settings")}
          >
            <SlidersHorizontal />
          </button>
        </header>
        <article>
          <div className="page-heading line">
            <div>
              <h1>{active.title}</h1>
              <p>{active.description}</p>
            </div>
            {index === 0 && (
              <div className="actions">
                <a className="button secondary" href="#Batch scoring">
                  <FileUp />
                  Import CSV
                </a>
                <a className="button" href="#Predict risk">
                  <UserRoundCheck />
                  Predict risk
                </a>
              </div>
            )}
          </div>
          {children}
        </article>
      </main>
      {modal === "Search" && (
        <Popup title="Search workspace" close={close}>
          <input
            aria-label="Find a page"
            placeholder="Find a page or workflow"
            autoFocus
            value={query}
            onChange={(e) => set(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && matches.length) {
                location.hash = matches[0].name;
                close();
              }
            }}
          />
          {matches.map((p, i) => (
            <a key={p.name} href={"#" + p.name} onClick={close}>
              <p.icon />
              {p.name}
              {i === 0 ? <CornerDownLeft /> : <ArrowUpRight />}
            </a>
          ))}
          {!matches.length && <p>No matching pages. Try “risk” or “model”.</p>}
        </Popup>
      )}
      {modal === "Settings" && (
        <Popup title="Workspace settings" close={close}>
          <label className="line">
            Compact table rows
            <input
              type="checkbox"
              checked={compact}
              onChange={(e) => {
                const v = e.target.checked;
                change(v);
                localStorage.setItem("cs-density", v ? "compact" : "regular");
              }}
            />
          </label>
          <p>
            Saved in this browser. Customer inputs stay out of these
            preferences.
          </p>
          <h3>Active model</h3>
          <p>{info ? info.model + " · " + info.version : "No active model"}</p>
          <a href="#Model report" onClick={close}>
            <Boxes />
            View model report
            <ArrowUpRight />
          </a>
        </Popup>
      )}
    </div>
  );
}
