export const INTERVIEW_BLOB_PREFIX = "interviews/";
export const ORPHAN_BLOB_MAX_AGE_MS = 24 * 60 * 60 * 1000;

export type ListedBlob = {
  url: string;
  pathname: string;
  uploadedAt: Date;
};

export function selectOrphanBlobUrls(
  blobs: ListedBlob[],
  now: number,
  maxAgeMs = ORPHAN_BLOB_MAX_AGE_MS,
) {
  const orphans: string[] = [];
  let kept = 0;

  for (const blob of blobs) {
    const uploadedAt = blob.uploadedAt.getTime();
    const isInterview = blob.pathname.startsWith(INTERVIEW_BLOB_PREFIX);
    const isOlderThanLimit =
      Number.isFinite(uploadedAt) && now - uploadedAt > maxAgeMs;

    if (isInterview && isOlderThanLimit) {
      orphans.push(blob.url);
    } else {
      kept += 1;
    }
  }

  return { orphans, kept };
}
