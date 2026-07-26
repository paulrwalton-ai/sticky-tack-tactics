import { Link, useNavigate } from "@tanstack/react-router";
import { useAuth } from "@/lib/auth";
import { Button } from "@/components/ui/button";
import { useEffect, type ReactNode } from "react";
import { LogOut, Users, Calendar, Shield, Building2, CreditCard, UserCog } from "lucide-react";
import benchdLogo from "@/assets/benchd-logo.png";
import { SiteFooter } from "@/components/site-footer";

export function AppShell({ children, title }: { children: ReactNode; title?: string }) {
  const { user, loading, signOut, isAdmin, clubs } = useAuth();
  const navigate = useNavigate();
  useEffect(() => {
    if (!loading && !user) navigate({ to: "/auth" });
  }, [loading, user, navigate]);

  if (loading || !user) {
    return (
      <div className="flex min-h-screen items-center justify-center text-muted-foreground">
        Loading…
      </div>
    );
  }

  const primaryClub = clubs[0];

  return (
    <div className="min-h-screen bg-muted">
      <header className="sticky top-0 z-30 border-b bg-background">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3">
          <Link to="/teams" className="flex items-center gap-2 font-semibold">
            <img src={benchdLogo} alt="Bench'd" className="h-8 w-auto" />
          </Link>
          <nav className="flex items-center gap-1">
            <Button asChild variant="ghost" size="sm">
              <Link to="/teams">
                <Users className="h-4 w-4" /> <span className="hidden sm:inline ml-1">Teams</span>
              </Link>
            </Button>
            <Button asChild variant="ghost" size="sm">
              <Link to="/matches">
                <Calendar className="h-4 w-4" /> <span className="hidden sm:inline ml-1">Matches</span>
              </Link>
            </Button>
            {primaryClub && (
              <Button asChild variant="ghost" size="sm">
                <Link to="/clubs/$clubId" params={{ clubId: primaryClub.club_id }}>
                  <Building2 className="h-4 w-4" /> <span className="hidden sm:inline ml-1">Club</span>
                </Link>
              </Button>
            )}
            <Button asChild variant="ghost" size="sm">
              <Link to="/billing">
                <CreditCard className="h-4 w-4" /> <span className="hidden sm:inline ml-1">Plans</span>
              </Link>
            </Button>
            <Button asChild variant="ghost" size="sm">
              <Link to="/account">
                <UserCog className="h-4 w-4" /> <span className="hidden sm:inline ml-1">Account</span>
              </Link>
            </Button>
            {isAdmin && (
              <Button asChild variant="ghost" size="sm">
                <Link to="/super-admin">
                  <Shield className="h-4 w-4" /> <span className="hidden sm:inline ml-1">Admin</span>
                </Link>
              </Button>
            )}

            <Button variant="ghost" size="sm" onClick={() => signOut()}>
              <LogOut className="h-4 w-4" />
            </Button>
          </nav>
        </div>
        {title && (
          <div className="mx-auto max-w-6xl px-4 pb-3">
            <h1 className="text-xl font-bold">{title}</h1>
          </div>
        )}
      </header>
      <main className="mx-auto max-w-6xl px-4 py-6">{children}</main>
      <SiteFooter />
    </div>
  );
}
