// Turns whatever the student gave us (an uploaded PDF, or a pasted link)
// into a URL that can actually be embedded in an <iframe> for in-platform
// reading. An uploaded file is already a direct PDF URL. A pasted link is
// usually a Google Drive share link (the common case for students without
// their own hosting) — Drive only allows embedding via its dedicated
// .../preview path, not the regular .../view share URL. Anything else
// (Dropbox folders, Notion pages, arbitrary sites) can't be reliably
// embedded, so those fall back to "open in a new tab" instead of a broken
// iframe.
export function getThesisPreviewUrl(thesisUrl?: string | null, thesisFileUrl?: string | null): string | null {
  if (thesisFileUrl) return thesisFileUrl;
  if (!thesisUrl) return null;

  const driveFileMatch = thesisUrl.match(/drive\.google\.com\/file\/d\/([^/?]+)/);
  if (driveFileMatch) return `https://drive.google.com/file/d/${driveFileMatch[1]}/preview`;

  const driveOpenMatch = thesisUrl.match(/drive\.google\.com\/open\?id=([^&]+)/);
  if (driveOpenMatch) return `https://drive.google.com/file/d/${driveOpenMatch[1]}/preview`;

  if (/\.pdf($|\?)/i.test(thesisUrl)) return thesisUrl;

  return null;
}
