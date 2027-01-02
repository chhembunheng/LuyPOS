export const accountRoute = "/account";
export const accountApi = "/api/auth/account";
export const avatarApi = `${accountApi}/avatar`;
export const minimumPasswordLength = 8;
export const maximumPasswordLength = 128;
export const passwordApi = `${accountApi}/password`;
export const maxAvatarBytes = 2 * 1024 * 1024;
export const avatarTypes = ["image/jpeg", "image/png", "image/webp"];

export function avatarSource(version: string | null | undefined) {
  return version ? `${avatarApi}?v=${encodeURIComponent(version)}` : undefined;
}

export type AccountProfile = { username: string; email: string; role: string; avatar: string | null; displayName?: string | null; displayNameEn?: string | null; roleKh?: string | null };
