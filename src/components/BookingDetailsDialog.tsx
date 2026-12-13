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
import { Calendar, Clock, MapPin, User, Music, Trash2, Pencil, ImagePlus, Image, Phone, MessageSquare } from 'lucide-react';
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

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<EditFormData>({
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

  const uploadPhoto = async (file: File): Promise<string | null> => {
    const ext = file.name.split('.').pop();
    const filePath = `${booking.booking_date}-${Date.now()}.${ext}`;
    const { error } = await supabase.storage
      .from('booking-photos')
      .upload(filePath, file, { upsert: true });
    if (error) {
      console.error('Upload error:', error);
      toast({
        title: 'Photo Upload Failed',
        description: error.message || 'Could not upload the photo. Please try again.',
        variant: 'destructive',
      });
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
      if (!url) {
        // Upload failed — toast already shown inside uploadPhoto
        setIsSaving(false);
        return;
      }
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
        <DialogContent className="sm:max-w-md flex flex-col max-h-[90vh]">
          <DialogHeader className="flex-shrink-0">
            <DialogTitle className="text-xl font-serif flex items-center gap-2">
              <Music className="h-5 w-5 text-primary" />
              {isEditing ? 'Edit Kirtan Booking' : 'Kirtan Details'}
            </DialogTitle>
          </DialogHeader>

          {isEditing ? (
            /* ── Edit Form ── */
            <form onSubmit={handleSubmit(handleEditSave)} className="flex flex-col flex-1 min-h-0">
              <div className="overflow-y-auto flex-1 space-y-4 pr-1 mt-4">
              <div className="space-y-2">
                <Label htmlFor="edit_booked_by" className="flex items-center gap-2 text-sm font-medium">
                  <User className="h-4 w-4 text-muted-foreground" />
                  Name (Booked By)
                </Label>
                <Input
                  id="edit_booked_by"
                  {...register('booked_by')}
                  className="transition-all focus:ring-2 focus:ring-primary/20"
                />
                {errors.booked_by && <p className="text-xs text-destructive">{errors.booked_by.message}</p>}
              </div>

              <div className="space-y-2">
                <Label htmlFor="edit_kirtan_name" className="flex items-center gap-2 text-sm font-medium">
                  <Music className="h-4 w-4 text-muted-foreground" />
                  Name of Kirtan
                </Label>
                <Input
                  id="edit_kirtan_name"
                  {...register('kirtan_name')}
                  className="transition-all focus:ring-2 focus:ring-primary/20"
                />
                {errors.kirtan_name && <p className="text-xs text-destructive">{errors.kirtan_name.message}</p>}
              </div>

              <div className="space-y-2">
                <Label htmlFor="edit_kirtan_place" className="flex items-center gap-2 text-sm font-medium">
                  <MapPin className="h-4 w-4 text-muted-foreground" />
                  Place of Kirtan
                </Label>
                <Input
                  id="edit_kirtan_place"
                  {...register('kirtan_place')}
                  className="transition-all focus:ring-2 focus:ring-primary/20"
                />
                {errors.kirtan_place && <p className="text-xs text-destructive">{errors.kirtan_place.message}</p>}
              </div>

              <div className="space-y-2">
                <Label htmlFor="edit_booking_time" className="flex items-center gap-2 text-sm font-medium">
                  <Clock className="h-4 w-4 text-muted-foreground" />
                  From (Time)
                </Label>
                <Input
                  id="edit_booking_time"
                  type="time"
                  {...register('booking_time')}
                  className="transition-all focus:ring-2 focus:ring-primary/20"
                />
                {errors.booking_time && <p className="text-xs text-destructive">{errors.booking_time.message}</p>}
              </div>

              <div className="space-y-2">
                <Label htmlFor="edit_phone_number" className="flex items-center gap-2 text-sm font-medium">
                  <Phone className="h-4 w-4 text-muted-foreground" />
                  Phone Number
                </Label>
                <Input
                  id="edit_phone_number"
                  type="tel"
                  placeholder="Enter phone number"
                  {...register('phone_number')}
                  className="transition-all focus:ring-2 focus:ring-primary/20"
                />
                {errors.phone_number && <p className="text-xs text-destructive">{errors.phone_number.message}</p>}
              </div>

              <div className="space-y-2">
                <Label htmlFor="edit_special_request" className="flex items-center gap-2 text-sm font-medium">
                  <MessageSquare className="h-4 w-4 text-muted-foreground" />
                  Special Request
                </Label>
                <Input
                  id="edit_special_request"
                  placeholder="Any special request (optional)"
                  {...register('special_request')}
                  className="transition-all focus:ring-2 focus:ring-primary/20"
                />
                {errors.special_request && <p className="text-xs text-destructive">{errors.special_request.message}</p>}
              </div>

              <div className="space-y-2">
                <Label htmlFor="edit_photo" className="flex items-center gap-2 text-sm font-medium">
                  <ImagePlus className="h-4 w-4 text-muted-foreground" />
                  Replace Photo (optional)
                </Label>
                <Input
                  id="edit_photo"
                  type="file"
                  accept="image/jpeg,image/jpg,image/png"
                  ref={fileInputRef}
                  onChange={handlePhotoChange}
                  className="transition-all focus:ring-2 focus:ring-primary/20 cursor-pointer"
                />
                {photoPreview ? (
                  <div className="relative w-20 h-20 rounded-lg overflow-hidden border border-border">
                    <img src={photoPreview} alt="New preview" className="w-full h-full object-cover" />
                  </div>
                ) : booking.photo_url ? (
                  <div className="relative w-20 h-20 rounded-lg overflow-hidden border border-border opacity-60">
                    <img src={booking.photo_url} alt="Current" className="w-full h-full object-cover" />
                    <p className="absolute bottom-0 left-0 right-0 text-center text-[9px] bg-black/50 text-white py-0.5">Current</p>
                  </div>
                ) : null}
              </div>
              </div>{/* end scrollable area */}

              <div className="flex gap-3 pt-4 border-t border-border mt-4 flex-shrink-0">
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
            <Tabs defaultValue={booking.photo_url ? 'photo' : 'details'} className="mt-4">
              <TabsList className="w-full">
                <TabsTrigger value="photo" className="flex-1 flex items-center gap-2">
                  <Image className="h-4 w-4" />
                  Photo
                </TabsTrigger>
                <TabsTrigger value="details" className="flex-1 flex items-center gap-2">
                  <Music className="h-4 w-4" />
                  Details
                </TabsTrigger>
              </TabsList>

              {/* ── Photo Tab ── */}
              <TabsContent value="photo" className="mt-4">
                {booking.photo_url ? (
                  <div className="w-full rounded-xl overflow-hidden border border-border">
                    <img
                      src={booking.photo_url}
                      alt={booking.kirtan_name}
                      className="w-full object-contain max-h-[70vh]"
                    />
                  </div>
                ) : (
                  <div className="flex flex-col items-center justify-center py-16 text-muted-foreground gap-3">
                    <Image className="h-12 w-12 opacity-30" />
                    <p className="text-sm">No photo uploaded yet</p>
                  </div>
                )}
              </TabsContent>

              {/* ── Details Tab ── */}
              <TabsContent value="details" className="mt-4">
                <div className="space-y-4">
                  <div className="p-4 rounded-xl bg-primary/5 border border-primary/20">
                    <h3 className="font-serif font-bold text-lg text-foreground">{booking.kirtan_name}</h3>
                  </div>

                  <div className="grid gap-4">
                    <div className="flex items-start gap-3">
                      <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-muted">
                        <Calendar className="h-4 w-4 text-primary" />
                      </div>
                      <div>
                        <p className="text-xs text-muted-foreground">Date</p>
                        <p className="font-medium text-foreground">
                          {format(new Date(booking.booking_date), 'EEEE, dd MMMM yyyy')}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-start gap-3">
                      <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-muted">
                        <Clock className="h-4 w-4 text-primary" />
                      </div>
                      <div>
                        <p className="text-xs text-muted-foreground">Time</p>
                        <p className="font-medium text-foreground">{booking.booking_time}</p>
                      </div>
                    </div>

                    <div className="flex items-start gap-3">
                      <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-muted">
                        <MapPin className="h-4 w-4 text-primary" />
                      </div>
                      <div>
                        <p className="text-xs text-muted-foreground">Location</p>
                        <a
                          href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(booking.kirtan_place)}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="font-medium text-primary underline underline-offset-2 hover:text-primary/80 cursor-pointer transition-colors"
                          onClick={(e) => e.stopPropagation()}
                        >
                          {booking.kirtan_place}
                        </a>
                      </div>
                    </div>

                    <div className="flex items-start gap-3">
                      <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-muted">
                        <User className="h-4 w-4 text-primary" />
                      </div>
                      <div>
                        <p className="text-xs text-muted-foreground">Booked By</p>
                        <p className="font-medium text-foreground">{booking.booked_by}</p>
                      </div>
                    </div>

                    {booking.phone_number && (
                      <div className="flex items-start gap-3">
                        <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-muted">
                          <Phone className="h-4 w-4 text-primary" />
                        </div>
                        <div>
                          <p className="text-xs text-muted-foreground">Phone Number</p>
                          <a href={`tel:${booking.phone_number}`} className="font-medium text-primary">
                            {booking.phone_number}
                          </a>
                        </div>
                      </div>
                    )}

                    {booking.special_request && (
                      <div className="flex items-start gap-3">
                        <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-muted">
                          <MessageSquare className="h-4 w-4 text-primary" />
                        </div>
                        <div>
                          <p className="text-xs text-muted-foreground">Special Request</p>
                          <p className="font-medium text-foreground">{booking.special_request}</p>
                        </div>
                      </div>
                    )}
                  </div>

                  <div className="pt-4 border-t border-border">
                    <p className="text-xs text-muted-foreground text-center">
                      Booked on {format(new Date(booking.created_at), 'dd MMM yyyy, hh:mm a')}
                    </p>
                  </div>

                  {(canEdit || canDelete) && (
                    <div className="pt-2 flex gap-3">
                      {canEdit && (
                        <Button variant="outline" className="flex-1" onClick={handleEditOpen}>
                          <Pencil className="h-4 w-4 mr-2" />
                          Edit
                        </Button>
                      )}
                      {canDelete && (
                        <Button variant="destructive" className="flex-1" onClick={() => setShowDeleteConfirm(true)}>
                          <Trash2 className="h-4 w-4 mr-2" />
                          Delete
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
