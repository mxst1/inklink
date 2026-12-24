// The desk is InkLink pink, drawings are paper, and everything written is ink.
export const DESK = "#E8779A";
export const DESK_DARK = "#C95579";
export const PAPER = "#F5F0FF";
export const INK = "#1F0E1A";
export const FAINT = "#6B5566"; // quieter text on paper
export const VIOLET = "#7C6AFB";
export const YELLOW = "#F7B731";

export const FONT = "ShantellSans_500Medium";
export const BOLD = "ShantellSans_800ExtraBold";

export const MARKERS = [
	{ color: "#1A1420", name: "Black" },
	{ color: "#E8779A", name: "Pink" },
	{ color: "#7C6AFB", name: "Violet" },
	{ color: "#4ECDC4", name: "Teal" },
	{ color: "#F7B731", name: "Yellow" },
	{ color: "#FFFFFF", name: "White" },
];

// Same person, same color, on every screen.
export function personColor(id = "") {
	const colors = ["#7C6AFB", "#4ECDC4", "#F7B731", "#FF8A5C", "#8BD450"];
	let sum = 0;
	for (const c of id) sum += c.charCodeAt(0);
	return colors[sum % colors.length];
}
