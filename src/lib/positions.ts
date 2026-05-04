// Standard 18-position AFL field template.
// x,y are percentages of the oval bounding rect (0-100).
export interface PositionSpot {
  key: string;
  label: string;
  short: string;
  x: number;
  y: number;
}

export const FIELD_POSITIONS: PositionSpot[] = [
  // Defense (top of vertical oval)
  { key: "fb", label: "Full Back", short: "FB", x: 50, y: 8 },
  { key: "bp_l", label: "Back Pocket L", short: "BP", x: 28, y: 10 },
  { key: "bp_r", label: "Back Pocket R", short: "BP", x: 72, y: 10 },
  { key: "hb_l", label: "Half Back L", short: "HBF", x: 22, y: 24 },
  { key: "cbh", label: "Centre Half Back", short: "CHB", x: 50, y: 22 },
  { key: "hb_r", label: "Half Back R", short: "HBF", x: 78, y: 24 },
  // Midfield
  { key: "wing_l", label: "Wing L", short: "W", x: 18, y: 42 },
  { key: "centre", label: "Centre", short: "C", x: 50, y: 42 },
  { key: "wing_r", label: "Wing R", short: "W", x: 82, y: 42 },
  { key: "ruck", label: "Ruck", short: "R", x: 50, y: 50 },
  { key: "rover", label: "Rover", short: "RV", x: 42, y: 56 },
  { key: "ruckrover", label: "Ruck Rover", short: "RR", x: 58, y: 56 },
  // Forward
  { key: "hf_l", label: "Half Forward L", short: "HFF", x: 22, y: 74 },
  { key: "chf", label: "Centre Half Forward", short: "CHF", x: 50, y: 76 },
  { key: "hf_r", label: "Half Forward R", short: "HFF", x: 78, y: 74 },
  { key: "fp_l", label: "Forward Pocket L", short: "FP", x: 28, y: 88 },
  { key: "fp_r", label: "Forward Pocket R", short: "FP", x: 72, y: 88 },
  { key: "ff", label: "Full Forward", short: "FF", x: 50, y: 92 },
];

export function positionLabel(key: string | null | undefined) {
  if (!key) return "";
  return FIELD_POSITIONS.find((p) => p.key === key)?.label ?? key;
}
