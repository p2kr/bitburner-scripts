import { NS } from "@ns";
import { division_1, division_2, division_3 } from "@/corp/utils";

const SCRIPTS = {
  advMat: "/corp/adv-mat.js",
  advProd: "/corp/adv-prod.js",
} satisfies Record<string, `${string}.js`>;

export async function main(ns: NS) {
  ns.run(SCRIPTS.advMat, { preventDuplicates: true }, "--div", division_1);
  ns.run(SCRIPTS.advMat, { preventDuplicates: true }, "--div", division_2);
  ns.run(SCRIPTS.advProd, { preventDuplicates: true }, "--div", division_3);
}
