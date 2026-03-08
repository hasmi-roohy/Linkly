import type { Metadata } from "next";
import { TRPCReactProvider } from "@/trpc/client";

export const metadata: Metadata = {
  title: "Linkly",
  description: "Linkly app",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body>
        <TRPCReactProvider>
          {children}
        </TRPCReactProvider>
      </body>
    </html>
  );
}