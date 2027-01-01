export type MapItemKind =
  | "Campaign"
  | "Hospital"
  | "Clinic"
  | "Blood Bank"
  | "Health Center"
  | "Mobile Unit";

export interface MapItem {
  id: string;
  entityId: string;
  entityType: "campaign" | "facility";
  kind: MapItemKind;
  title: string;
  subtitle: string;
  latitude: number;
  longitude: number;
  isApproximate?: boolean;
  phone?: string | null;
  status?: string;
}

export interface HemoraMapProps {
  items: MapItem[];
  selectedId: string | null;
  onSelect: (item: MapItem) => void;
}

export const MAP_PIN_COLORS: Record<MapItemKind, string> = {
  Campaign: "#A71930",
  Hospital: "#1D4ED8",
  Clinic: "#15803D",
  "Blood Bank": "#7D1224",
  "Health Center": "#B45309",
  "Mobile Unit": "#6D28D9",
};

export const ZAMBIA_REGION = {
  latitude: -14.43,
  longitude: 28.45,
  latitudeDelta: 7.5,
  longitudeDelta: 7.5,
};
