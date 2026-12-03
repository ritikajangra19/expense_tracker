import type { Metadata } from "next";
import { Bricolage_Grotesque, DM_Sans } from "next/font/google";
import { FeedbackProvider } from "@/components/Feedback";
import "./globals.css";

const display = Bricolage_Grotesque({ subsets: ["latin"], variable: "--font-display" });
const body = DM_Sans({ subsets: ["latin"], variable: "--font-body" });

export const metadata: Metadata = {
  title: "paisa. - expense tracker",
  description: "Personal expense tracker with automatic categories",
};

// Runs before the first paint so the saved theme never flashes the wrong colours.
// It also reloads the page when the browser restores an old copy from memory
// (Back button, reopened tab), so old styles and totals never show.
// "auto" (or nothing saved) follows the phone or computer setting, and keeps following it.
const themeScript = `try{var m=matchMedia("(prefers-color-scheme: dark)"),f=function(){var t=localStorage.getItem("theme");document.documentElement.dataset.theme=t==="light"||t==="dark"?t:m.matches?"dark":"light"};f();m.addEventListener("change",f)}catch(e){}document.documentElement.classList.add("js");addEventListener("pageshow",function(e){if(e.persisted)location.reload()})`;
export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${display.variable} ${body.variable}`} data-scroll-behavior="smooth" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      {/* Extensions such as Grammarly add attributes to <body>; don't warn about those. */}
      <body className="min-h-screen antialiased" suppressHydrationWarning>
        <FeedbackProvider>{children}</FeedbackProvider>
      </body>
    </html>
  );
}
