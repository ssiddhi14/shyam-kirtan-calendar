import { useAuth } from '@/hooks/useAuth';
import { Button } from '@/components/ui/button';
import { LogIn, LogOut } from 'lucide-react';
import { useNavigate } from 'react-router-dom';

export function Header() {
  const { user, isWhitelisted, signOut } = useAuth();
  const navigate = useNavigate();

  return (
    <header className="sticky top-0 z-50 w-full border-b border-border/40 bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60">
      <div className="container flex h-16 items-center justify-between px-4 md:px-8">

        {/* Brand */}
        <div className="flex items-center gap-3">
          <div className="relative flex h-10 w-10 items-center justify-center rounded-full gradient-primary shadow-soft overflow-hidden">
            <span className="text-white text-lg font-serif font-bold leading-none">श्</span>
          </div>
          <div>
            <h1 className="text-sm md:text-base font-serif font-bold text-foreground leading-tight tracking-wide">
              श्री श्याम सेवक कल्याण संघ
            </h1>
            <p className="text-[10px] text-muted-foreground tracking-widest uppercase">Kirtan Calendar</p>
          </div>
        </div>

        {/* Auth */}
        <div className="flex items-center gap-3">
          {user && isWhitelisted ? (
            <div className="flex items-center gap-3">
              <div className="hidden md:flex flex-col items-end">
                <span className="text-xs font-medium text-foreground">Admin</span>
                <span className="text-[10px] text-muted-foreground">{user.email}</span>
              </div>
              <div className="flex h-8 w-8 items-center justify-center rounded-full bg-primary/10 text-primary font-semibold text-sm">
                A
              </div>
              <Button variant="ghost" size="sm" onClick={() => signOut()} className="gap-1.5 text-muted-foreground hover:text-foreground">
                <LogOut className="h-3.5 w-3.5" />
                <span className="hidden sm:inline text-xs">Logout</span>
              </Button>
            </div>
          ) : (
            <Button variant="saffron" size="sm" onClick={() => navigate('/auth')} className="gap-2 text-xs font-medium">
              <LogIn className="h-3.5 w-3.5" />
              Admin Login
            </Button>
          )}
        </div>

      </div>
    </header>
  );
}
