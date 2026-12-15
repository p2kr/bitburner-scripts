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
  const slug = (id ?? label).toLowerCase().replace(/[^a-z0-9]+/g, "-");
  const valueId = `hud-${slug}-1`;

  // Clean up any stale row with the same ID from a crashed/restarted script
  const existingValueEl = doc.getElementById(valueId);
  if (existingValueEl) {
    existingValueEl.parentElement?.parentElement?.remove();
  }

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
  trackerRow.id = `hud-row-${slug}`;

  // Strip nested <p> tags copied from active overview hooks
  trackerRow.querySelectorAll("p > p").forEach((el) => el.remove());

  const cells = trackerRow.querySelectorAll("p");
  cells.forEach((el, i) => {
    el.id = `hud-${slug}-${i}`;
  });

  const labelEl = cells[0] ?? null;
  const valueEl = cells[1] ?? null;

  if (labelEl) labelEl.innerText = label;
  if (valueEl) valueEl.innerText = initialText;

  // Insert right below the standard overview stats (before extra-hook-0)
  container.insertBefore(trackerRow, templateRow);

  return {
    hudElement: valueEl,
    hudUpdate: (text: string) => {
      if (valueEl) valueEl.innerText = text;
    },
    hudCleanup: () => {
      trackerRow.remove();
    },
  };
}
