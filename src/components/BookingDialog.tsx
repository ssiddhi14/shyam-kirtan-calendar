import { useState, useRef } from 'react';
import { format } from 'date-fns';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useToast } from '@/hooks/use-toast';
import { BookingFormData } from '@/hooks/useBookings';
import { Calendar, Clock, MapPin, User, Music, Phone, MessageSquare, Upload, X } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';

const bookingSchema = z.object({
  booked_by: z.string().min(2, 'Name must be at least 2 characters').max(100, 'Name is too long'),
  kirtan_name: z.string().min(2, 'Kirtan name must be at least 2 characters').max(200, 'Kirtan name is too long'),
  kirtan_place: z.string().min(2, 'Place must be at least 2 characters').max(200, 'Place is too long'),
  booking_time: z.string().min(1, 'Please select a time'),
  phone_number: z.string().min(10, 'Phone number must be at least 10 digits').max(15, 'Phone number is too long').regex(/^[0-9+\-\s()]+$/, 'Invalid phone number'),
  special_request: z.string().max(500, 'Special request is too long').optional(),
});

type FormData = z.infer<typeof bookingSchema>;

interface BookingDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  selectedDate: Date | null;
  onSubmit: (data: BookingFormData) => Promise<{ success: boolean; error?: string }>;
}

export function BookingDialog({ open, onOpenChange, selectedDate, onSubmit }: BookingDialogProps) {
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [photoFile, setPhotoFile] = useState<File | null>(null);
  const [photoPreview, setPhotoPreview] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const { toast } = useToast();

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<FormData>({
    resolver: zodResolver(bookingSchema),
    defaultValues: {
      booked_by: '',
      kirtan_name: '',
      kirtan_place: '',
      booking_time: '',
      phone_number: '',
      special_request: '',
    },
  });

  const handlePhotoChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      if (!['image/jpeg', 'image/jpg', 'image/png'].includes(file.type)) {
        toast({ title: 'Invalid file', description: 'Only JPG and PNG images are allowed', variant: 'destructive' });
        return;
      }
      if (file.size > 5 * 1024 * 1024) {
        toast({ title: 'File too large', description: 'Image must be under 5MB', variant: 'destructive' });
        return;
      }
      setPhotoFile(file);
      setPhotoPreview(URL.createObjectURL(file));
    }
  };

  const removePhoto = () => {
    setPhotoFile(null);
    setPhotoPreview(null);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const uploadPhoto = async (file: File, bookingDate: string): Promise<string | null> => {
    const ext = file.name.split('.').pop();
    const filePath = `${bookingDate}-${Date.now()}.${ext}`;
    const { error } = await supabase.storage.from('booking-photos').upload(filePath, file);
    if (error) {
      console.error('Upload error:', error);
      return null;
    }
    const { data: urlData } = supabase.storage.from('booking-photos').getPublicUrl(filePath);
    return urlData.publicUrl;
  };

  const handleFormSubmit = async (data: FormData) => {
    if (!selectedDate) return;
    setIsSubmitting(true);
    let photoUrl: string | undefined;
    if (photoFile) {
      const url = await uploadPhoto(photoFile, format(selectedDate, 'yyyy-MM-dd'));
      if (url) photoUrl = url;
    }
    const result = await onSubmit({
      booked_by: data.booked_by,
      kirtan_name: data.kirtan_name,
      kirtan_place: data.kirtan_place,
      booking_time: data.booking_time,
      booking_date: format(selectedDate, 'yyyy-MM-dd'),
      photo_url: photoUrl,
      phone_number: data.phone_number,
      special_request: data.special_request,
    });
    setIsSubmitting(false);
    if (result.success) {
      toast({ title: '🎉 Booking Confirmed!', description: `Kirtan booked for ${format(selectedDate, 'dd MMMM yyyy')}` });
      reset();
      setPhotoFile(null);
      setPhotoPreview(null);
      onOpenChange(false);
    } else {
      toast({ title: 'Booking Failed', description: result.error || 'Something went wrong', variant: 'destructive' });
    }
  };

  const handleClose = () => {
    reset();
    setPhotoFile(null);
    setPhotoPreview(null);
    onOpenChange(false);
  };

  if (!selectedDate) return null;

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className="sm:max-w-md flex flex-col max-h-[90vh] p-0 gap-0 overflow-hidden">
        {/* Header */}
        <div className="px-6 pt-6 pb-4 border-b border-border flex-shrink-0">
          <DialogHeader>
            <DialogTitle className="text-xl font-serif flex items-center gap-2">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary/10">
                <Calendar className="h-4 w-4 text-primary" />
              </div>
              Book Kirtan
            </DialogTitle>
            <DialogDescription className="mt-1">
              Booking for{' '}
              <span className="font-semibold text-primary">
                {format(selectedDate, 'EEEE, dd MMMM yyyy')}
              </span>
            </DialogDescription>
          </DialogHeader>
        </div>

        <form onSubmit={handleSubmit(handleFormSubmit)} className="flex flex-col flex-1 min-h-0">
          <div className="overflow-y-auto flex-1 px-6 py-4 space-y-4">

            {/* Name + Phone side by side on larger screens */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label htmlFor="booked_by" className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  <User className="h-3.5 w-3.5" /> Name
                </Label>
                <Input
                  id="booked_by"
                  placeholder="Your name"
                  {...register('booked_by')}
                  className="h-10"
                />
                {errors.booked_by && <p className="text-xs text-destructive">{errors.booked_by.message}</p>}
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="phone_number" className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  <Phone className="h-3.5 w-3.5" /> Phone
                </Label>
                <Input
                  id="phone_number"
                  placeholder="Phone number"
                  type="tel"
                  {...register('phone_number')}
                  className="h-10"
                />
                {errors.phone_number && <p className="text-xs text-destructive">{errors.phone_number.message}</p>}
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="kirtan_name" className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                <Music className="h-3.5 w-3.5" /> Kirtan Name
              </Label>
              <Input
                id="kirtan_name"
                placeholder="Enter kirtan name"
                {...register('kirtan_name')}
                className="h-10"
              />
              {errors.kirtan_name && <p className="text-xs text-destructive">{errors.kirtan_name.message}</p>}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="kirtan_place" className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                <MapPin className="h-3.5 w-3.5" /> Location
              </Label>
              <Input
                id="kirtan_place"
                placeholder="Enter location"
                {...register('kirtan_place')}
                className="h-10"
              />
              {errors.kirtan_place && <p className="text-xs text-destructive">{errors.kirtan_place.message}</p>}
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label htmlFor="booking_time" className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  <Clock className="h-3.5 w-3.5" /> Time
                </Label>
                <Input
                  id="booking_time"
                  type="time"
                  {...register('booking_time')}
                  className="h-10"
                />
                {errors.booking_time && <p className="text-xs text-destructive">{errors.booking_time.message}</p>}
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="special_request" className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  <MessageSquare className="h-3.5 w-3.5" /> Special Request
                </Label>
                <Input
                  id="special_request"
                  placeholder="Optional"
                  {...register('special_request')}
                  className="h-10"
                />
                {errors.special_request && <p className="text-xs text-destructive">{errors.special_request.message}</p>}
              </div>
            </div>

            {/* Photo Upload */}
            <div className="space-y-1.5">
              <Label className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                <Upload className="h-3.5 w-3.5" /> Photo (optional)
              </Label>
              {photoPreview ? (
                <div className="relative w-full h-36 rounded-xl overflow-hidden border border-border group">
                  <img src={photoPreview} alt="Preview" className="w-full h-full object-cover" />
                  <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                    <button
                      type="button"
                      onClick={removePhoto}
                      className="bg-white/90 rounded-full p-1.5 text-destructive hover:bg-white transition"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              ) : (
                <label
                  htmlFor="photo"
                  className="flex flex-col items-center justify-center w-full h-24 rounded-xl border-2 border-dashed border-border hover:border-primary/50 hover:bg-primary/5 transition-all cursor-pointer gap-2 text-muted-foreground"
                >
                  <Upload className="h-5 w-5" />
                  <span className="text-xs">Click to upload JPG or PNG</span>
                  <input
                    id="photo"
                    type="file"
                    accept="image/jpeg,image/jpg,image/png"
                    ref={fileInputRef}
                    onChange={handlePhotoChange}
                    className="hidden"
                  />
                </label>
              )}
            </div>

          </div>

          {/* Footer buttons */}
          <div className="px-6 py-4 border-t border-border flex gap-3 flex-shrink-0 bg-background">
            <Button type="button" variant="outline" onClick={handleClose} className="flex-1" disabled={isSubmitting}>
              Cancel
            </Button>
            <Button type="submit" variant="saffron" disabled={isSubmitting} className="flex-1">
              {isSubmitting ? 'Booking...' : 'Confirm Booking'}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
