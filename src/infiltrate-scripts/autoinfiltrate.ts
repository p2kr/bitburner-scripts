import { NS } from "@ns";

interface GameState {
  current?: string;
  data?: any;
  x?: number;
  y?: number;
  cols?: number;
  dir?: number;
}

interface InfiltrationState {
  company: string;
  started: boolean;
  game: GameState;
}

interface InfiltrationGame {
  name: string;
  init: (screen: Element) => void;
  play: (screen: Element) => void;
}

interface StoredEventListener {
  listener: EventListenerOrEventListenerObject;
  useCapture: boolean | AddEventListenerOptions;
  wrapped: EventListener | false;
}

interface PatchedDocument extends Document {
  _addEventListener?: typeof Document.prototype.addEventListener;
  _removeEventListener?: typeof Document.prototype.removeEventListener;
  eventListeners?: Record<string, StoredEventListener[]>;
}

interface PatchedWindow extends Window {
  tmrAutoInf?: ReturnType<typeof setInterval>;
  document: PatchedDocument;
}

const state: InfiltrationState = {
  company: "",
  started: false,
  game: {},
};

// Speed of game actions, in milliseconds. Default 22
const speed = 25;

// Small hack to save RAM: pure browser automation without using ns DOM wrappers.
const wnd = (0, eval)("window") as PatchedWindow;
const doc = wnd.document;

const infiltrationGames: InfiltrationGame[] = [
  {
    name: "type it",
    init(screen: Element): void {
      const lines = getLines(getEl(screen, "p"));
      state.game.data = lines[0]?.split("") ?? [];
    },
    play(): void {
      const data = state.game.data as string[] | undefined;
      if (!data || !data.length) {
        delete state.game.data;
        return;
      }

      const nextChar = data.shift();
      if (nextChar !== undefined) {
        pressKey(nextChar);
      }
    },
  },
  {
    name: "type it backward",
    init(screen: Element): void {
      const lines = getLines(getEl(screen, "p"));
      state.game.data = lines[0]?.split("") ?? [];
    },
    play(): void {
      const data = state.game.data as string[] | undefined;
      if (!data || !data.length) {
        delete state.game.data;
        return;
      }

      const nextChar = data.shift();
      if (nextChar !== undefined) {
        pressKey(nextChar);
      }
    },
  },
  {
    name: "enter the code",
    init(): void {
      // No setup needed
    },
    play(screen: Element): void {
      const h4 = getEl(screen, "h4");
      if (h4.length < 2) {
        return;
      }
      const spanElements = h4[1].querySelectorAll("span");
      // Adjust for SoA - Trickery of Hermes augmentation:
      // Use the "style" attribute to identify the current code instead of its content.
      const code = Array.from(spanElements)
        .filter((span) => !span.getAttribute("style"))
        .map((span) => span.textContent)
        .pop();

      switch (code) {
        case "↑":
          pressKey("w");
          break;
        case "↓":
          pressKey("s");
          break;
        case "←":
          pressKey("a");
          break;
        case "→":
          pressKey("d");
          break;
      }
    },
  },
  {
    name: "close the brackets",
    init(screen: Element): void {
      const data = getLines(getEl(screen, "p"));
      const brackets = data.join("").split("");
      const closingBrackets: string[] = [];

      for (let i = brackets.length - 1; i >= 0; i--) {
        const char = brackets[i];

        if (char === "<") {
          closingBrackets.push(">");
        } else if (char === "(") {
          closingBrackets.push(")");
        } else if (char === "{") {
          closingBrackets.push("}");
        } else if (char === "[") {
          closingBrackets.push("]");
        }
      }
      state.game.data = closingBrackets;
    },
    play(): void {
      const data = state.game.data as string[] | undefined;
      if (!data || !data.length) {
        delete state.game.data;
        return;
      }

      const nextBracket = data.shift();
      if (nextBracket !== undefined) {
        pressKey(nextBracket);
      }
    },
  },
  {
    name: "guarding",
    init(): void {
      state.game.data = "wait";
    },
    play(): void {
      // Wait while guard is watching
    },
  },
  {
    name: "distracted",
    init(): void {
      state.game.data = "wait";
    },
    play(): void {
      pressKey(" ");
      state.game.data = "done";
    },
  },
  {
    name: "alerted",
    init(): void {
      state.game.data = "wait";
    },
    play(): void {
      // Wait while guard is alerted
    },
  },
  {
    name: "say something nice about the guard",
    init(): void {
      // No setup needed
    },
    play(screen: Element): void {
      const correct = [
        "affectionate",
        "agreeable",
        "bright",
        "charming",
        "creative",
        "determined",
        "energetic",
        "friendly",
        "funny",
        "generous",
        "polite",
        "likable",
        "diplomatic",
        "helpful",
        "giving",
        "kind",
        "hardworking",
        "patient",
        "dynamic",
        "loyal",
        "based",
        "straightforward",
      ];
      const lines = getLines(getEl(screen, "h5"));
      const word = lines[1] ?? "";

      if (correct.includes(word)) {
        pressKey(" ");
      } else {
        pressKey("w");
      }
    },
  },
  {
    name: "remember all the mines",
    init(screen: Element): void {
      const rows = getEl(screen, "p");
      let gridSize: [number, number] | null = null;
      switch (rows.length) {
        case 9:
          gridSize = [3, 3];
          break;
        case 12:
          gridSize = [3, 4];
          break;
        case 16:
          gridSize = [4, 4];
          break;
        case 20:
          gridSize = [4, 5];
          break;
        case 25:
          gridSize = [5, 5];
          break;
        case 30:
          gridSize = [5, 6];
          break;
        case 36:
          gridSize = [6, 6];
          break;
      }
      if (gridSize === null) {
        return;
      }

      const grid: boolean[][] = [];
      let index = 0;
      for (let y = 0; y < gridSize[1]; y++) {
        grid[y] = [];
        for (let x = 0; x < gridSize[0]; x++) {
          grid[y].push(rows[index].children.length > 0);
          index += 1;
        }
      }
      state.game.data = grid;
    },
    play(): void {
      // Memorization phase only
    },
  },
  {
    name: "mark all the mines",
    init(): void {
      const data = state.game.data as boolean[][] | undefined;
      state.game.x = 0;
      state.game.y = 0;
      state.game.cols = data?.[0]?.length ?? 0;
      state.game.dir = 1;
    },
    play(): void {
      const data = state.game.data as boolean[][] | undefined;
      // eslint-disable-next-line prefer-const
      let { x = 0, y = 0, cols = 0, dir = 1 } = state.game;
      if (!data || !data[y]) {
        return;
      }

      if (data[y][x]) {
        pressKey(" ");
        data[y][x] = false;
      }

      x += dir;

      if (x < 0 || x >= cols) {
        x = Math.max(0, Math.min(cols - 1, x));
        y++;
        dir *= -1;
        pressKey("s");
      } else {
        pressKey(dir > 0 ? "d" : "a");
      }

      state.game.data = data;
      state.game.x = x;
      state.game.y = y;
      state.game.dir = dir;
    },
  },
  {
    name: "match the symbols",
    init(screen: Element): void {
      const data = getLines(getEl(screen, "h5 span"));
      const rows = getLines(getEl(screen, "p"));
      const keypad: string[][] = [];
      const targets: [number, number][] = [];
      let gridSize: [number, number] | null = null;
      switch (rows.length) {
        case 9:
          gridSize = [3, 3];
          break;
        case 12:
          gridSize = [3, 4];
          break;
        case 16:
          gridSize = [4, 4];
          break;
        case 20:
          gridSize = [4, 5];
          break;
        case 25:
          gridSize = [5, 5];
          break;
        case 30:
          gridSize = [5, 6];
          break;
        case 36:
          gridSize = [6, 6];
          break;
      }
      if (gridSize === null) {
        return;
      }

      let index = 0;
      for (let i = 0; i < gridSize[1]; i++) {
        keypad[i] = [];
        for (let y = 0; y < gridSize[0]; y++) {
          keypad[i].push(rows[index]);
          index += 1;
        }
      }

      for (const rawSymbol of data) {
        const symbol = rawSymbol.trim();
        for (let j = 0; j < keypad.length; j++) {
          const k = keypad[j].indexOf(symbol);
          if (k !== -1) {
            targets.push([j, k]);
            break;
          }
        }
      }

      state.game.data = targets;
      state.game.x = 0;
      state.game.y = 0;
    },
    play(): void {
      const targets = state.game.data as [number, number][] | undefined;
      const target = targets?.[0];
      let { x = 0, y = 0 } = state.game;

      if (!target || !targets) {
        return;
      }

      const [toY, toX] = target;

      if (toY < y) {
        y--;
        pressKey("w");
      } else if (toY > y) {
        y++;
        pressKey("s");
      } else if (toX < x) {
        x--;
        pressKey("a");
      } else if (toX > x) {
        x++;
        pressKey("d");
      } else {
        pressKey(" ");
        targets.shift();
      }

      state.game.x = x;
      state.game.y = y;
    },
  },
  {
    name: "cut the wires with the following properties",
    init(screen: Element): void {
      console.log("COMPUTED WIRES:", state.game.data);
      const numberHack = new Set(["1", "2", "3", "4", "5", "6", "7", "8", "9"]);
      const children = Array.from(screen.children);
      const wiresData = children.pop();
      children.shift(); // Drop the h4 title

      if (!wiresData) {
        state.game.data = [];
        return;
      }

      const samples = getEl(wiresData, "p");

      // Count how many wires exist from the top number row
      let wireCount = 0;
      for (const sample of samples) {
        const text = (sample.textContent ?? "").trim();
        if (numberHack.has(text)) {
          wireCount += 1;
        } else {
          break;
        }
      }

      if (wireCount === 0) {
        state.game.data = [];
        return;
      }

      // Map every CSS color string (e.g. "rgb(213, 94, 0)") to the wire numbers that have that color
      const wiresByRgb: Record<string, number[]> = {};
      for (let i = wireCount; i < samples.length; i++) {
        const node = samples[i] as HTMLElement;
        const rgb = node.style.color || wnd.getComputedStyle(node).color;
        if (!rgb) continue;
        const wireNum = (i % wireCount) + 1;
        if (!wiresByRgb[rgb]) {
          wiresByRgb[rgb] = [];
        }
        wiresByRgb[rgb].push(wireNum);
      }

      const wires: number[] = [];

      for (const instructionEl of children) {
        const line = (instructionEl.textContent ?? "").trim().toLowerCase();

        const numMatch = line.match(/cut wires? number (\d+)/);
        if (numMatch) {
          wires.push(Number.parseInt(numMatch[1], 10));
        }

        if (line.includes("cut all wires") && line.includes("colored")) {
          // Grab the exact color directly from the colored <span> inside the instruction
          const colorSpan = instructionEl.querySelector("span");
          const targetRgb = colorSpan ? colorSpan.style.color || wnd.getComputedStyle(colorSpan).color : "";

          if (targetRgb && wiresByRgb[targetRgb]) {
            wires.push(...wiresByRgb[targetRgb]);
          }
        }
      }

      state.game.data = [...new Set(wires)];
    },
    play(): void {
      const wires = state.game.data as number[] | undefined;
      if (!wires || wires.length === 0) {
        return;
      }
      const nextWire = wires.shift();
      if (nextWire !== undefined) {
        pressKey(nextWire.toString());
      }
    },
  },
];

export async function main(ns: NS): Promise<void> {
  const args = ns.flags([
    ["start", false],
    ["stop", false],
    ["status", false],
    ["quiet", false],
  ]);

  function print(msg: string): void {
    if (!args.quiet) {
      ns.tprint(`\n${msg}\n`);
    }
  }

  if (args.status) {
    if (wnd.tmrAutoInf) {
      print("Automated infiltration is active");
    } else {
      print("Automated infiltration is inactive");
    }
    return;
  }

  if (wnd.tmrAutoInf) {
    print("Stopping automated infiltration...");
    clearInterval(wnd.tmrAutoInf);
    delete wnd.tmrAutoInf;
  }

  if (args.stop) {
    unwrapEventListeners();
    return;
  }

  print(
    "Automated infiltration is enabled...\nWhen you visit the infiltration screen of any company, all tasks are completed automatically.",
  );

  endInfiltration();

  wnd.tmrAutoInf = setInterval(infLoop, speed);
  wrapEventListeners();
}

/**
 * The infiltration loop, which is called at a rapid interval.
 */
function infLoop(): void {
  if (!state.started) {
    waitForStart();
  } else {
    playGame();
  }
}

/**
 * Returns a list of DOM elements from the main game container.
 */
function getEl(parent: ParentNode | string, selector?: string): Element[] {
  let prefix = ":scope";
  let root: ParentNode;
  let rawSelector: string;

  if (typeof parent === "string") {
    rawSelector = parent;
    root = doc;

    prefix = ".MuiBox-root>.MuiBox-root>.MuiBox-root";

    if (!doc.querySelectorAll(prefix).length) {
      prefix = ".MuiBox-root>.MuiBox-root>.MuiGrid-root";
    }
    if (!doc.querySelectorAll(prefix).length) {
      prefix = ".MuiContainer-root>.MuiPaper-root";
    }
    if (!doc.querySelectorAll(prefix).length) {
      return [];
    }
  } else {
    root = parent;
    rawSelector = selector ?? "";
  }

  const scopedSelector = rawSelector
    .split(",")
    .map((item) => `${prefix} ${item}`)
    .join(",");

  return Array.from(root.querySelectorAll(scopedSelector));
}

/**
 * Returns the first element with matching text content.
 */
function filterByText(elements: Element[], text: string): HTMLElement | null {
  const lowerText = text.toLowerCase();

  for (const el of elements) {
    const content = (el.textContent ?? "").toLowerCase();
    if (content.includes(lowerText)) {
      return el as HTMLElement;
    }
  }

  return null;
}

/**
 * Returns an array with the text contents of the given elements.
 */
function getLines(elements: Iterable<Element>): string[] {
  const lines: string[] = [];
  for (const el of elements) {
    lines.push(el.textContent ?? "");
  }
  return lines;
}

/**
 * Reset the state after infiltration is done.
 */
function endInfiltration(): void {
  state.company = "";
  state.started = false;
  state.game = {};
}

/**
 * Simulate a keyboard event (keydown).
 */
function pressKey(keyOrCode: string | number): void {
  let keyCode = 0;
  let key = "";

  if (typeof keyOrCode === "string" && keyOrCode.length > 0) {
    key = keyOrCode.toLowerCase().slice(0, 1);
    keyCode = key.charCodeAt(0);
  } else if (typeof keyOrCode === "number") {
    keyCode = keyOrCode;
    key = String.fromCharCode(keyCode);
  }

  if (!keyCode || key.length !== 1) {
    return;
  }

  const code =
    key >= "0" && key <= "9"
      ? `Digit${key}`
      : key >= "a" && key <= "z"
      ? `Key${key.toUpperCase()}`
      : key === " "
      ? "Space"
      : undefined;

  const keyboardEvent = new KeyboardEvent("keydown", {
    key,
    code,
    keyCode,
    which: keyCode,
    bubbles: true,
    cancelable: true,
  });

  doc.dispatchEvent(keyboardEvent);
}

/**
 * Infiltration monitor to start automatic infiltration.
 * Runs asynchronously after main() ends, so no NS functions may be used here.
 */
function waitForStart(): void {
  if (state.started) {
    return;
  }

  const h4 = getEl("h4");
  if (!h4.length) {
    return;
  }

  const title = h4[0].textContent ?? "";
  if (!title.startsWith("Infiltrating")) {
    return;
  }

  const btnStart = filterByText(getEl("button"), "Start");
  if (!btnStart) {
    return;
  }

  state.company = title.slice(13);
  state.started = true;
  wrapEventListeners();

  console.log("Start automatic infiltration of", state.company);
  btnStart.click();
}

/**
 * Identify the current infiltration game.
 */
function playGame(): void {
  const screens = doc.querySelectorAll(".MuiContainer-root");

  if (!screens.length) {
    endInfiltration();
    return;
  }
  if (screens[0].children.length < 3) {
    return;
  }

  const screen = screens[0].children[2];
  const h4 = getEl(screen, "h4");

  if (!h4.length) {
    endInfiltration();
    return;
  }

  const title = (h4[0].textContent ?? "").trim().toLowerCase().split(/[!.(]/)[0];

  if (title === "infiltration successful") {
    endInfiltration();
    return;
  }

  if (title === "get ready") {
    return;
  }

  const game = infiltrationGames.find((g) => g.name === title);

  if (game) {
    if (state.game.current !== title) {
      state.game.current = title;
      game.init(screen);
    }

    game.play(screen);
  } else {
    console.error("Unknown game:", title);
  }
}

/**
 * Wrap all event listeners with a custom function that injects the "isTrusted" flag.
 */
function wrapEventListeners(): void {
  if (!doc._addEventListener) {
    doc._addEventListener = doc.addEventListener.bind(doc);

    doc.addEventListener = function (
      type: string,
      callback: EventListenerOrEventListenerObject | null,
      options?: boolean | AddEventListenerOptions,
    ): void {
      if (!callback) {
        return;
      }
      const normalizedOptions = options ?? false;
      let handler: EventListener | false = false;

      if (type === "keydown") {
        handler = function (event: Event): void {
          let forwardedEvent = event;
          if (!event.isTrusted) {
            const hackedEv: Record<string, unknown> = {};
            const sourceEvent = event as unknown as Record<string, unknown>;

            for (const key in sourceEvent) {
              if (key === "isTrusted") {
                hackedEv.isTrusted = true;
              } else if (typeof sourceEvent[key] === "function") {
                hackedEv[key] = (sourceEvent[key] as (...fnArgs: unknown[]) => unknown).bind(event);
              } else {
                hackedEv[key] = sourceEvent[key];
              }
            }

            Object.setPrototypeOf(hackedEv, KeyboardEvent.prototype);
            forwardedEvent = hackedEv as unknown as Event;
          }

          if (typeof callback === "function") {
            callback(forwardedEvent);
          } else {
            callback.handleEvent(forwardedEvent);
          }
        };

        const callbackProps = callback as unknown as Record<string, unknown>;
        const handlerProps = handler as unknown as Record<string, unknown>;
        for (const prop in callbackProps) {
          if (typeof callbackProps[prop] === "function") {
            handlerProps[prop] = (callbackProps[prop] as (...fnArgs: unknown[]) => unknown).bind(callback);
          } else {
            handlerProps[prop] = callbackProps[prop];
          }
        }
      }

      if (!doc.eventListeners) {
        doc.eventListeners = {};
      }
      if (!doc.eventListeners[type]) {
        doc.eventListeners[type] = [];
      }
      doc.eventListeners[type].push({
        listener: callback,
        useCapture: normalizedOptions,
        wrapped: handler,
      });

      doc._addEventListener!(type, handler ? handler : callback, normalizedOptions);
    };
  }

  if (!doc._removeEventListener) {
    doc._removeEventListener = doc.removeEventListener.bind(doc);

    doc.removeEventListener = function (
      type: string,
      callback: EventListenerOrEventListenerObject | null,
      options?: boolean | EventListenerOptions,
    ): void {
      if (!callback) {
        return;
      }
      const normalizedOptions = options ?? false;

      if (!doc.eventListeners) {
        doc.eventListeners = {};
      }
      if (!doc.eventListeners[type]) {
        doc.eventListeners[type] = [];
      }

      let listenerToRemove: EventListenerOrEventListenerObject = callback;
      for (let i = 0; i < doc.eventListeners[type].length; i++) {
        if (
          doc.eventListeners[type][i].listener === callback &&
          doc.eventListeners[type][i].useCapture === normalizedOptions
        ) {
          const wrapped = doc.eventListeners[type][i].wrapped;
          if (wrapped) {
            listenerToRemove = wrapped;
          }
          doc.eventListeners[type].splice(i, 1);
          break;
        }
      }

      if (doc.eventListeners[type].length === 0) {
        delete doc.eventListeners[type];
      }

      doc._removeEventListener!(type, listenerToRemove, normalizedOptions);
    };
  }
}

/**
 * Revert the "wrapEventListeners" changes.
 */
function unwrapEventListeners(): void {
  if (doc._addEventListener) {
    doc.addEventListener = doc._addEventListener;
    delete doc._addEventListener;
  }
  if (doc._removeEventListener) {
    doc.removeEventListener = doc._removeEventListener;
    delete doc._removeEventListener;
  }
  delete doc.eventListeners;
}
