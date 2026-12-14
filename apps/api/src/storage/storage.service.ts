import { mkdir, readFile, rm, stat, writeFile } from "node:fs/promises";
import { dirname, join, resolve } from "node:path";
import { DeleteObjectCommand, GetObjectCommand, HeadObjectCommand, PutObjectCommand, S3Client } from "@aws-sdk/client-s3";
import { Injectable, Logger } from "@nestjs/common";

export interface StoredObject {
  body: Buffer;
  contentType: string;
}

/**
 * Where uploaded files live. Two drivers, picked by `STORAGE_DRIVER`:
 * - `s3` — any S3-compatible store (Garage in dev/prod, see docker/garage):
 *   S3_ENDPOINT, S3_BUCKET, S3_ACCESS_KEY, S3_SECRET_KEY, S3_REGION;
 * - `local` (default) — a directory on disk (STORAGE_LOCAL_DIR, default
 *   `<repo>/.data/uploads`), for development without Garage.
 * Keys are "public/…" (served by `GET /media/public/*`) or "private/…"
 * (only read by code that checked who's asking, e.g. the Kbis for admins).
 */
@Injectable()
export class StorageService {
  private readonly logger = new Logger(StorageService.name);
  private readonly driver = process.env.STORAGE_DRIVER === "s3" ? "s3" : "local";
  private readonly localDir = resolve(process.env.STORAGE_LOCAL_DIR ?? new URL("../../../../.data/uploads", import.meta.url).pathname);
  private readonly bucket = process.env.S3_BUCKET ?? "42markets-dev";
  private s3?: S3Client;

  constructor() {
    this.logger.log(this.driver === "s3" ? `Storage: S3 bucket "${this.bucket}" at ${process.env.S3_ENDPOINT}` : `Storage: local directory ${this.localDir}`);
  }

  private client(): S3Client {
    this.s3 ??= new S3Client({
      endpoint: process.env.S3_ENDPOINT,
      region: process.env.S3_REGION ?? "garage",
      forcePathStyle: true,
      credentials: { accessKeyId: process.env.S3_ACCESS_KEY ?? "", secretAccessKey: process.env.S3_SECRET_KEY ?? "" },
    });
    return this.s3;
  }

  /** Keys are generated server-side; this only guards against a path escaping the storage root. */
  private localPath(key: string): string {
    const path = resolve(join(this.localDir, key));
    if (!path.startsWith(this.localDir + "/")) throw new Error(`Invalid storage key: ${key}`);
    return path;
  }

  async put(key: string, body: Buffer, contentType: string): Promise<void> {
    if (this.driver === "s3") {
      await this.client().send(new PutObjectCommand({ Bucket: this.bucket, Key: key, Body: body, ContentType: contentType }));
      return;
    }
    const path = this.localPath(key);
    await mkdir(dirname(path), { recursive: true });
    await writeFile(path, body);
    await writeFile(`${path}.type`, contentType);
  }

  /** Null when the object doesn't exist. */
  async get(key: string): Promise<StoredObject | null> {
    try {
      if (this.driver === "s3") {
        const object = await this.client().send(new GetObjectCommand({ Bucket: this.bucket, Key: key }));
        if (!object.Body) return null;
        return { body: Buffer.from(await object.Body.transformToByteArray()), contentType: object.ContentType ?? "application/octet-stream" };
      }
      const path = this.localPath(key);
      const [body, contentType] = await Promise.all([readFile(path), readFile(`${path}.type`, "utf8").catch(() => "application/octet-stream")]);
      return { body, contentType };
    } catch (error) {
      if (isNotFound(error)) return null;
      throw error;
    }
  }

  /** Removes an object; a missing object is not an error. */
  async delete(key: string): Promise<void> {
    if (this.driver === "s3") {
      await this.client().send(new DeleteObjectCommand({ Bucket: this.bucket, Key: key }));
      return;
    }
    const path = this.localPath(key);
    await Promise.all([rm(path, { force: true }), rm(`${path}.type`, { force: true })]);
  }

  async exists(key: string): Promise<boolean> {
    try {
      if (this.driver === "s3") {
        await this.client().send(new HeadObjectCommand({ Bucket: this.bucket, Key: key }));
      } else {
        await stat(this.localPath(key));
      }
      return true;
    } catch (error) {
      if (isNotFound(error)) return false;
      throw error;
    }
  }
}

function isNotFound(error: unknown): boolean {
  const candidate = error as { code?: string; name?: string; $metadata?: { httpStatusCode?: number } };
  return candidate.code === "ENOENT" || candidate.name === "NoSuchKey" || candidate.name === "NotFound" || candidate.$metadata?.httpStatusCode === 404;
}
