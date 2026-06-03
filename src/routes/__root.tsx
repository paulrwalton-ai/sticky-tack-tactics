import { Outlet, createRootRoute, HeadContent, Scripts, Link, useNavigate, useRouterState } from "@tanstack/react-router";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { AuthProvider, useAuth } from "@/lib/auth";
import { Toaster } from "@/components/ui/sonner";

import appCss from "../styles.css?url";


function NotFoundComponent() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-7xl font-bold text-foreground">404</h1>
        <p className="mt-4 text-muted-foreground">Page not found.</p>
        <Link to="/" className="mt-6 inline-block text-primary underline">
          Go home
        </Link>
      </div>
    </div>
  );
}

export const Route = createRootRoute({
  head: () => ({
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1" },
      { title: "Bench'd — AFL Team Manager" },
      {
        name: "description",
        content:
          "Manage your Australian football team: roster, positions on the ground, rotations, live stats and quarter timers.",
      },
      { property: "og:title", content: "Bench'd — AFL Team Manager" },
      { name: "twitter:title", content: "Bench'd — AFL Team Manager" },
      { name: "description", content: "AFL Field Planner helps Australian football coaches manage team lists, player positions, and game statistics." },
      { property: "og:description", content: "AFL Field Planner helps Australian football coaches manage team lists, player positions, and game statistics." },
      { name: "twitter:description", content: "AFL Field Planner helps Australian football coaches manage team lists, player positions, and game statistics." },
      { property: "og:image", content: "https://pub-bb2e103a32db4e198524a2e9ed8f35b4.r2.dev/e0892980-872b-4a34-af5d-05c7c47cecd3/id-preview-5b1a8310--0182b64a-f5ae-45ac-acef-dcf1433bd9d3.lovable.app-1777876310338.png" },
      { name: "twitter:image", content: "https://pub-bb2e103a32db4e198524a2e9ed8f35b4.r2.dev/e0892980-872b-4a34-af5d-05c7c47cecd3/id-preview-5b1a8310--0182b64a-f5ae-45ac-acef-dcf1433bd9d3.lovable.app-1777876310338.png" },
      { name: "twitter:card", content: "summary_large_image" },
      { property: "og:type", content: "website" },
    ],
    links: [{ rel: "stylesheet", href: appCss }],
  }),
  shellComponent: RootShell,
  component: RootComponent,
  notFoundComponent: NotFoundComponent,
});

function RootShell({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <head>
        <HeadContent />
      </head>
      <body>
        {children}
        <Scripts />
      </body>
    </html>
  );
}

function RootComponent() {
  const [queryClient] = useState(() => new QueryClient());
  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <OnboardingGate />
        <Outlet />
        <Toaster />
      </AuthProvider>
    </QueryClientProvider>
  );
}

// Redirect signed-in users who haven't finished onboarding (e.g. brand-new
// Google sign-ups) to the onboarding screen, except when they're already on
// auth-related routes.
function OnboardingGate() {
  const { user, loading, onboarded } = useAuth();
  const navigate = useNavigate();
  const pathname = useRouterState({ select: (s) => s.location.pathname });

  useEffect(() => {
    if (loading || !user || onboarded) return;
    const allow = ["/onboarding", "/auth", "/reset-password"];
    if (allow.some((p) => pathname.startsWith(p))) return;
    navigate({ to: "/onboarding" });
  }, [user, loading, onboarded, pathname, navigate]);

  return null;
}

