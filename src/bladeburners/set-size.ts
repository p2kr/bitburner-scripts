import { BladeburnerActionType, BladeburnerBlackOpName, BladeburnerOperationName, NS } from "@ns";

type NonGeneralActions = {
  Operations: BladeburnerOperationName[];
  "Black Operations": BladeburnerBlackOpName[];
};

const actions: NonGeneralActions = {
  Operations: [
    "Investigation",
    "Undercover Operation",
    "Sting Operation",
    "Raid",
    "Stealth Retirement Operation",
    "Assassination",
  ],
  "Black Operations": [
    "Operation Typhoon",
    "Operation Zero",
    "Operation X",
    "Operation Titan",
    "Operation Ares",
    "Operation Archangel",
    "Operation Juggernaut",
    "Operation Red Dragon",
    "Operation K",
    "Operation Deckard",
    "Operation Tyrell",
    "Operation Wallace",
    "Operation Shoulder of Orion",
    "Operation Hyron",
    "Operation Morpheus",
    "Operation Ion Storm",
    "Operation Annihilus",
    "Operation Ultron",
    "Operation Centurion",
    "Operation Vindictus",
    "Operation Daedalus",
  ],
};

export async function main(ns: NS) {
  const maxTeamSize = ns.bladeburner.getTeamSize();
  for (const [t, n] of Object.entries(actions)) {
    for (const name of n) {
      ns.bladeburner.setTeamSize(t as BladeburnerActionType, name, maxTeamSize);
    }
  }
}
