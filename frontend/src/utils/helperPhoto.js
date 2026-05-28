const API_BASE = import.meta.env.VITE_API_BASE_URL ?? "http://localhost:8000";

function toAbsoluteUrl(url) {
  if (!url) return null;
  if (url.startsWith("http://") || url.startsWith("https://")) return url;
  return `${API_BASE}${url}`;
}

export function getPersonPhotoUrl(person) {
  const photos = person?.photos ?? [];
  const mainPhoto = photos.find((p) => p.is_main) ?? photos[0] ?? null;
  return toAbsoluteUrl(mainPhoto?.url) || "/images/user_default.png";
}

export function getLogoPhotoUrl() {
  return "/images/logo.png";
}
