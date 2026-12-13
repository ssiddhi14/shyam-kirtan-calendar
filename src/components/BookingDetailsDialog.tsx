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
} from '@/components/ui/dialog';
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
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Booking, BookingFormData } from '@/hooks/useBookings';
import { useAuth } from '@/hooks/useAuth';
import { Calendar, Clock, MapPin, User, Music, Trash2, Pencil, Image, Phone, MessageSquare, Upload, X } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { supabase } from '@/integrations/supabase/client';

const editSchema = z.object({
  booked_by: z.string().min(2, 'Name must be at least 2 characters').max(100, 'Name is too long'),
  kirtan_name: z.string().min(2, 'Kirtan name must be at least 2 characters').max(200, 'Kirtan name is too long'),
  kirtan_place: z.string().min(2, 'Place must be at least 2 characters').max(200, 'Place is too long'),
  booking_time: z.string().min(1, 'Please select a time'),
  phone_number: z.string().min(10, 'Phone number must be at least 10 digits').max(15, 'Phone number is too long').regex(/^[0-9+\-\s()]+$/, 'Invalid phone number').optional().or(z.literal('')),
  special_request: z.string().max(500, 'Special request is too long').optional(),
});

type EditFormData = z.infer<typeof editSchema>;

interface BookingDetailsDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  booking: Booking | null;
  onDelete?: (bookingId: string) => Promise<{ success: boolean; error?: string }>;
  onEdit?: (bookingId: string, data: Partial<BookingFormData>) => Promise<{ success: boolean; error?: string }>;
}

export function BookingDetailsDialog({ open, onOpenChange, booking, onDelete, onEdit }: BookingDetailsDialogProps) {
  const { user, isWhitelisted } = useAuth();
  const { toast } = useToast();
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [photoFile, setPhotoFile] = useState<File | null>(null);
  const [photoPreview, setPhotoPreview] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const { register, handleSubmit, reset, formState: { errors } } = useForm<EditFormData>({
    resolver: zodResolver(editSchema),
  });

  if (!booking) return null;

  const canDelete = user && isWhitelisted;
  const canEdit = user && isWhitelisted;

  const handleDelete = async () => {
    if (!onDelete) return;
    setIsDeleting(true);
    const result = await onDelete(booking.id);
    setIsDeleting(false);
    if (result.success) {
      toast({ title: 'Booking Deleted', description: 'The booking has been successfully removed.' });
      setShowDeleteConfirm(false);
      onOpenChange(false);
    } else {
      toast({ title: 'Error', description: result.error || 'Failed to delete booking', variant: 'destructive' });
    }
  };

  const handleEditOpen = () => {
    reset({
      booked_by: booking.booked_by,
      kirtan_name: booking.kirtan_name,
      kirtan_place: booking.kirtan_place,
      booking_time: booking.booking_time,
      phone_number: booking.phone_number || '',
      special_request: booking.special_request || '',
    });
    setPhotoFile(null);
    setPhotoPreview(null);
    setIsEditing(true);
  };

  const handleEditCancel = () => {
    setIsEditing(false);
    setPhotoFile(null);
    setPhotoPreview(null);
  };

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

  const uploadPhoto = async (file: File): Promise<string | null> => {
    const ext = file.name.split('.').pop();
    const filePath = `${booking.booking_date}-${Date.now()}.${ext}`;
    const { error } = await supabase.storage.from('booking-photos').upload(filePath, file, { upsert: true });
    if (error) {
      console.error('Upload error:', error);
      toast({ title: 'Photo Upload Failed', description: error.message || 'Could not upload the photo.', variant: 'destructive' });
      return null;
    }
    const { data: urlData } = supabase.storage.from('booking-photos').getPublicUrl(filePath);
    return urlData.publicUrl;
  };

  const handleEditSave = async (data: EditFormData) => {
    if (!onEdit) return;
    setIsSaving(true);
    let photoUrl: string | undefined;
    if (photoFile) {
      const url = await uploadPhoto(photoFile);
      if (!url) { setIsSaving(false); return; }
      photoUrl = url;
    }
    const result = await onEdit(booking.id, {
      booked_by: data.booked_by,
      kirtan_name: data.kirtan_name,
      kirtan_place: data.kirtan_place,
      booking_time: data.booking_time,
      ...(photoUrl ? { photo_url: photoUrl } : {}),
      ...(data.phone_number ? { phone_number: data.phone_number } : {}),
      ...(data.special_request !== undefined ? { special_request: data.special_request } : {}),
    });
    setIsSaving(false);
    if (result.success) {
      toast({ title: 'Booking Updated', description: 'Changes have been saved successfully.' });
      setIsEditing(false);
      setPhotoFile(null);
      setPhotoPreview(null);
      onOpenChange(false);
    } else {
      toast({ title: 'Error', description: result.error || 'Failed to update booking', variant: 'destructive' });
    }
  };

  return (
    <>
      <Dialog open={open} onOpenChange={(o) => { if (!o) { setIsEditing(false); setPhotoFile(null); setPhotoPreview(null); } onOpenChange(o); }}>
        <DialogContent className="sm:max-w-md flex flex-col max-h-[90vh] p-0 gap-0 overflow-hidden">

          {/* Header */}
          <div className="px-6 pt-6 pb-4 border-b border-border flex-shrink-0">
            <DialogHeader>
              <DialogTitle className="text-xl font-serif flex items-center gap-2">
                <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary/10">
                  <Music className="h-4 w-4 text-primary" />
                </div>
                {isEditing ? 'Edit Booking' : 'Kirtan Details'}
              </DialogTitle>
            </DialogHeader>
          </div>

          {isEditing ? (
            /* ── Edit Form ── */
            <form onSubmit={handleSubmit(handleEditSave)} className="flex flex-col flex-1 min-h-0">
              <div className="overflow-y-auto flex-1 px-6 py-4 space-y-4">

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <Label htmlFor="edit_booked_by" className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                      <User className="h-3.5 w-3.5" /> Name
                    </Label>
                    <Input id="edit_booked_by" {...register('booked_by')} className="h-10" />
                    {errors.booked_by && <p className="text-xs text-destructive">{errors.booked_by.message}</p>}
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="edit_phone_number" className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                      <Phone className="h-3.5 w-3.5" /> Phone
                    </Label>
                    <Input id="edit_phone_number" type="tel" placeholder="Phone number" {...register('phone_number')} className="h-10" />
                    {errors.phone_number && <p className="text-xs text-destructive">{errors.phone_number.message}</p>}
                  </div>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="edit_kirtan_name" className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                    <Music className="h-3.5 w-3.5" /> Kirtan Name
                  </Label>
                  <Input id="edit_kirtan_name" {...register('kirtan_name')} className="h-10" />
                  {errors.kirtan_name && <p className="text-xs text-destructive">{errors.kirtan_name.message}</p>}
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="edit_kirtan_place" className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                    <MapPin className="h-3.5 w-3.5" /> Location
                  </Label>
                  <Input id="edit_kirtan_place" {...register('kirtan_place')} className="h-10" />
                  {errors.kirtan_place && <p className="text-xs text-destructive">{errors.kirtan_place.message}</p>}
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <Label htmlFor="edit_booking_time" className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                      <Clock className="h-3.5 w-3.5" /> Time
                    </Label>
                    <Input id="edit_booking_time" type="time" {...register('booking_time')} className="h-10" />
                    {errors.booking_time && <p className="text-xs text-destructive">{errors.booking_time.message}</p>}
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="edit_special_request" className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                      <MessageSquare className="h-3.5 w-3.5" /> Special Request
                    </Label>
                    <Input id="edit_special_request" placeholder="Optional" {...register('special_request')} className="h-10" />
                    {errors.special_request && <p className="text-xs text-destructive">{errors.special_request.message}</p>}
                  </div>
                </div>

                {/* Photo Upload */}
                <div className="space-y-1.5">
                  <Label className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                    <Upload className="h-3.5 w-3.5" /> Replace Photo
                  </Label>
                  {photoPreview ? (
                    <div className="relative w-full h-36 rounded-xl overflow-hidden border border-border group">
                      <img src={photoPreview} alt="New preview" className="w-full h-full object-cover" />
                      <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                        <button type="button" onClick={removePhoto} className="bg-white/90 rounded-full p-1.5 text-destructive hover:bg-white transition">
                          <X className="h-4 w-4" />
                        </button>
                      </div>
                    </div>
                  ) : booking.photo_url ? (
                    <div className="relative w-full h-36 rounded-xl overflow-hidden border border-border group cursor-pointer" onClick={() => fileInputRef.current?.click()}>
                      <img src={booking.photo_url} alt="Current" className="w-full h-full object-cover opacity-60" />
                      <div className="absolute inset-0 flex flex-col items-center justify-center gap-1 text-white">
                        <Upload className="h-5 w-5 drop-shadow" />
                        <span className="text-xs font-medium drop-shadow">Click to replace</span>
                      </div>
                      <input ref={fileInputRef} type="file" accept="image/jpeg,image/jpg,image/png" onChange={handlePhotoChange} className="hidden" />
                    </div>
                  ) : (
                    <label htmlFor="edit_photo" className="flex flex-col items-center justify-center w-full h-24 rounded-xl border-2 border-dashed border-border hover:border-primary/50 hover:bg-primary/5 transition-all cursor-pointer gap-2 text-muted-foreground">
                      <Upload className="h-5 w-5" />
                      <span className="text-xs">Click to upload JPG or PNG</span>
                      <input id="edit_photo" type="file" accept="image/jpeg,image/jpg,image/png" ref={fileInputRef} onChange={handlePhotoChange} className="hidden" />
                    </label>
                  )}
                </div>

              </div>

              <div className="px-6 py-4 border-t border-border flex gap-3 flex-shrink-0 bg-background">
                <Button type="button" variant="outline" onClick={handleEditCancel} className="flex-1" disabled={isSaving}>
                  Cancel
                </Button>
                <Button type="submit" variant="saffron" disabled={isSaving} className="flex-1">
                  {isSaving ? 'Saving...' : 'Save Changes'}
                </Button>
              </div>
            </form>

          ) : (
            /* ── Details View ── */
            <Tabs defaultValue={booking.photo_url ? 'photo' : 'details'} className="flex flex-col flex-1 min-h-0">
              <div className="px-6 pt-3 flex-shrink-0">
                <TabsList className="w-full">
                  <TabsTrigger value="photo" className="flex-1 flex items-center gap-2">
                    <Image className="h-4 w-4" /> Photo
                  </TabsTrigger>
                  <TabsTrigger value="details" className="flex-1 flex items-center gap-2">
                    <Music className="h-4 w-4" /> Details
                  </TabsTrigger>
                </TabsList>
              </div>

              {/* Photo Tab */}
              <TabsContent value="photo" className="flex-1 overflow-y-auto px-6 pb-6 mt-0">
                {booking.photo_url ? (
                  <div className="mt-4 w-full rounded-xl overflow-hidden border border-border shadow-sm">
                    <img src={booking.photo_url} alt={booking.kirtan_name} className="w-full object-contain" />
                  </div>
                ) : (
                  <div className="flex flex-col items-center justify-center py-20 text-muted-foreground gap-3">
                    <div className="flex h-16 w-16 items-center justify-center rounded-full bg-muted">
                      <Image className="h-7 w-7 opacity-40" />
                    </div>
                    <p className="text-sm font-medium">No photo uploaded yet</p>
                    <p className="text-xs text-muted-foreground/70">Edit this booking to add a photo</p>
                  </div>
                )}
              </TabsContent>

              {/* Details Tab */}
              <TabsContent value="details" className="flex-1 overflow-y-auto px-6 pb-6 mt-0">
                <div className="mt-4 space-y-3">

                  {/* Kirtan name highlight */}
                  <div className="p-4 rounded-xl bg-primary/5 border border-primary/20">
                    <p className="text-xs text-muted-foreground mb-0.5">Kirtan</p>
                    <h3 className="font-serif font-bold text-lg text-foreground leading-tight">{booking.kirtan_name}</h3>
                  </div>

                  {/* Info rows */}
                  <div className="rounded-xl border border-border divide-y divide-border overflow-hidden">
                    <div className="flex items-center gap-3 px-4 py-3">
                      <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary/10 flex-shrink-0">
                        <Calendar className="h-4 w-4 text-primary" />
                      </div>
                      <div className="min-w-0">
                        <p className="text-xs text-muted-foreground">Date</p>
                        <p className="font-medium text-foreground text-sm">{format(new Date(booking.booking_date), 'EEEE, dd MMMM yyyy')}</p>
                      </div>
                    </div>

                    <div className="flex items-center gap-3 px-4 py-3">
                      <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary/10 flex-shrink-0">
                        <Clock className="h-4 w-4 text-primary" />
                      </div>
                      <div className="min-w-0">
                        <p className="text-xs text-muted-foreground">Time</p>
                        <p className="font-medium text-foreground text-sm">{booking.booking_time}</p>
                      </div>
                    </div>

                    <div className="flex items-center gap-3 px-4 py-3">
                      <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary/10 flex-shrink-0">
                        <MapPin className="h-4 w-4 text-primary" />
                      </div>
                      <div className="min-w-0">
                        <p className="text-xs text-muted-foreground">Location</p>
                        <a
                          href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(booking.kirtan_place)}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="font-medium text-primary text-sm underline underline-offset-2 hover:text-primary/80 transition-colors truncate block"
                          onClick={(e) => e.stopPropagation()}
                        >
                          {booking.kirtan_place}
                        </a>
                      </div>
                    </div>

                    <div className="flex items-center gap-3 px-4 py-3">
                      <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary/10 flex-shrink-0">
                        <User className="h-4 w-4 text-primary" />
                      </div>
                      <div className="min-w-0">
                        <p className="text-xs text-muted-foreground">Booked By</p>
                        <p className="font-medium text-foreground text-sm">{booking.booked_by}</p>
                      </div>
                    </div>

                    {booking.phone_number && (
                      <div className="flex items-center gap-3 px-4 py-3">
                        <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary/10 flex-shrink-0">
                          <Phone className="h-4 w-4 text-primary" />
                        </div>
                        <div className="min-w-0">
                          <p className="text-xs text-muted-foreground">Phone</p>
                          <a href={`tel:${booking.phone_number}`} className="font-medium text-primary text-sm">
                            {booking.phone_number}
                          </a>
                        </div>
                      </div>
                    )}

                    {booking.special_request && (
                      <div className="flex items-center gap-3 px-4 py-3">
                        <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary/10 flex-shrink-0">
                          <MessageSquare className="h-4 w-4 text-primary" />
                        </div>
                        <div className="min-w-0">
                          <p className="text-xs text-muted-foreground">Special Request</p>
                          <p className="font-medium text-foreground text-sm">{booking.special_request}</p>
                        </div>
                      </div>
                    )}
                  </div>

                  <p className="text-xs text-muted-foreground text-center pt-1">
                    Booked on {format(new Date(booking.created_at), 'dd MMM yyyy, hh:mm a')}
                  </p>

                  {(canEdit || canDelete) && (
                    <div className="flex gap-3 pt-1">
                      {canEdit && (
                        <Button variant="outline" className="flex-1" onClick={handleEditOpen}>
                          <Pencil className="h-4 w-4 mr-2" /> Edit
                        </Button>
                      )}
                      {canDelete && (
                        <Button variant="destructive" className="flex-1" onClick={() => setShowDeleteConfirm(true)}>
                          <Trash2 className="h-4 w-4 mr-2" /> Delete
                        </Button>
                      )}
                    </div>
                  )}
                </div>
              </TabsContent>
            </Tabs>
          )}
        </DialogContent>
      </Dialog>

      <AlertDialog open={showDeleteConfirm} onOpenChange={setShowDeleteConfirm}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Booking</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to delete this booking for "{booking.kirtan_name}" on{' '}
              {format(new Date(booking.booking_date), 'dd MMMM yyyy')}? This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={isDeleting}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleDelete}
              disabled={isDeleting}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              {isDeleting ? 'Deleting...' : 'Delete'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
