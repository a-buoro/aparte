import {
  deleteLocalRecording,
  getRecordingJob,
} from "@/lib/indexed-db/recordings";

export async function discardInterview(localId: string) {
  const job = await getRecordingJob(localId);
  let remoteCleanupFailed = false;

  if (job?.cleanupPending.transcript && job.transcriptId) {
    const response = await fetch(
      `/api/transcriptions/${encodeURIComponent(job.transcriptId)}`,
      { method: "DELETE" },
    ).catch(() => null);
    if (!response?.ok) {
      remoteCleanupFailed = true;
    }
  }

  if (job?.cleanupPending.blob && job.blobUrl) {
    const response = await fetch("/api/blobs", {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ blobUrl: job.blobUrl }),
    }).catch(() => null);
    if (!response?.ok) {
      remoteCleanupFailed = true;
    }
  }

  await deleteLocalRecording(localId);
  return { remoteCleanupFailed };
}
