"""Outlines of the letters in the title, for the sculptor. Needs fontTools with brotli."""
import json, pathlib, sys
from fontTools.pens.recordingPen import DecomposingRecordingPen
from fontTools.ttLib import TTFont

here = pathlib.Path(__file__).parent
font = TTFont(here / "../../node_modules/@fontsource/grenze-gotisch/files/grenze-gotisch-latin-700-normal.woff2")
glyphs, cmap = font.getGlyphSet(), font.getBestCmap()


def flat(name, x0):
    pen = DecomposingRecordingPen(glyphs)
    glyphs[name].draw(pen)
    lines, here_, at = [], [], (0, 0)
    for op, args in pen.value:
        if op == "moveTo":
            here_, at = [args[0]], args[0]
        elif op == "lineTo":
            here_.append(args[0]); at = args[0]
        elif op == "qCurveTo":
            points = list(args)
            for i, c in enumerate(points[:-1]):
                end = points[-1] if i == len(points) - 2 else ((c[0] + points[i + 1][0]) / 2, (c[1] + points[i + 1][1]) / 2)
                for k in range(1, 6):
                    t = k / 5
                    here_.append(tuple((1 - t) ** 2 * at[d] + 2 * t * (1 - t) * c[d] + t * t * end[d] for d in (0, 1)))
                at = end
        elif op == "curveTo":
            a, b, end = args
            for k in range(1, 8):
                t = k / 7
                here_.append(tuple((1 - t) ** 3 * at[d] + 3 * t * (1 - t) ** 2 * a[d] + 3 * t * t * (1 - t) * b[d] + t ** 3 * end[d] for d in (0, 1)))
            at = end
        elif op in ("closePath", "endPath"):
            lines.append([(round(x + x0, 1), round(-y, 1)) for x, y in here_])
    return lines


out, x = [], 0
for letter in "Clatterdeep":
    name = cmap[ord(letter)]
    out.append(flat(name, x))
    x += font["hmtx"][name][0] + 14
(here / "title.json").write_text(json.dumps({"width": x, "em": font["head"].unitsPerEm, "letters": out}))
print(x, font["head"].unitsPerEm)
