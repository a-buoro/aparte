export type BlobCommandOptions = {
  token?: string;
  storeId?: string;
};

export function blobCommandOptions(): BlobCommandOptions | undefined {
  const token = process.env.BLOB_READ_WRITE_TOKEN?.trim();
  const storeId = process.env.BLOB_STORE_ID?.trim();

  if (!token && !storeId) {
    return undefined;
  }

  return {
    ...(token ? { token } : {}),
    ...(storeId ? { storeId } : {}),
  };
}
