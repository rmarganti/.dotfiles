# Iris background studies

Nine background treatments for the 3440×1440 wallpaper. These are review artifacts, not changes to the default renderer or desktop background. All three preserve the approved layout spacing, key colors, and labels.

Compare at native resolution: the dot texture is intentionally faint and can disappear in scaled previews.

## Baseline

![Approved flat background](../iris-wallpaper-dark-3440x1440.png)

## 1. Vignette

Darken the edges without adding detail. The black radial gradient stays transparent through its first 30%, reaching 32% opacity at its outer stop, with a 70% radius.

![Vignette](01-vignette.png)

## 2. Fine dots + vignette

Add a technical-paper texture beneath the same vignette. Dots use a 24 px grid, a 0.8 px radius, and `#9aa5b5` at 12% opacity.

![Fine dots and vignette](02-fine-dots.png)

## 3. Color wash

Add broad, low-contrast color without a repeating pattern:

- Cool wash: `#53648b` at 13% opacity, centered at 25% / 35%, with a 65% radius.
- Warm wash: `#7c6044` at 8% opacity, centered at 80% / 75%, with a 60% radius.
- Both fade to transparent. No vignette in this version.

![Color wash](03-color-wash.png)

## 4. Orbital arcs + vignette

Overlapping families of tilted ellipses create broad contour-like curves. Detail fades behind the four layouts, leaving the gutters more expressive.

![Orbital arcs](04-orbital-arcs.png)

## 5. Isometric lattice + vignette

A fine triangular lattice with larger cube-like hexagonal facets. The most regular and technical of the geometric studies.

![Isometric lattice](05-isometric-lattice.png)

## 6. Faceted wireframe + vignette

An irregular triangular mesh with faintly shaded faces. Larger shapes make this more angular and less repetitive than the lattice.

![Faceted wireframe](06-faceted-wireframe.png)

## 7. Expanded orbits + vignette

Extend the original three ellipse families beyond the canvas and add smaller inner rings. This fills the corner gaps while creating more intersections across the background. Ring spacing is wider to limit the added density.

![Expanded orbits](07-expanded-orbits.png)

## 8. Warped orbits + vignette

A single family of rings flows across the entire canvas, with a smooth spatial warp instead of intersecting orbit families. This fills the corners while keeping a calmer, more continuous pattern.

![Warped orbits](08-warped-orbits.png)

## 9. Center-faded warped orbits

Keep #8's geometry and background vignette, but fade the linework toward the middle. An elliptical radial gradient changes stroke opacity from 6% at the center to 22% at the edges, never reaching zero. The existing softening behind the layouts remains unchanged.

![Center-faded warped orbits](09-center-faded-orbits.png)

## Review

The vignette was the favorite from the first round, followed by the orbital arcs from the second. The third round explores extending that geometry into the empty corners: expanded orbits add complexity, while warped orbits favor continuous flow. All geometric treatments fade behind the layouts to reduce competition with the legends.

Warped orbits (#8) is the current direction. #9 explores a quieter center without removing the linework entirely. Still to decide: the final fade strength on the actual desktop.
