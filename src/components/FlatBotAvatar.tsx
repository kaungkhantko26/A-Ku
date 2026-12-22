import type { BotBodyId } from "../../shared/bot-body";

const shapes: Record<string, string> = {
  cursor: "M39 13Q50-5 61 13L94 75Q103 95 80 96H20Q-3 95 6 75Z",
  blob: "M13 29Q12 7 36 12Q61-2 75 14Q101 17 91 43Q107 69 88 82Q80 104 54 92Q28 108 16 85Q-4 73 9 52Q-3 38 13 29Z",
  circle: "M50 3A47 47 0 1 1 49.9 3Z",
  squircle: "M25 7H75Q94 7 94 26V74Q94 94 75 94H25Q6 94 6 74V26Q6 7 25 7Z",
  capsule: "M32 16H68A34 34 0 0 1 68 84H32A34 34 0 0 1 32 16Z",
  drop: "M50 4Q93 39 93 61A43 36 0 0 1 7 61Q7 39 50 4Z",
  shield: "M50 4L91 22V55Q91 80 50 97Q9 80 9 55V22Z",
  hexagon: "M28 6H72L97 50L72 94H28L3 50Z",
  diamond: "M43 5Q50-2 57 5L95 43Q102 50 95 57L57 95Q50 102 43 95L5 57Q-2 50 5 43Z",
  star: "M50 1Q59 1 65 27Q91 17 96 30Q101 42 78 53Q98 72 88 82Q78 92 59 74Q54 102 41 98Q28 96 30 71Q4 82 1 67Q-2 55 23 46Q5 25 17 16Q29 7 43 30Q41 1 50 1Z",
};
export function FlatBotAvatar({ body = "cursor", color, size = 44, label = "" }: { body?: BotBodyId | null; color: string; size?: number; label?: string }) {
  return <svg viewBox="-6 -6 112 112" width={size} height={size} role={label ? "img" : undefined} aria-label={label || undefined} aria-hidden={label ? undefined : true} className="shrink-0">
    <g transform="rotate(-8 50 50)"><path d={shapes[body ?? "cursor"] ?? shapes.circle} fill={color} />
      <rect x="38" y="43" width="9" height="24" rx="4.5" fill="#111214" /><rect x="59" y="43" width="9" height="24" rx="4.5" fill="#111214" />
    </g>
  </svg>;
}
