# Nafeel Ahamed — Portfolio

A responsive personal portfolio. Built with plain HTML, CSS, and JavaScript; there is no build step or package installation required.

## Deployment

- **Live site:** [nafeel-portfolio-one.vercel.app](https://nafeel-portfolio-one.vercel.app)
- **Source:** [github.com/nafeelahd/nafeel-portfolio](https://github.com/nafeelahd/nafeel-portfolio)
- The Vercel project is connected to this GitHub repository. Push changes to `main` to trigger a production deployment.

## Run locally

1. Open this folder in VS Code.
2. Open `index.html` directly in a browser, or use the Live Server extension and select **Open with Live Server**.

Google Fonts are loaded over the internet. The site uses system font fallbacks if they are unavailable.

## Portfolio sections

- **About** — background, education, and design experience.
- **Selected work** — brand and marketing visuals, plus the [Zoviq GitHub repository](https://github.com/nafeelahd/zoviq).
- **Toolkit** — frontend, backend, database, design, and language skills.
- **Journey** — education and work experience.
- **Contact** — email, LinkedIn, and GitHub.
- **Download CV** — a direct download link to the included PDF.

The hero is focused on software engineering. Scroll-reveal animations replay as sections enter and leave the viewport.

## Motion graphics

- **Film** — between About and Selected work, scrolling plays a short film drawn in code: shapes build an N, spread into a pattern, become lines of code, then a web page. It runs backwards when you scroll up. Change its words and colours at the top of `film.js` and in its `Words` block.
- **Terrain** — drifting contour lines behind the hero and contact panel (WebGL2, no library). They rise into a hill under the pointer.
- **Portrait disc** — a live vector shape with pen-tool anchors and handles.
- **Hero name** — letters thin out and lift near the pointer.
- **Project artwork** — code writes itself behind Zoviq; dots travel the Unifixz orbits.
- **Scroll** — the About statement lights up word by word and the Journey rail fills in.

Looping motion stops when it is off screen or the tab is hidden, and the footer has a **Pause motion** button. With the operating system's reduced-motion preference on, the graphics are shown as still images.

## Project files

- `index.html` — page structure, content, and navigation.
- `style.css` — responsive layout, visual design, and animations.
- `script.js` — navigation, replayable scroll-reveal animations and pointer effects.
- `motion.js` — the ambient motion graphics listed above.
- `film.js` — the scroll-driven film.
- `assets/nafeel-ahamed-cv.pdf` — downloadable CV.
- `assets/nafeel-portrait-watch.webp` — transparent portrait used in the hero.
- `assets/nafeel-portrait-cutout.webp` — full transparent portrait cutout.
