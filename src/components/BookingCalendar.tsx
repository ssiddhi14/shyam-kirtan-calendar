import { useState } from 'react';
import { format, startOfMonth, endOfMonth, eachDayOfInterval, isSameMonth, isToday, addMonths, subMonths, isBefore, startOfToday } from 'date-fns';
import { ChevronLeft, ChevronRight, MapPin, Clock, User, Trash2, Phone } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useBookings, Booking } from '@/hooks/useBookings';
import { useAuth } from '@/hooks/useAuth';
import { BookingDialog } from '@/components/BookingDialog';
import { BookingDetailsDialog } from '@/components/BookingDetailsDialog';
import { cn } from '@/lib/utils';
import { useToast } from '@/hooks/use-toast';
import * as SunCalc from 'suncalc';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';

// Returns 'poornima' | 'amavasya' | null for a given date
function getMoonEvent(date: Date): 'poornima' | 'amavasya' | null {
  // Check illumination for this day and next day — if fraction crosses ~0.98 (full) or ~0.02 (new), mark it
  const illum = SunCalc.getMoonIllumination(date);
  const phase = illum.phase; // 0 = new moon, 0.5 = full moon, 1 = new moon again

  // Poornima: phase near 0.5 (full moon) — within ±0.03
  if (phase >= 0.47 && phase <= 0.53) return 'poornima';
  // Amavasya: phase near 0 or 1 (new moon) — within ±0.03
  if (phase <= 0.03 || phase >= 0.97) return 'amavasya';

  return null;
}

const WEEKDAYS = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'];

export function BookingCalendar() {
  const [currentMonth, setCurrentMonth] = useState(new Date());
  const [selectedDate, setSelectedDate] = useState<Date | null>(null);
  const [showBookingDialog, setShowBookingDialog] = useState(false);
  const [showDetailsDialog, setShowDetailsDialog] = useState(false);
  const [selectedBooking, setSelectedBooking] = useState<Booking | null>(null);
  const [bookingToDelete, setBookingToDelete] = useState<Booking | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const { bookings, loading, isDateBooked, getBookingForDate, createBooking, deleteBooking, updateBooking } = useBookings();
  const syncedSelectedBooking = selectedBooking
    ? (bookings.find(b => b.id === selectedBooking.id) ?? selectedBooking)
    : null;

  const { user, isWhitelisted } = useAuth();
  const { toast } = useToast();
  const canDelete = user && isWhitelisted;

  const monthStart = startOfMonth(currentMonth);
  const monthEnd = endOfMonth(currentMonth);
  const days = eachDayOfInterval({ start: monthStart, end: monthEnd });
  const startOffset = monthStart.getDay();
  const today = startOfToday();

  const upcomingBookings = bookings.filter(b => !isBefore(new Date(b.booking_date), today));

  const handleDeleteClick = (e: React.MouseEvent, booking: Booking) => {
    e.stopPropagation();
    setBookingToDelete(booking);
  };

  const handleConfirmDelete = async () => {
    if (!bookingToDelete) return;
    setIsDeleting(true);
    const result = await deleteBooking(bookingToDelete.id);
    setIsDeleting(false);
    if (result.success) {
      toast({ title: 'Booking Deleted', description: 'The booking has been successfully removed.' });
      setBookingToDelete(null);
    } else {
      toast({ title: 'Error', description: result.error || 'Failed to delete booking', variant: 'destructive' });
    }
  };

  const handleDateClick = (date: Date) => {
    const booking = getBookingForDate(date);
    const isPast = isBefore(date, today) && !isToday(date);
    if (booking) {
      setSelectedBooking(booking);
      setShowDetailsDialog(true);
    } else if (!isPast && isSameMonth(date, currentMonth)) {
      if (user && isWhitelisted) {
        setSelectedDate(date);
        setShowBookingDialog(true);
      } else {
        toast({ title: 'Login Required', description: 'Please login to book this date.' });
      }
    }
  };

  const getDayClasses = (date: Date) => {
    const isBooked = isDateBooked(date);
    const isPast = isBefore(date, today) && !isToday(date);
    const isCurrentMonth = isSameMonth(date, currentMonth);
    const isTodayDate = isToday(date);

    return cn(
      'relative flex flex-col items-center justify-center rounded-xl transition-all duration-200 select-none',
      'h-11 md:h-14 w-full text-sm font-medium',
      {
        // out of month
        'opacity-20 pointer-events-none': !isCurrentMonth,
        // past non-booked
        'opacity-40 cursor-not-allowed': isPast && !isBooked && isCurrentMonth,
        // available future
        'cursor-pointer hover:bg-primary/10 hover:text-primary': !isBooked && !isPast && isCurrentMonth,
        // booked
        'cursor-pointer bg-primary/15 text-primary border border-primary/30 hover:bg-primary/25 shadow-sm': isBooked && isCurrentMonth,
        // today ring
        'ring-2 ring-offset-1 ring-accent': isTodayDate,
      }
    );
  };

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center h-56 gap-3">
        <div className="h-8 w-8 rounded-full border-2 border-primary border-t-transparent animate-spin" />
        <p className="text-sm text-muted-foreground">Loading calendar…</p>
      </div>
    );
  }

  return (
    <div className="w-full">

      {/* Month navigation */}
      <div className="flex items-center justify-between mb-5">
        <Button
          variant="ghost"
          size="icon"
          onClick={() => setCurrentMonth(subMonths(currentMonth, 1))}
          className="h-9 w-9 rounded-full hover:bg-primary/10 hover:text-primary"
        >
          <ChevronLeft className="h-4 w-4" />
        </Button>

        <div className="text-center">
          <h2 className="text-lg md:text-xl font-serif font-bold text-foreground">
            {format(currentMonth, 'MMMM yyyy')}
          </h2>
        </div>

        <Button
          variant="ghost"
          size="icon"
          onClick={() => setCurrentMonth(addMonths(currentMonth, 1))}
          className="h-9 w-9 rounded-full hover:bg-primary/10 hover:text-primary"
        >
          <ChevronRight className="h-4 w-4" />
        </Button>
      </div>

      {/* Weekday headers */}
      <div className="grid grid-cols-7 mb-1">
        {WEEKDAYS.map((d) => (
          <div key={d} className="flex items-center justify-center h-8 text-[11px] font-semibold text-muted-foreground tracking-wide uppercase">
            {d}
          </div>
        ))}
      </div>

      {/* Calendar grid */}
      <div className="grid grid-cols-7 gap-1">
        {Array.from({ length: startOffset }).map((_, i) => (
          <div key={`e-${i}`} className="h-11 md:h-14" />
        ))}

        {days.map((date) => {
          const booking = getBookingForDate(date);
          const isBooked = !!booking;
          const moonEvent = isSameMonth(date, currentMonth) ? getMoonEvent(date) : null;

          return (
            <div
              key={date.toISOString()}
              onClick={() => handleDateClick(date)}
              className={getDayClasses(date)}
            >
              {isBooked && booking?.photo_url && isSameMonth(date, currentMonth) ? (
                <>
                  <img
                    src={booking.photo_url}
                    alt=""
                    className="absolute inset-0 w-full h-full object-cover rounded-xl opacity-50"
                  />
                  <span className="relative z-10 font-bold drop-shadow-sm text-sm md:text-base">
                    {format(date, 'd')}
                  </span>
                </>
              ) : (
                <>
                  <span className="text-sm md:text-base">{format(date, 'd')}</span>
                  {isBooked && isSameMonth(date, currentMonth) && (
                    <span className="absolute bottom-1.5 left-1/2 -translate-x-1/2 h-1 w-1 rounded-full bg-primary" />
                  )}
                </>
              )}

              {/* Moon event indicator */}
              {moonEvent && (
                <span
                  className="absolute top-0.5 right-0.5 text-[9px] leading-none select-none"
                  title={moonEvent === 'poornima' ? 'Poornima' : 'Amavasya'}
                >
                  {moonEvent === 'poornima' ? '🌕' : '🌑'}
                </span>
              )}
            </div>
          );
        })}
      </div>

      {/* Legend */}
      <div className="flex items-center justify-center gap-4 mt-5 pb-1 flex-wrap">
        <div className="flex items-center gap-1.5">
          <div className="h-3 w-3 rounded bg-primary/15 border border-primary/30" />
          <span className="text-[11px] text-muted-foreground">Booked</span>
        </div>
        <div className="flex items-center gap-1.5">
          <div className="h-3 w-3 rounded bg-muted border border-border" />
          <span className="text-[11px] text-muted-foreground">Available</span>
        </div>
        <div className="flex items-center gap-1.5">
          <div className="h-3 w-3 rounded ring-2 ring-accent ring-offset-1" />
          <span className="text-[11px] text-muted-foreground">Today</span>
        </div>
        <div className="flex items-center gap-1.5">
          <span className="text-xs leading-none">🌕</span>
          <span className="text-[11px] text-muted-foreground">Poornima</span>
        </div>
        <div className="flex items-center gap-1.5">
          <span className="text-xs leading-none">🌑</span>
          <span className="text-[11px] text-muted-foreground">Amavasya</span>
        </div>
      </div>

      {/* Upcoming Kirtans */}
      {upcomingBookings.length > 0 && (
        <div className="mt-8">
          <div className="flex items-center gap-3 mb-4">
            <h3 className="text-base font-serif font-semibold text-foreground">Upcoming Kirtans</h3>
            <div className="flex-1 h-px bg-border" />
            <span className="text-xs font-medium text-muted-foreground bg-muted px-2 py-0.5 rounded-full">
              {upcomingBookings.length}
            </span>
          </div>

          <div className="grid gap-2.5">
            {upcomingBookings.map((booking) => (
              <div
                key={booking.id}
                onClick={() => { setSelectedBooking(booking); setShowDetailsDialog(true); }}
                className="group relative flex gap-3 p-3.5 rounded-xl border border-border/60 bg-card hover:border-primary/30 hover:shadow-sm transition-all duration-200 cursor-pointer overflow-hidden"
              >
                {/* Saffron left accent */}
                <div className="absolute left-0 top-0 bottom-0 w-0.5 rounded-l-xl bg-gradient-to-b from-primary to-accent opacity-0 group-hover:opacity-100 transition-opacity" />

                {/* Photo or date badge */}
                {booking.photo_url ? (
                  <div className="flex-shrink-0 h-14 w-14 rounded-lg overflow-hidden border border-border/50 self-center">
                    <img src={booking.photo_url} alt="" className="h-full w-full object-cover" />
                  </div>
                ) : (
                  <div className="flex-shrink-0 h-14 w-14 rounded-lg bg-primary/10 border border-primary/20 flex flex-col items-center justify-center self-center">
                    <span className="text-lg font-serif font-bold text-primary leading-none">
                      {format(new Date(booking.booking_date), 'd')}
                    </span>
                    <span className="text-[9px] font-medium text-primary/70 uppercase tracking-wide">
                      {format(new Date(booking.booking_date), 'MMM')}
                    </span>
                  </div>
                )}

                {/* Info */}
                <div className="flex-1 min-w-0">
                  <h4 className="font-semibold text-foreground text-sm truncate">{booking.kirtan_name}</h4>
                  <div className="mt-1 space-y-0.5">
                    <p className="text-xs text-muted-foreground flex items-center gap-1 truncate">
                      <MapPin className="h-3 w-3 flex-shrink-0 text-primary/60" />
                      {booking.kirtan_place}
                    </p>
                    <div className="flex items-center gap-3">
                      <p className="text-xs text-muted-foreground flex items-center gap-1">
                        <Clock className="h-3 w-3 text-primary/60" />
                        {booking.booking_time}
                      </p>
                      <p className="text-xs font-medium text-primary">
                        {format(new Date(booking.booking_date), 'dd MMM yyyy')}
                      </p>
                    </div>
                    <p className="text-xs text-muted-foreground flex items-center gap-1">
                      <User className="h-3 w-3 text-primary/60" />
                      {booking.booked_by}
                      {booking.phone_number && (
                        <>
                          <Phone className="h-3 w-3 text-primary/60 ml-2" />
                          {booking.phone_number}
                        </>
                      )}
                    </p>
                  </div>
                </div>

                {/* Delete button */}
                {canDelete && (
                  <button
                    onClick={(e) => handleDeleteClick(e, booking)}
                    className="flex-shrink-0 self-start p-1.5 rounded-lg text-muted-foreground/40 hover:text-destructive hover:bg-destructive/10 transition-colors"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {upcomingBookings.length === 0 && !loading && (
        <div className="mt-8 flex flex-col items-center justify-center py-10 text-center gap-2">
          <div className="text-3xl">🙏</div>
          <p className="text-sm font-medium text-muted-foreground">No upcoming kirtans</p>
          <p className="text-xs text-muted-foreground/60">Tap an available date to add one</p>
        </div>
      )}

      {/* Dialogs */}
      <BookingDialog
        open={showBookingDialog}
        onOpenChange={setShowBookingDialog}
        selectedDate={selectedDate}
        onSubmit={createBooking}
      />
      <BookingDetailsDialog
        open={showDetailsDialog}
        onOpenChange={setShowDetailsDialog}
        booking={syncedSelectedBooking}
        onDelete={deleteBooking}
        onEdit={updateBooking}
      />
      <AlertDialog open={!!bookingToDelete} onOpenChange={(open) => !open && setBookingToDelete(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Booking</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to delete "{bookingToDelete?.kirtan_name}" on{' '}
              {bookingToDelete && format(new Date(bookingToDelete.booking_date), 'dd MMMM yyyy')}? This cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={isDeleting}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleConfirmDelete}
              disabled={isDeleting}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              {isDeleting ? 'Deleting…' : 'Delete'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
