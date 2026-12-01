import { setStyle } from "./dom";

export type PostcardShareApi = {
  canShare?: (data: { files: File[] }) => boolean;
  share?: (data: { files: File[]; title?: string; text?: string }) => Promise<void>;
};

export type PostcardDeliveryResult = "shared" | "cancelled" | "downloaded";

export type PostcardDeliveryPayload = {
  filename: string;
  caption: string;
  dataUrl: string;
};

const PNG_DATA_URL_PREFIX = "data:image/png;base64,";

/** Triggers a browser file download for a composed postcard data URL. */
export function triggerPostcardDownload(dataUrl: string, filename: string): void {
  const link = document.createElement("a");
  link.href = dataUrl;
  link.download = filename;
  setStyle(link, "display", "none");
  document.body.append(link);
  link.click();
  link.remove();
}

/** Decodes a PNG base64 data URL into a File for Web Share API delivery, or null if invalid. */
export function dataUrlToPngFile(dataUrl: string, filename: string): File | null {
  if (!dataUrl.startsWith(PNG_DATA_URL_PREFIX)) return null;
  const encoded = dataUrl.slice(PNG_DATA_URL_PREFIX.length).trim();
  if (encoded.length === 0) return null;
  let binary: string;
  try {
    binary = atob(encoded);
  } catch {
    return null;
  }
  if (binary.length === 0) return null;
  const bytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index += 1) {
    bytes[index] = binary.charCodeAt(index);
  }
  return new File([bytes], filename, { type: "image/png" });
}

function defaultShareApi(): PostcardShareApi | undefined {
  if (typeof navigator === "undefined") return undefined;
  const api: PostcardShareApi = {};
  if (typeof navigator.canShare === "function") {
    api.canShare = (data) => navigator.canShare(data);
  }
  if (typeof navigator.share === "function") {
    api.share = (data) => navigator.share(data);
  }
  return api;
}

function isAbortError(error: unknown): boolean {
  if (error instanceof Error) return error.name === "AbortError";
  return (
    typeof error === "object" &&
    error !== null &&
    "name" in error &&
    error.name === "AbortError"
  );
}

/** Delivers a postcard PNG via Web Share API on touch/iOS, falling back to browser download. */
export async function deliverPostcard(
  capture: PostcardDeliveryPayload,
  options?: {
    preferShare?: boolean;
    shareApi?: PostcardShareApi;
    downloadFallback?: (dataUrl: string, filename: string) => void;
  },
): Promise<PostcardDeliveryResult> {
  const downloadFallback = options?.downloadFallback ?? triggerPostcardDownload;
  if (options?.preferShare === true) {
    const shareApi = options.shareApi ?? defaultShareApi();
    const file = dataUrlToPngFile(capture.dataUrl, capture.filename);
    if (file !== null && typeof shareApi?.share === "function") {
      try {
        const canShare =
          shareApi.canShare === undefined || shareApi.canShare({ files: [file] });
        if (canShare) {
          await shareApi.share({
            files: [file],
            title: capture.caption,
            text: "Postcard from Wilds of Cloverhollow",
          });
          return "shared";
        }
      } catch (error: unknown) {
        if (isAbortError(error)) return "cancelled";
      }
    }
  }
  downloadFallback(capture.dataUrl, capture.filename);
  return "downloaded";
}
