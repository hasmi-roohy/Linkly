import Link from "next/link";
import Image from "next/image";
import { headers } from "next/headers";
import { Button } from "@/components/ui/button";
import { auth } from "@/lib/auth";

export default async function HomePage() {
  const session = await auth.api.getSession({ headers: await headers() });
  const isLoggedIn = Boolean(session);
  const ctaHref = isLoggedIn ? "/workflows" : "/login";
  const ctaLabel = isLoggedIn ? "Open dashboard" : "Get started";

  return (
    <div className="flex min-h-svh flex-col items-center justify-center bg-muted p-6">
      <div className="flex w-full max-w-md flex-col items-center gap-6 text-center">
        <div className="flex items-center gap-3">
          <Image
            src="/logos/logo.svg"
            alt="Linkly"
            width={40}
            height={40}
            priority
          />
          <span className="text-2xl font-semibold tracking-tight">Linkly</span>
        </div>
        <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">
          Build visual workflows in minutes
        </h1>
        <p className="text-muted-foreground">
          A simple, drag-and-drop automation builder. Connect triggers to
          actions and let Linkly run them for you.
        </p>
        <Button asChild size="lg">
          <Link href={ctaHref}>{ctaLabel}</Link>
        </Button>
      </div>
    </div>
  );
}
