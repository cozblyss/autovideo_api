import { S3Client } from "@aws-sdk/client-s3";
import { GetObjectCommand } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";

let _client: S3Client | null = null;

function getClient(): S3Client {
  if (_client) return _client;
  const endpoint = process.env.CLOUDFLARE_R2_ENDPOINT;
  const accessKeyId = process.env.CLOUDFLARE_R2_ACCESS_KEY;
  const secretAccessKey = process.env.CLOUDFLARE_R2_SECRET_KEY;
  if (!endpoint || !accessKeyId || !secretAccessKey) {
    throw new Error("Cloudflare R2 credentials are not configured");
  }
  _client = new S3Client({
    region: "auto",
    endpoint,
    credentials: { accessKeyId, secretAccessKey },
  });
  return _client;
}

const FORTY_EIGHT_HOURS_SECONDS = 60 * 60 * 48;

export async function createSignedDownloadUrl(
  key: string,
  expiresInSeconds = FORTY_EIGHT_HOURS_SECONDS,
): Promise<string> {
  const Bucket = process.env.CLOUDFLARE_R2_BUCKET_NAME;
  if (!Bucket) throw new Error("CLOUDFLARE_R2_BUCKET_NAME is not set");
  const command = new GetObjectCommand({ Bucket, Key: key });
  return getSignedUrl(getClient(), command, { expiresIn: expiresInSeconds });
}
