import "server-only";
import { randomUUID } from "node:crypto";
import { service } from "./access";
import type { Receipt } from "./model";

const bucket = () => service().storage.from("receipts");
const types = {
  "image/jpeg": { extension: "jpg", match: (bytes: Buffer) => bytes.subarray(0, 3).equals(Buffer.from([255, 216, 255])) },
  "image/png": { extension: "png", match: (bytes: Buffer) => bytes.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])) },
  "image/webp": { extension: "webp", match: (bytes: Buffer) => bytes.toString("ascii", 0, 4) === "RIFF" && bytes.toString("ascii", 8, 12) === "WEBP" },
  "application/pdf": { extension: "pdf", match: (bytes: Buffer) => bytes.toString("ascii", 0, 5) === "%PDF-" },
};

export async function readReceipt(file: File) {
  if (!Object.hasOwn(types, file.type) || file.size < 8 || file.size > 4_000_000) return null;
  const format = types[file.type as keyof typeof types];
  const contents = Buffer.from(await file.arrayBuffer());
  return format.match(contents) ? { contents, extension: format.extension } : null;
}
export async function uploadReceipt(owner: string, expense: string, file: File, verified: NonNullable<Awaited<ReturnType<typeof readReceipt>>>) {
  const object_path = [owner, expense, randomUUID() + "." + verified.extension].join("/");
  const { error } = await bucket().upload(object_path, verified.contents, { contentType: file.type, cacheControl: "0", upsert: false });
  if (error) return null;
  const filename = file.name.replace(/[\u0000-\u001f\u007f/\\]/g, "_").trim().slice(0, 180) || "Receipt." + verified.extension;
  return { owner_id: owner, expense_id: expense, object_path, filename, mime_type: file.type } satisfies Receipt;
}
export async function removeObject(path: string) {
  const { error } = await bucket().remove([path]);
  return !error;
}
export async function signedReceipt(path: string) {
  const { data, error } = await bucket().createSignedUrl(path, 60);
  return error ? null : data?.signedUrl ?? null;
}
