export interface KingshotAlliance {
  name?: string;
  abbr?: string;
  rank_label?: string;
}

export interface KingshotHero {
  id?: number | string;
  name?: string;
  level?: number;
  star?: number;
  power?: number;
  icon?: string;
  position?: number;
}

export interface KingshotTroopTier {
  tier?: number;
  truegold?: boolean;
  truegold_level?: number;
}

export interface KingshotPlayer {
  uid?: string | number;
  governor_id?: string | number;
  nick_name?: string;
  kid?: number;
  power?: number;
  town_center_level?: number;
  vip?: number;
  last_active_at?: string | number;
  last_login?: string | number;
  alliance?: KingshotAlliance | null;
  heroes?: KingshotHero[];
  ranks?: Record<string, number | string | null>;
  gov_gear?: unknown;
  troops?: {
    infantry?: KingshotTroopTier | null;
    cavalry?: KingshotTroopTier | null;
    archer?: KingshotTroopTier | null;
    updated_at?: number;
  } | null;
  [key: string]: unknown;
}

export interface KingshotAccountResponse {
  player: KingshotPlayer;
  fetchedAt: string;
  cachedAt: string | null;
  ageSeconds: number | null;
  fresh: boolean | null;
}

export interface AccountError {
  code: string;
  message: string;
}
