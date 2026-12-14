import { ViewAsBanner } from "@/components/admin/ViewAsBanner";
import type { Metadata } from "next";
import { BRAND } from "@/lib/brand";
import { RefCapture } from "@/components/RefCapture";
import { THEME_BOOTSTRAP } from "@/lib/theme";
import "./globals.css";

export const metadata: Metadata = {
  title: `${BRAND.APP_NAME} — your idea, running itself`,
  description: BRAND.SUBTAGLINE,
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    // data-theme is set before paint by THEME_BOOTSTRAP (light/dark toggle in the
    // site header), so React must not complain that it differs from the server HTML.
    <html lang="en" data-theme="dark" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_BOOTSTRAP }} />
      </head>
      <body>
        <ViewAsBanner />
        <RefCapture />
        {children}
      </body>
    </html>
  );
}
