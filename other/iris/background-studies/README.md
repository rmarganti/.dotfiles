# Iris background studies

Three background treatments for the 3440×1440 wallpaper. These are review artifacts, not changes to the default renderer or desktop background. All three preserve the approved layout spacing, key colors, and labels.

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

## Review

The color wash is the preferred starting point, potentially paired with a weaker vignette. Still to decide: which treatment to keep and whether its intensity needs adjustment on the actual desktop.

Other directions not rendered here: fine monochrome grain, sparse contour lines, or soft lighting behind each layout.
