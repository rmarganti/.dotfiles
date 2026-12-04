"""Run with: python3 -m unittest discover -s other/iris -p 'test_*.py'."""

import json
from pathlib import Path
import runpy
import unittest
import xml.etree.ElementTree as ET

HERE = Path(__file__).resolve().parent
RENDER = runpy.run_path(str(HERE / "iris-layout-to-svg.py"))["render"]
NS = {"svg": "http://www.w3.org/2000/svg"}


class WallpaperTests(unittest.TestCase):
    def render(self, canvas=None, theme="dark", columns=2):
        layout = json.loads((HERE / "iris-layout.json").read_text())
        return ET.fromstring(RENDER(layout, ["Base", "Sym", "Num", "Nav"], columns, canvas, theme))

    def test_plain_layout_has_no_background_art(self):
        svg = self.render()
        self.assertIsNone(svg.find('.//*[@id="line-fade"]'))

    def test_line_fade_never_disappears(self):
        svg = self.render((3440, 1440))
        gradient = svg.find('.//*[@id="line-fade"]')
        opacities = [float(stop.attrib["stop-opacity"]) for stop in gradient]
        self.assertEqual(opacities, sorted(opacities))
        self.assertEqual(opacities[0], 0.06)
        self.assertEqual(opacities[-1], 0.22)
        self.assertTrue(all(opacity > 0 for opacity in opacities))
        self.assertEqual(len(svg.findall('.//svg:path', NS)), len(range(80, 5200, 78)))

    def test_other_sizes_and_themes(self):
        for size, columns in [((1920, 1080), 2), ((1080, 1920), 1)]:
            for theme in ("light", "dark", "auto"):
                with self.subTest(size=size, theme=theme):
                    svg = self.render(size, theme, columns)
                    self.assertEqual(svg.attrib["viewBox"], f"0 0 {size[0]} {size[1]}")
                    self.assertIsNotNone(svg.find('.//*[@id="line-fade"]'))


if __name__ == "__main__":
    unittest.main()
