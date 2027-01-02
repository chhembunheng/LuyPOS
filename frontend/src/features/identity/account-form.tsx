"use client";

import { PageHeader } from "@/components/page-header";
import axios from "axios";
import { Camera, Check, Eye, EyeOff, LoaderCircle, LockKeyhole, Mail, ShieldCheck, Trash2, UserRound } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { toast } from "sonner";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useMessages } from "@/features/preferences/provider";
import { getApiErrorMessage } from "@/lib/api-error";
import { AccountAvatar } from "./account-avatar";
import { minimumPasswordLength, maximumPasswordLength, avatarApi, avatarSource, avatarTypes, maxAvatarBytes, passwordApi, type AccountProfile } from "./account-routes";

const photoError = "Choose a JPG, PNG or WebP image up to 2 MB.";
const passwordFields = [
  ["currentPassword", "Current password"],
  ["newPassword", "New password"],
  ["confirmPassword", "Confirm password"],
] as const;
type PasswordField = typeof passwordFields[number][0];

export function AccountForm({ initial }: { initial: AccountProfile }) {
  const t = useMessages();
  const router = useRouter();
  const [profile, setProfile] = useState(initial);
  const [file, setFile] = useState<File>();
  const [preview, setPreview] = useState<string>();
  const [photoBusy, setPhotoBusy] = useState(false);
  const [photoErrorMessage, setPhotoErrorMessage] = useState("");
  const [passwordBusy, setPasswordBusy] = useState(false);
  const [passwordError, setPasswordError] = useState("");
  const [visiblePasswords, setVisiblePasswords] = useState<PasswordField[]>([]);
  const [photoChecking, setPhotoChecking] = useState(false);
  const photoSelection = useRef(0);

  useEffect(() => () => { if (preview) URL.revokeObjectURL(preview); }, [preview]);

  async function choosePhoto(selected?: File) {
    setPhotoErrorMessage("");
    if (!selected) return;
    const selection = ++photoSelection.current;
    if (!avatarTypes.includes(selected.type) || !selected.size || selected.size > maxAvatarBytes) {
      setPhotoChecking(false);
      setPhotoErrorMessage(photoError);
      return;
    }
    setPhotoChecking(true);
    try {
      const bitmap = await createImageBitmap(selected);
      bitmap.close();
      if (selection !== photoSelection.current) return;
      setFile(selected);
      setPreview(URL.createObjectURL(selected));
    } catch {
      if (selection === photoSelection.current) setPhotoErrorMessage(photoError);
    } finally {
      if (selection === photoSelection.current) setPhotoChecking(false);
    }
  }

  async function savePhoto(remove = false) {
    if (photoBusy || photoChecking || (!remove && !file)) return;
    setPhotoBusy(true);
    setPhotoErrorMessage("");
    try {
      const form = new FormData();
      if (file) form.set("image", file);
      const { data } = remove ? await axios.delete<AccountProfile>(avatarApi) : await axios.put<AccountProfile>(avatarApi, form);
      setProfile(data);
      setFile(undefined);
      setPreview(undefined);
      router.refresh();
      toast.success(t("Profile photo updated."));
    } catch (error) {
      setPhotoErrorMessage(getApiErrorMessage(error, "Unable to update profile photo."));
    } finally { setPhotoBusy(false); }
  }

  async function changePassword(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (passwordBusy) return;
    const form = event.currentTarget;
    const fields = new FormData(form);
    const currentPassword = String(fields.get("currentPassword") ?? "");
    const newPassword = String(fields.get("newPassword") ?? "");
    const confirmPassword = String(fields.get("confirmPassword") ?? "");
    setPasswordError("");
    if (newPassword !== confirmPassword) { setPasswordError("Passwords do not match."); return; }
    if (newPassword === currentPassword) { setPasswordError("Choose a different password."); return; }
    setPasswordBusy(true);
    try {
      await axios.put(passwordApi, { currentPassword, newPassword, confirmPassword });
      form.reset();
      setVisiblePasswords([]);
      toast.success(t("Password changed. Other sessions have been signed out."));
    } catch (error) {
      setPasswordError(getApiErrorMessage(error, "Unable to change password."));
    } finally { setPasswordBusy(false); }
  }

  const name = profile.displayName || profile.displayNameEn || profile.username;
  const secondaryName = profile.displayNameEn && profile.displayNameEn !== name ? profile.displayNameEn : null;
  const role = profile.roleKh || profile.role;
  const busyPhoto = photoBusy || photoChecking;

  function cancelPhoto() {
    photoSelection.current++;
    setFile(undefined);
    setPreview(undefined);
    setPhotoChecking(false);
    setPhotoErrorMessage("");
  }

  return <div className="mx-auto w-full max-w-6xl space-y-6">
    <PageHeader title={t("My account")} />
    <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)]">
      <section id="profile" aria-labelledby="profile-title" className="scroll-mt-24 overflow-hidden rounded-xl border bg-card">
        <header className="flex items-center gap-3 border-b px-5 py-4 sm:px-6">
          <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-primary/10 text-primary"><UserRound className="size-5" aria-hidden="true" /></span>
          <h2 id="profile-title" className="text-base font-semibold">{t("My profile")}</h2>
        </header>
        <div className="space-y-5 p-5 sm:p-6">
          <div className="flex min-w-0 items-center gap-4 sm:gap-5">
            <div className="relative shrink-0">
              <AccountAvatar username={name} src={file ? preview : avatarSource(profile.avatar)} className="size-20 rounded-full text-2xl sm:size-24 sm:text-3xl" />
              {photoBusy && <span className="absolute inset-0 grid place-items-center rounded-full bg-background/70"><LoaderCircle className="size-6 animate-spin" aria-hidden="true" /></span>}
            </div>
            <div className="min-w-0">
              <p className="break-words text-xl font-semibold leading-snug">{name}</p>
              {secondaryName && <p className="mt-1 break-words text-sm text-muted-foreground">{secondaryName}</p>}
              <p className="mt-2 break-all text-sm text-muted-foreground">@{profile.username}</p>
            </div>
          </div>

          <div className="space-y-3">
            <div className="flex flex-wrap items-center gap-2">
              <label className="inline-flex min-h-10 cursor-pointer items-center gap-2 rounded-lg border bg-background px-3 text-sm font-medium transition-colors hover:bg-muted focus-within:ring-2 focus-within:ring-ring has-disabled:pointer-events-none has-disabled:opacity-50">
                {photoChecking ? <LoaderCircle className="size-4 animate-spin" aria-hidden="true" /> : <Camera className="size-4" aria-hidden="true" />}
                {t("Choose photo")}
                <input type="file" className="sr-only" accept={avatarTypes.join(",")} disabled={busyPhoto} onChange={event => {
                  void choosePhoto(event.target.files?.[0]);
                  event.target.value = "";
                }} />
              </label>
              {!file && profile.avatar && <Button type="button" variant="ghost" size="sm" disabled={busyPhoto} onClick={() => void savePhoto(true)} className="text-muted-foreground hover:text-destructive">
                <Trash2 aria-hidden="true" />{t("Remove photo")}
              </Button>}
            </div>
            {file && <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border bg-muted/40 p-3">
              <span className="min-w-0 flex-1 truncate text-sm">{file.name}</span>
              <div className="flex shrink-0 gap-2">
                <Button type="button" variant="outline" size="sm" disabled={photoBusy} onClick={cancelPhoto}>{t("Cancel")}</Button>
                <Button type="button" size="sm" disabled={busyPhoto} onClick={() => void savePhoto()}>{photoBusy ? <LoaderCircle className="animate-spin" /> : <Check />}{t("Save photo")}</Button>
              </div>
            </div>}
            <p className="text-xs leading-5 text-muted-foreground">{t(photoError)}</p>
            {photoErrorMessage && <Alert variant="destructive" role="alert">{t(photoErrorMessage)}</Alert>}
          </div>

          <dl className="divide-y border-t">
            <div className="flex min-w-0 items-start gap-3 py-4">
              <Mail className="mt-0.5 size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
              <div className="min-w-0">
                <dt className="text-xs font-medium text-muted-foreground">{t("Email")}</dt>
                <dd className="mt-1 break-all text-sm font-medium">{profile.email}</dd>
              </div>
            </div>
            <div className="flex min-w-0 items-start gap-3 pt-4">
              <ShieldCheck className="mt-0.5 size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
              <div className="min-w-0">
                <dt className="text-xs font-medium text-muted-foreground">{t("Role")}</dt>
                <dd className="mt-1 break-words text-sm font-medium">{role}</dd>
                {role !== profile.role && <dd className="mt-0.5 break-words text-xs text-muted-foreground">{profile.role}</dd>}
              </div>
            </div>
          </dl>
        </div>
      </section>

      <section id="password" aria-labelledby="password-title" className="scroll-mt-24 overflow-hidden rounded-xl border bg-card">
        <header className="flex items-center gap-3 border-b px-5 py-4 sm:px-6">
          <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-primary/10 text-primary"><LockKeyhole className="size-5" aria-hidden="true" /></span>
          <h2 id="password-title" className="text-base font-semibold">{t("Change password")}</h2>
        </header>
        <form className="space-y-5 p-5 sm:p-6" onSubmit={changePassword}>
          <fieldset disabled={passwordBusy} className="grid gap-4">
            {passwordFields.map(([name, label]) => {
              const visible = visiblePasswords.includes(name);
              return <div key={name} className="grid gap-1.5">
                <label htmlFor={name} className="text-sm font-medium">{t(label)}</label>
                <div className="relative">
                  <Input id={name} name={name} type={visible ? "text" : "password"}
                    autoComplete={name === "currentPassword" ? "current-password" : "new-password"} required
                    maxLength={maximumPasswordLength} minLength={name === "currentPassword" ? undefined : minimumPasswordLength}
                    aria-describedby={name === "newPassword" ? "password-hint" : undefined} className="h-11 pr-12" />
                  <Button type="button" size="icon" variant="ghost" aria-controls={name} title={t(visible ? "Hide password" : "Show password")}
                    aria-label={t(label) + " — " + t(visible ? "Hide password" : "Show password")}
                    onClick={() => setVisiblePasswords(previous => visible ? previous.filter(field => field !== name) : [...previous, name])}
                    className="absolute top-1/2 right-1 size-9 -translate-y-1/2 text-muted-foreground">
                    {visible ? <EyeOff aria-hidden="true" /> : <Eye aria-hidden="true" />}
                  </Button>
                </div>
                {name === "newPassword" && <p id="password-hint" className="text-xs leading-5 text-muted-foreground">{t("Use a password of 8 to 128 characters.")}</p>}
              </div>;
            })}
          </fieldset>
          {passwordError && <Alert variant="destructive" role="alert">{t(passwordError)}</Alert>}
          <div className="flex justify-end border-t pt-4">
            <Button disabled={passwordBusy} type="submit" className="h-10 w-full gap-2 sm:w-auto">
              {passwordBusy ? <LoaderCircle className="animate-spin" aria-hidden="true" /> : <Check aria-hidden="true" />}{t("Change password")}
            </Button>
          </div>
        </form>
      </section>
    </div>
  </div>;
}