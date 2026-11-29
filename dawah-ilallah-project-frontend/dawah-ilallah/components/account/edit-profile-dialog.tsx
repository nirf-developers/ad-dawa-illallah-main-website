"use client";

import { useEffect, useState } from "react";
import { toast } from "sonner";
import { apiErrorMessage } from "@/components/org-admin/shared/kit";
import { useTranslations } from "next-intl";
import { Camera, Loader2 } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { useAuthStore } from "@/store/auth-store";
import { updateMe, changePassword } from "@/lib/api/users";
import { UploadPhotoDialog } from "@/components/account/upload-photo-dialog";
import { safeImageSrc } from "@/lib/utils";

interface EditProfileDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function EditProfileDialog({ open, onOpenChange }: EditProfileDialogProps) {
  const t = useTranslations("orgAdmin.account");
  const user = useAuthStore((state) => state.user);
  const setUser = useAuthStore((state) => state.setUser);

  const [isPhotoDialogOpen, setIsPhotoDialogOpen] = useState(false);

  const [profileForm, setProfileForm] = useState({
    full_name: "",
    email: "",
    phone: "",
  });
  const [isSavingProfile, setIsSavingProfile] = useState(false);
  const [profileError, setProfileError] = useState<string | null>(null);

  const [passwordForm, setPasswordForm] = useState({
    old_password: "",
    new_password: "",
    confirm_password: "",
  });
  const [isSavingPassword, setIsSavingPassword] = useState(false);
  const [passwordError, setPasswordError] = useState<string | null>(null);

  useEffect(() => {
    if (open && user) {
      setProfileForm({
        full_name: user.full_name || "",
        email: user.email || "",
        phone: user.phone || "",
      });
      setPasswordForm({ old_password: "", new_password: "", confirm_password: "" });
      setProfileError(null);
      setPasswordError(null);
    }
  }, [open, user]);

  if (!user) return null;

  const getInitials = () => {
    if (user.full_name) {
      return user.full_name
        .split(" ")
        .map((n) => n[0])
        .join("")
        .toUpperCase()
        .slice(0, 2);
    }
    return user.username.slice(0, 2).toUpperCase();
  };

  const handleSaveProfile = async () => {
    setIsSavingProfile(true);
    setProfileError(null);
    try {
      const updated = await updateMe({
        full_name: profileForm.full_name,
        email: profileForm.email,
        phone: profileForm.phone,
      });
      setUser({
        ...user,
        full_name: updated.full_name ?? user.full_name,
        email: updated.email ?? user.email,
        phone: updated.phone ?? user.phone,
      });
      toast.success(t("toast_profile"));
    } catch (e) {
      setProfileError(apiErrorMessage(e, t("error_profile")));
    } finally {
      setIsSavingProfile(false);
    }
  };

  const handleChangePassword = async () => {
    setPasswordError(null);
    if (!passwordForm.old_password || !passwordForm.new_password) {
      setPasswordError(t("error_password_fields"));
      return;
    }
    if (passwordForm.new_password !== passwordForm.confirm_password) {
      setPasswordError(t("error_password_match"));
      return;
    }
    setIsSavingPassword(true);
    try {
      await changePassword(passwordForm.old_password, passwordForm.new_password);
      toast.success(t("toast_password"));
      setPasswordForm({ old_password: "", new_password: "", confirm_password: "" });
    } catch (e) {
      const message = apiErrorMessage(e, t("error_password")).replace(/^(old_password|new_password): /, "");
      setPasswordError(message);
    } finally {
      setIsSavingPassword(false);
    }
  };

  return (
    <>
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>{t("edit_title")}</DialogTitle>
            <DialogDescription>
              {t("edit_description")}
            </DialogDescription>
          </DialogHeader>

          <Tabs defaultValue="profile" className="w-full">
            <TabsList className="w-full">
              <TabsTrigger value="profile" className="flex-1">{t("tab_profile")}</TabsTrigger>
              {(!user.is_nirf_staff || user.has_local_password) && (
                <TabsTrigger value="password" className="flex-1">{t("tab_password")}</TabsTrigger>
              )}
            </TabsList>

            <TabsContent value="profile" className="space-y-4 pt-2">
              {user.is_nirf_staff && !user.has_local_password && (
                <p className="text-xs text-muted-foreground">{t("nirf_password_hint")}</p>
              )}
              <div className="flex flex-col items-center gap-2">
                <div className="relative">
                  <Avatar className="h-20 w-20">
                    {safeImageSrc(user.profile_photo) ? (
                      <AvatarImage src={safeImageSrc(user.profile_photo)} alt={user.full_name || user.username} />
                    ) : null}
                    <AvatarFallback className="bg-accent text-xl font-semibold text-accent-foreground">
                      {getInitials()}
                    </AvatarFallback>
                  </Avatar>
                  <Button
                    type="button"
                    size="icon"
                    variant="secondary"
                    className="absolute -bottom-1 -right-1 h-7 w-7 rounded-full border shadow"
                    onClick={() => setIsPhotoDialogOpen(true)}
                    title={t("change_photo")}
                    aria-label={t("change_photo")}
                  >
                    <Camera className="h-3.5 w-3.5" />
                  </Button>
                </div>
              </div>

              {profileError && (
                <p role="alert" className="text-xs text-destructive bg-destructive-soft p-2 rounded-md">{profileError}</p>
              )}

              <div className="space-y-2">
                <Label htmlFor="acct-full_name">{t("full_name")}</Label>
                <Input id="acct-full_name"
                  value={profileForm.full_name}
                  onChange={(e) => setProfileForm({ ...profileForm, full_name: e.target.value })}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="acct-email">{t("email")}</Label>
                <Input id="acct-email"
                  type="email"
                  value={profileForm.email}
                  onChange={(e) => setProfileForm({ ...profileForm, email: e.target.value })}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="acct-phone">{t("phone")}</Label>
                <Input id="acct-phone"
                  value={profileForm.phone}
                  onChange={(e) => setProfileForm({ ...profileForm, phone: e.target.value })}
                />
              </div>

              <DialogFooter className="pt-2">
                <Button onClick={handleSaveProfile} disabled={isSavingProfile} className="gap-2">
                  {isSavingProfile && <Loader2 className="h-4 w-4 animate-spin" />}
                  {t("save_changes")}
                </Button>
              </DialogFooter>
            </TabsContent>

            <TabsContent value="password" className="space-y-4 pt-2">
              {passwordError && (
                <p role="alert" className="text-xs text-destructive bg-destructive-soft p-2 rounded-md">{passwordError}</p>
              )}
              <div className="space-y-2">
                <Label htmlFor="acct-current_password">{t("current_password")}</Label>
                <Input id="acct-current_password"
                  type="password"
                  value={passwordForm.old_password}
                  onChange={(e) => setPasswordForm({ ...passwordForm, old_password: e.target.value })}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="acct-new_password">{t("new_password")}</Label>
                <Input id="acct-new_password"
                  type="password"
                  value={passwordForm.new_password}
                  onChange={(e) => setPasswordForm({ ...passwordForm, new_password: e.target.value })}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="acct-confirm_password">{t("confirm_password")}</Label>
                <Input id="acct-confirm_password"
                  type="password"
                  value={passwordForm.confirm_password}
                  onChange={(e) => setPasswordForm({ ...passwordForm, confirm_password: e.target.value })}
                />
              </div>

              <DialogFooter className="pt-2">
                <Button onClick={handleChangePassword} disabled={isSavingPassword} className="gap-2">
                  {isSavingPassword && <Loader2 className="h-4 w-4 animate-spin" />}
                  {t("change_password")}
                </Button>
              </DialogFooter>
            </TabsContent>
          </Tabs>
        </DialogContent>
      </Dialog>

      <UploadPhotoDialog
        open={isPhotoDialogOpen}
        onOpenChange={setIsPhotoDialogOpen}
        currentPhotoUrl={user.profile_photo}
        onUploaded={(url) => setUser({ ...user, profile_photo: url })}
      />
    </>
  );
}
