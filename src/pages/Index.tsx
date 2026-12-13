import { Header } from '@/components/Header';
import { BookingCalendar } from '@/components/BookingCalendar';
import { useAuth } from '@/hooks/useAuth';
import { Helmet } from 'react-helmet-async';

const Index = () => {
  const { user, isWhitelisted } = useAuth();

  return (
    <>
      <Helmet>
        <title>Shree Shyam Sewak Kalyan Sangh — Kirtan Calendar</title>
        <meta name="description" content="Book and view upcoming Kirtan events at Shree Shyam Sewak Kalyan Sangh." />
      </Helmet>

      <div className="min-h-screen gradient-hero">
        <Header />

        <main className="container px-4 md:px-6 py-6 md:py-10 max-w-3xl">

          {/* Hero */}
          <section className="text-center mb-8 animate-slide-up">
            {/* Decorative om / divider */}
            <div className="flex items-center justify-center gap-3 mb-5">
              <div className="h-px flex-1 bg-gradient-to-r from-transparent to-primary/40" />
              <span className="text-2xl text-primary select-none">🙏</span>
              <div className="h-px flex-1 bg-gradient-to-l from-transparent to-primary/40" />
            </div>

            <h1 className="text-2xl md:text-4xl font-serif font-bold text-foreground leading-snug mb-2">
              श्री श्याम सेवक
              <br />
              <span className="text-gradient">कल्याण संघ</span>
            </h1>
            <p className="text-xs md:text-sm font-medium tracking-[0.2em] text-muted-foreground uppercase mt-3">
              Kirtan Booking Calendar
            </p>

            <div className="flex items-center justify-center gap-3 mt-5">
              <div className="h-px flex-1 bg-gradient-to-r from-transparent to-primary/40" />
              <div className="flex gap-1">
                {[...Array(3)].map((_, i) => (
                  <div key={i} className="h-1.5 w-1.5 rounded-full bg-primary/60" />
                ))}
              </div>
              <div className="h-px flex-1 bg-gradient-to-l from-transparent to-primary/40" />
            </div>
          </section>

          {/* Calendar */}
          <section className="bg-card rounded-2xl shadow-soft border border-border/50 p-4 md:p-6 animate-fade-in decorative-border">
            <BookingCalendar />
          </section>

          {/* Footer */}
          <footer className="mt-10 pb-6 text-center space-y-1">
            <p className="text-xs text-muted-foreground/70 tracking-wide uppercase">
              Shree Shyam Sewak Kalyan Sangh
            </p>
            <p className="text-base text-primary/70 font-serif">जय श्री श्याम 🙏</p>
          </footer>

        </main>
      </div>
    </>
  );
};

export default Index;
