#!/usr/bin/env python3
"""One-off palette migration: wine/gold -> brand orange/black/white (master prompt section 3).
Deterministic HSL remap so the whole stylesheet moves together. Usage: python3 scripts/rebrand-colours.py <files...>"""
import colorsys, re, sys

def remap(r, g, b):
    h, l, s = colorsys.rgb_to_hls(r / 255, g / 255, b / 255); h *= 360
    if l >= 0.9 or s < 0.1:                       # whites, creams, neutral greys: keep
        return r, g, b
    warm = h <= 62 or h >= 300
    if not warm:                                  # blues/greens used for status colours: keep
        return r, g, b
    if (h >= 300 or h <= 20) and s >= 0.55:       # saturated reds (errors/alerts): keep
        return r, g, b
    if l < 0.30:                                  # wine / dark brown -> warm black
        h2, s2, l2 = 24, min(s, 0.09), l * 0.78
    elif 25 <= h <= 62 and s >= 0.28 and l < 0.86:  # gold / tan accent -> brand orange
        h2, s2, l2 = 23, min(0.95, max(0.62, s * 1.7)), min(0.56, max(0.40, l * 0.88))
    elif l < 0.86:                                # mid beige / rose tones -> soft neutrals
        h2, s2, l2 = 30, s * 0.30, l
    else:                                         # light warm tints (borders/backgrounds) -> near-white neutrals
        h2, s2, l2 = 30, s * 0.30, l
    r2, g2, b2 = colorsys.hls_to_rgb(h2 / 360, l2, s2)
    return round(r2 * 255), round(g2 * 255), round(b2 * 255)

def fix(text):
    def hexrep(m):
        x = m.group(1)
        if len(x) in (3, 4): x = "".join(c * 2 for c in x)
        r, g, b = int(x[0:2], 16), int(x[2:4], 16), int(x[4:6], 16)
        r, g, b = remap(r, g, b)
        return "#%02x%02x%02x%s" % (r, g, b, x[6:8])
    def rgbrep(m):
        r, g, b = remap(int(m.group(2)), int(m.group(3)), int(m.group(4)))
        return "%s(%d,%d,%d%s" % (m.group(1), r, g, b, m.group(5))
    text = re.sub(r'#([0-9a-fA-F]{8}|[0-9a-fA-F]{6}|[0-9a-fA-F]{4}|[0-9a-fA-F]{3})\b', hexrep, text)
    return re.sub(r'(rgba?)\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)(\s*[,)])', rgbrep, text)

for path in sys.argv[1:]:
    src = open(path, encoding="utf-8").read(); out = fix(src)
    open(path, "w", encoding="utf-8").write(out); print(path, "changed" if out != src else "unchanged")
