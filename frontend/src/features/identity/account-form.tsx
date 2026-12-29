"use client";

import axios from "axios";
import { Eye, EyeOff, LockKeyhole, Upload, UserRound } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import { toast } from "sonner";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useMessages } from "@/features/preferences/provider";
import { getApiErrorMessage } from "@/lib/api-error";
import { AccountAvatar } from "./account-avatar";
import { avatarApi, avatarSource, avatarTypes, maxAvatarBytes, passwordApi, type AccountProfile } from "./account-routes";

const photoError = "Choose a JPG, PNG or WebP image up to 2 MB.";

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
  const [showPasswords, setShowPasswords] = useState(false);

  useEffect(() => () => { if (preview) URL.revokeObjectURL(preview); }, [preview]);

  async function choosePhoto(selected?: File) {
    setPhotoErrorMessage("");
    if (!selected) return;
    if (!avatarTypes.includes(selected.type) || !selected.size || selected.size > maxAvatarBytes) {
      setPhotoErrorMessage(photoError);
      return;
    }
    try {
      const bitmap = await createImageBitmap(selected);
      bitmap.close();
      setFile(selected);
      setPreview(URL.createObjectURL(selected));
    } catch {
      setPhotoErrorMessage(photoError);
    }
  }

  async function savePhoto(remove = false) {
    if (!remove && !file) return;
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
      setShowPasswords(false);
      toast.success(t("Password changed. Other sessions have been signed out."));
    } catch (error) {
      setPasswordError(getApiErrorMessage(error, "Unable to change password."));
    } finally { setPasswordBusy(false); }
  }

  return <div className="mx-auto grid max-w-4xl gap-6">
    <h1 className="text-2xl font-semibold tracking-tight">{t("My account")}</h1>
    <section id="profile" className="grid gap-5 rounded-lg border bg-card p-5 sm:p-6">
      <h2 className="flex items-center gap-2 text-lg font-semibold"><UserRound className="size-5" />{t("My profile")}</h2>
      <div className="flex flex-wrap items-center gap-5">
        <AccountAvatar username={profile.username} src={file ? preview : avatarSource(profile.avatar)} className="size-24 rounded-full text-3xl" />
        <div className="grid gap-2">
          <p className="text-sm text-muted-foreground">{t(photoError)}</p>
          <div className="flex flex-wrap gap-2">
            <label className="inline-flex h-9 cursor-pointer items-center gap-2 rounded-md border px-3 text-sm font-medium focus-within:ring-2 focus-within:ring-ring">
              <Upload className="size-4" />{t("Choose photo")}
              <input type="file" className="sr-only" accept={avatarTypes.join(",")} disabled={photoBusy} onChange={event => { void choosePhoto(event.target.files?.[0]); event.target.value = ""; }} />
            </label>
            {file && <><Button disabled={photoBusy} onClick={() => void savePhoto()}>{t("Save")}</Button><Button variant="outline" disabled={photoBusy} onClick={() => { setFile(undefined); setPreview(undefined); }}>{t("Cancel")}</Button></>}
            {!file && profile.avatar && <Button variant="outline" disabled={photoBusy} onClick={() => void savePhoto(true)}>{t("Remove")}</Button>}
          </div>
        </div>
      </div>
      {photoErrorMessage && <Alert variant="destructive">{t(photoErrorMessage)}</Alert>}
      <dl className="grid gap-4 border-t pt-5 sm:grid-cols-3">
        {[["Username", profile.username], ["Email", profile.email], ["Role", profile.role]].map(([label, value]) => <div key={label} className="min-w-0"><dt className="text-sm text-muted-foreground">{t(label)}</dt><dd className="break-all font-medium">{value}</dd></div>)}
      </dl>
    </section>
    <section id="password" className="scroll-mt-24 rounded-lg border bg-card p-5 sm:p-6">
      <h2 className="mb-5 flex items-center gap-2 text-lg font-semibold"><LockKeyhole className="size-5" />{t("Change password")}</h2>
      <form className="grid max-w-md gap-4" onSubmit={changePassword}>
        {[["currentPassword", "Current password"], ["newPassword", "New password"], ["confirmPassword", "Confirm password"]].map(([name, label]) => <label key={name} className="grid gap-1.5 text-sm font-medium">{t(label)}<Input name={name} type={showPasswords ? "text" : "password"} autoComplete={name === "currentPassword" ? "current-password" : "new-password"} required maxLength={128} minLength={name === "currentPassword" ? undefined : 12} disabled={passwordBusy} /></label>)}
        <p className="text-sm text-muted-foreground">{t("Use a password of 12 to 128 characters.")}</p>
        <Button type="button" variant="ghost" className="justify-self-start" onClick={() => setShowPasswords(value => !value)}>{showPasswords ? <EyeOff /> : <Eye />}{t(showPasswords ? "Hide password" : "Show password")}</Button>
        {passwordError && <Alert variant="destructive">{t(passwordError)}</Alert>}
        <Button disabled={passwordBusy} type="submit" className="justify-self-start">{t("Change password")}</Button>
      </form>
    </section>
  </div>;
}
