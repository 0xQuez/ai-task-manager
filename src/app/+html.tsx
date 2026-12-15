import { ScrollViewStyleReset } from "expo-router/html";
import type { PropsWithChildren } from "react";
import { colors, fontFamily } from "../theme";

/** Web-only HTML shell: dark page background, theme color, and system font, so overscroll and the
 * area outside the 720px column are never light. */
export default function Root({ children }: PropsWithChildren) {
  return (
    <html lang="en">
      <head>
        <meta charSet="utf-8" />
        <meta httpEquiv="X-UA-Compatible" content="IE=edge" />
        <meta name="viewport" content="width=device-width, initial-scale=1, shrink-to-fit=no" />
        <meta name="theme-color" content={colors.bg} />
        <meta name="color-scheme" content="dark" />
        <ScrollViewStyleReset />
        <style dangerouslySetInnerHTML={{ __html: pageCss }} />
      </head>
      <body>{children}</body>
    </html>
  );
}

const pageCss = `
html, body, #root { background-color: ${colors.bg}; color: ${colors.text}; }
body { font-family: ${fontFamily}; }
input, textarea { caret-color: ${colors.accent}; }
::selection { background: ${colors.accentSoft}; color: ${colors.text}; }
`;
