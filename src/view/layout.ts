export function layout(w: number, h: number, boss = false) {
  const ratio = w / h
  const portrait = ratio < 1.08
  const unit = portrait ? Math.min(w / 430, h / 810) : Math.min(w / 1440, h / 810)
  const base = portrait ? h - Math.max(h * 0.32, 251 * unit) : h * 0.726
  const wallHeight = portrait ? Math.min(w * 0.465, base * 0.47) : Math.min(w * 0.27, h * 0.406)
  const heroHeight = portrait ? Math.min(w * 0.319, wallHeight * 0.7) : Math.min(w * 0.19, h * 0.285)
  const rackWidth = portrait ? w * 0.252 : Math.min(0.185 * w, 0.339 * h)
  const inset = Math.min(w, h * 2.18)
  return {
    w,
    h,
    unit,
    portrait,
    base,
    boss,
    wallHeight: wallHeight * (boss ? 1.28 : 1),
    wallWidth: wallHeight * (boss ? 0.72 : 0.55),
    wallX: Math.round(w / 2 + inset * (portrait ? 0.29 : 0.235)),
    rackWidth,
    rackX: Math.round(w / 2 - inset * (portrait ? 0.34 : 0.302)),
    heroHeight,
    home: Math.round(w * (portrait ? 0.447 : 0.45)),
  }
}

export type Layout = ReturnType<typeof layout>
