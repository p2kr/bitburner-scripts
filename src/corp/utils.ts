import {
  CityName,
  CorpIndustryData,
  CorpIndustryName,
  CorpMaterialName,
  Division,
  Material,
  Office,
  Product,
} from "@ns";

export const cities: CityName[] = ["Sector-12", "Aevum", "Chongqing", "New Tokyo", "Ishima", "Volhaven"];

export const division_1 = "Agri-1";
export const industry_1: CorpIndustryName = "Agriculture";
export const agriMaterials: CorpMaterialName[] = ["Food", "Plants"];

export const division_2 = "Chem-1";
export const industry_2: CorpIndustryName = "Chemical";
export const chemMaterials: CorpMaterialName[] = ["Chemicals"];

export const division_3 = "Toba-1";
export const industry_3: CorpIndustryName = "Tobacco";
export const tobaMaterials: CorpMaterialName[] = ["Plants"];
export const tobaProducts: string[] = ["Toba-Alpha"];

export function getPotentialSalesVol(
  div: Division,
  ind: CorpIndustryData,
  info: Material | Product,
  office: Office,
  salesBotsBonus: number,
) {
  const itemMult = "quality" in info ? info.quality + 0.001 : 0.5 * Math.pow(info.effectiveRating, 0.65);

  const businessProd = 1 + office.employeeProductionByJob["Business"];
  const businessFactor = Math.pow(businessProd, 0.26) + businessProd * 0.0001;

  const awarenessFactor = Math.pow(div.awareness + 1, ind.advertisingFactor || 0);
  const popularityFactor = Math.pow(div.popularity + 1, ind.advertisingFactor || 0);
  const ratioFactor = div.awareness === 0 ? 0.01 : Math.max(0.01, (div.popularity + 0.001) / div.awareness);
  const advertFactor = Math.pow(awarenessFactor * popularityFactor * ratioFactor, 0.85);

  // Only if Market Research - Demand and Competition are unlocked:
  const marketFactor = Math.max(0.1, ((info.demand ?? 50) * (100 - (info.competition ?? 50))) / 100);
  // const marketFactor = 1;

  return itemMult * businessFactor * advertFactor * marketFactor * salesBotsBonus;
}
