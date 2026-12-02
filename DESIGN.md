---
version: "2.0"
name: Alif Ihsan Portfolio Design System
description: Design tokens and rules for portfolio.alifihsan.my.id. Light by default, with a dark variant.
colors:
  primary: "#bd420b"
  background: "#fbfbfb"
  surface: "#ffffff"
  surface-soft: "#f0f0f2"
  outline: "#e2e2e6"
  foreground: "#141417"
  muted: "#54555c"
  accent: "#bd420b"
  accent-ink: "#ffffff"
  blue: "#1f4fe0"
  focus-ring: "#1f4fe0"
  dark-background: "#121214"
  dark-surface: "#1d1d21"
  dark-surface-soft: "#19191c"
  dark-outline: "#2f2f35"
  dark-foreground: "#f4f4f6"
  dark-muted: "#a9aab2"
  dark-accent: "#ff9a66"
  dark-accent-ink: "#2a1306"
  dark-blue: "#9db4ff"
  dark-focus-ring: "#9db4ff"
typography:
  headline-display:
    fontFamily: "Manrope"
    fontSize: "58px"
    fontWeight: 800
    lineHeight: 1.06
    letterSpacing: "-0.035em"
  headline-section:
    fontFamily: "Manrope"
    fontSize: "48px"
    fontWeight: 800
    lineHeight: 1.12
    letterSpacing: "-0.035em"
  body-lede:
    fontFamily: "Manrope"
    fontSize: "19px"
    fontWeight: 400
    lineHeight: 1.6
  body-md:
    fontFamily: "Manrope"
    fontSize: "16px"
    fontWeight: 400
    lineHeight: 1.6
  body-sm:
    fontFamily: "Manrope"
    fontSize: "14px"
    fontWeight: 400
    lineHeight: 1.5
rounded:
  sm: "13px"
  md: "18px"
  lg: "20px"
  full: "9999px"
spacing:
  sm: "8px"
  md: "16px"
  lg: "24px"
  xl: "40px"
  measure: "72rem"
components:
  button-primary:
    backgroundColor: "{colors.accent}"
    textColor: "{colors.accent-ink}"
    rounded: "{rounded.full}"
    typography: "{typography.body-md}"
  card:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.foreground}"
    rounded: "{rounded.md}"
    padding: "24px"
---

# Alif Ihsan Portfolio Design System

## Overview

A light, open page where the project screenshots carry the colour. The direction takes its feel from the "Daytake" landing page component on 21st.dev (tilted wall of pictures, two drifting rows, wave-line cards and two-tone headlines). Only the feel is borrowed: layout and code are rebuilt in Astro with this site's own content.

Dials: ENERGY 2, RHYTHM 2, MOTION 1. Motion is limited to the hero wall on scroll, the ID card on its lanyard, the home gallery and short reveals.

## Colors

- **Blue** (`--blue`) is the engineering half of the headline, the AI skills rule and text links.
- **Orange** (`--accent`) is the design half of the headline, the primary action, the primary action elsewhere and the current-page marker.
- Both roles get equal weight: one colour each.
- Neutrals do the rest. They are plain greys with no tint, so screenshots in any colour sit well on the page.
- Decorative plates (Experience, About) use light tints of the same blue and orange, plus grey.
- The page background carries a faint wash of the two headline colours: 7% blue fading down from the top, 7% orange rising from the bottom. Both mix with `--bg`, so dark mode follows on its own. No pattern sits behind text.
- Light is the default. Dark follows the system setting, and the header toggle overrides both. Every colour change must work in both.
- Text must reach 4.5:1 against its background (3:1 for large text).

## Typography

Manrope for headings and text, chosen to keep the rounded, friendly shapes of the reference. JetBrains Mono appears only where the content is technical: stack names, filter counts and TODO tags. Sentence case throughout, with no wide-tracked uppercase.

## Layout

- Content is capped at 72rem. The hero wall runs to the edge of the screen.
- Above 1440px wide the root font size grows with the screen (16px at 1440, about 19px at 1920, 24px at 2560), so the whole page scales instead of leaving a small column in the middle. Sizes are in rem for this reason; the ID card caps at 15rem and also shrinks to fit the height of its frame.
- Switching language keeps the reader's place: the block at the top of the screen (same markup in both languages) lands in the same spot on the other side, filters and the drifting rows included.
- Home order: hero, project gallery, experience, about, contact. There is no separate list page: `/work/` and `/id/work/` forward to the projects on the home page, keeping the filters in the address.
- Section headings are centred.
- Projects lead with AI and engineering work.
- Experience is a vertical list, newest first. Several roles in one organisation share a plate.
- Below 64rem the hero wall and the ID card move under the text.

## Motion

Scroll parallax follows the reference without pinning: the hero columns travel in opposite directions while the headline lags, project rows glide in from the right, and each experience row slides together as it scrolls in. Everything is tied to scroll position, runs backwards too, is skipped under reduced motion, and settles at once for keyboard focus.

## Hover

Project cards grow slightly and their picture zooms inside its frame. In the 3D view the front card lifts instead of growing. Touch screens get no hover effect.

## Elevation & Depth

Shadows are soft and tinted, and only on the hero tiles, which sit above the page. Cards are separated by a hairline border.

Buttons and icon tiles are flat: no shadow, no glow, no lift. Hover fills them (`--bg-soft`), darkens the primary one, or inverts the contact tiles. Labels carry no arrow characters. Direction controls (3D previous/next, "All work") use a short drawn chevron, and the one external link ("Visit the live site") a small drawn north-east mark, since it opens another site in a new tab.

## Shapes

13px for pictures, 18px for cards, 20px for large panels, full pill for buttons and tags.

## Components

- **Hero wall:** three columns of real screenshots, tilted in 3D and faded so the ID card reads in front. It flattens as the page scrolls. It is decorative (`aria-hidden`).
- **ID card:** hangs in front of the hero wall from a blue lanyard printed with the name and both roles (ported from the "Lanyard Badge" component on 21st.dev to plain TypeScript, no React). Drag to swing, flick to spin, tap or Enter to flip. Front: photo, name, the two roles in blue and orange, school on a blue band. Back: portfolio, email, GitHub, LinkedIn. Both faces keep fixed printed colours in either theme. The photo is the owner's own (`/img/alif-ihsan.webp`); without it the front falls back to initials, never a stock face. The loop pauses off screen; with reduced motion the card hangs still and flips without spinning.
- **Project gallery (home):** a filter (All, AI, Full-Stack, Front-end, UI/UX, Desktop) and an icon-only view switch (with accessible names), remembered per visitor. It never pins the page.
  - **Two rows** (default): compact cards (picture, name, role, first three tools), tilted 2 degrees and drifting in opposite directions. They wait while the mouse is on a card, on keyboard focus inside them and manual swiping, and have a pause button. With reduced motion or without JavaScript each row is a plain swipeable list.
  - **3D:** small cards standing in a circle with the front one enlarged. With fewer than eight cards they form an arc at a fixed angle, so the neighbours stay visible without repeating a project. It turns only on drag, arrow buttons, arrow keys or a click on a side card.
- A filter with fewer than seven projects shows them in a still, centred grid instead of drifting rows.
- Each card carries its context (internship, personal, academic, competition, final project) as a small label, not a filter.
- Switching between Two rows and 3D morphs each project card from one place to the other. Both views use the same card (`ProjectCard.astro`) (same-document View Transition, about 600ms). It is skipped under reduced motion and in browsers without the API.
- Two filters work together: kind of work and project type (all types, internship, academic and competition, personal). Each button shows how many projects it would leave, and a choice that would leave none is disabled.
- The Work menu item scrolls to this section.
- **Project page:** picture on the left and words on the right, all the way down. Order: main picture with title, links and facts; problem, what I built and result; the written story; screens one per row with a numbered caption; phone screens; previous and next. Anything not written yet is left out. Opening a project from a home card grows the card's picture, with its window bar, into the main picture; "All work" and the browser's Back button shrink it back into its card. The drifting rows remember their place when a project is opened, so the card is where it was; if it is still off screen, the picture shrinks and fades instead. The header stays still and the rest swaps quickly (old page fades out, new page rises in), so the two pages never show on top of each other. Cross-document View Transitions run in Chromium browsers only; other browsers and reduced motion get a plain page load.
- **About:** two-tone heading; a collage of three project screens on a tilted pastel plate beside the bio and education; then three skill columns marked by a coloured rule (blue AI / Data, neutral Web, orange Design). No portrait until the owner supplies a photo.
- **Contact:** one centred gradient block closing the page: a two-tone invitation open to jobs and projects alike, then logo buttons (LinkedIn, GitHub, Instagram, email, each with its name underneath). The email address in words sits in the footer.
- **Experience:** one organisation per row, tilted pastel plate on the left holding the organisation's own logo (from its website or supplied by the owner, in `public/img/logos/`) in a circle: on white, or filling it when the mark comes on its own coloured ground (Al-Fath). Initials stand in only where no logo exists. Telkomsel shows the Virtuship mark, the programme the internship runs under, every role with its full description on the right. Nothing is hidden behind a click. A thin wave runs down through the plates on wide screens. Notes not written yet are left out.
- **Images:** every thumbnail needs a 640px copy in `public/img/small/`.

## Do's and Don'ts

### Do's
- Use real screenshots and real results.
- Keep 44px touch targets and a visible focus ring.
- Stop non-essential motion under `prefers-reduced-motion`.
- Update the English and Indonesian copy together.

### Don'ts
- Don't pin sections or take over scrolling. The page always scrolls normally.
- Don't add counters, testimonials, trust badges or logos without a real source.
- Don't add looping motion without a pause button. The home gallery is the only loop.
- Don't use em dashes in page copy.
