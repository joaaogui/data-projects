import type { FurnitureTier, ModernityTier } from "@/types/housing";

export interface PhotoAuditOverride {
  modernityScore: number;
  modernityTier: ModernityTier;
  falseAC?: boolean;
  /** Split seen in the photos; confirms AC even when the listing text never mentions it. */
  verifiedAC?: boolean;
  falseGourmet?: boolean;
  falseFreeView?: boolean;
  /** Private balcony seen in the photos; grants the balcony bonus when the listing never mentions it. */
  verifiedBalcony?: boolean;
  /** No kitchen/wardrobe cabinets visible despite the portal checkboxes. */
  noCabinets?: boolean;
  /** Used only when the listing has no floor/floorRange. */
  floorHint?: "HIGH" | "MID" | "LOW";
  furnishedTier?: FurnitureTier;
  hasMaintenanceIssue?: boolean;
  hardExcludeDated?: boolean;
  visualWarnings?: string[];
}

import rawOverrides from "@/data/photo-audit-overrides.json";

export const PHOTO_AUDIT_OVERRIDES = rawOverrides as Record<string, PhotoAuditOverride>;
