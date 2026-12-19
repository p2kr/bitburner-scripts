import { CorpIndustryName, CorpMaterialName, NS } from "@ns";

export const cities = (ns: NS) => Object.values(ns.enums.CityName);

export const division_1 = "Agri-1";
export const industry_1: CorpIndustryName = "Agriculture";
export const agriMaterials: CorpMaterialName[] = ["Food", "Plants"];

export const division_2 = "Chem-1";
export const industry_2: CorpIndustryName = "Chemical";
export const chemMaterials: CorpMaterialName[] = ["Chemicals"];
