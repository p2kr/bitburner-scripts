export interface HudRow {
  hudElement: HTMLElement | null;
  hudUpdate: (text: string) => void;
  hudCleanup: () => void;
}

const noop = () => {
  // No-op when Overview HUD is unavailable
};

export function initializeHud(label: string, initialText = "", id?: string): HudRow {
  const doc = globalThis["document"];
  const slug = (id ?? label)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
  const rowId = `hud-row-${slug}`;

  // Clean up any stale row with the same ID from a crashed/restarted script
  doc.getElementById(rowId)?.remove();

  const hook0 = doc.getElementById("overview-extra-hook-0");
  const templateRow = hook0?.parentElement?.parentElement;
  const container = templateRow?.parentElement;

  if (!templateRow || !container) {
    return {
      hudElement: null,
      hudUpdate: noop,
      hudCleanup: noop,
    };
  }

  const trackerRow = templateRow.cloneNode(true) as HTMLElement;
  trackerRow.id = rowId;

  const cells = Array.from(trackerRow.querySelectorAll("th, td"))
    .map((cell) => cell.querySelector("p"))
    .filter((p): p is HTMLParagraphElement => p !== null);

  cells.forEach((el, i) => {
    el.id = `hud-${slug}-${i}`;
  });

  const labelEl = cells[0] ?? null;
  const valueEl = cells[1] ?? null;

  const color = "orange";
  if (labelEl) {
    labelEl.textContent = label;
    labelEl.style.color = color;
  }
  if (valueEl) {
    valueEl.textContent = initialText;
    valueEl.style.color = color;
  }

  // Insert right below the standard overview stats (before extra-hook-0)
  container.insertBefore(trackerRow, templateRow);

  return {
    hudElement: valueEl,
    hudUpdate: (text: string) => {
      if (valueEl) {
        valueEl.textContent = text;
      }
    },
    hudCleanup: () => {
      trackerRow.remove();
    },
  };
}
