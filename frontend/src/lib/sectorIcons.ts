import { Egg, Milk, Palette, Store, Wheat } from "lucide-react";
import type { Sector } from "../api/types";

export const SECTOR_ICONS: Record<Sector, typeof Milk> = {
  dairy: Milk,
  poultry: Egg,
  food_processing: Wheat,
  handicrafts: Palette,
  retail: Store,
};
