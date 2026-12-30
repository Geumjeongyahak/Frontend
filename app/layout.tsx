import { Suspense } from "react";
import type { Metadata } from "next";

import { AppToastContainer, QueryProvider, StyledComponentsRegistry } from "@fsd/_app/providers";
import Header from "@/components/layout/Header";
import { AppBackNavigationGuard } from "@fsd/_app/navigation";
import MobileBootstrap from "@/pwa/bootstrap/MobileBootstrap";
import "react-toastify/dist/ReactToastify.css";
import "@toast-ui/editor/dist/toastui-editor.css";
import "@toast-ui/editor/dist/toastui-editor-viewer.css";
import "./globals.css";

export const metadata: Metadata = {
  title: "금정열린배움터",
  description: "금정열린배움터 업무지원 플랫폼",
  manifest: "/manifest.webmanifest",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="ko">
      <body>
        <StyledComponentsRegistry>
          <QueryProvider>
            <MobileBootstrap />
            <Suspense fallback={null}>
              <AppBackNavigationGuard />
            </Suspense>
            <Header />
            {children}
            <AppToastContainer />
          </QueryProvider>
        </StyledComponentsRegistry>
      </body>
    </html>
  );
}
