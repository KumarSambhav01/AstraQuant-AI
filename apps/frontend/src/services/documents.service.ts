import { apiClient, unwrap } from "@/lib/api";
import type { ApiResponse } from "@/types/api";
import type { UserDocument } from "@/types/documents";

/** 10 MB on a slow connection takes longer than the default 10 s timeout. */
const UPLOAD_TIMEOUT_MS = 120_000;

const path = (id: string) => `/documents/${encodeURIComponent(id)}`;

export const documentsService = {
  list: (): Promise<UserDocument[]> =>
    unwrap(apiClient.get<ApiResponse<UserDocument[]>>("/documents")),

  get: (id: string): Promise<UserDocument> =>
    unwrap(apiClient.get<ApiResponse<UserDocument>>(path(id))),

  /** Returns at once with status "processing"; indexing continues on the server. */
  upload: (file: File, onProgress?: (percent: number) => void): Promise<UserDocument> => {
    const body = new FormData();

    body.append("file", file);

    return unwrap(
      apiClient.post<ApiResponse<UserDocument>>("/documents", body, {
        // Lets the browser set the multipart boundary.
        headers: { "Content-Type": "multipart/form-data" },
        timeout: UPLOAD_TIMEOUT_MS,
        onUploadProgress: (event) => {
          if (onProgress && event.total) {
            onProgress(Math.round((event.loaded / event.total) * 100));
          }
        },
      }),
    );
  },

  remove: async (id: string): Promise<void> => {
    await apiClient.delete(path(id));
  },
};
