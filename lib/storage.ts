import {
  GetObjectCommand,
  ListObjectsV2Command,
  PutObjectCommand,
  S3Client,
} from "@aws-sdk/client-s3";

// S3-compatible object storage (Neon Object Storage in development and
// deployment). Neon writes the standard AWS_* variables; the bucket is chosen
// here. Completion-report PDFs are archived under `reports/<internId>/` so the
// files branch alongside the Postgres rows they describe.
const REPORT_BUCKET = process.env.S3_BUCKET ?? "intern-platform";

export function storageConfigured(): boolean {
  return Boolean(
    process.env.AWS_ENDPOINT_URL_S3 &&
      process.env.AWS_ACCESS_KEY_ID &&
      process.env.AWS_SECRET_ACCESS_KEY,
  );
}

let cached: S3Client | null = null;

function client(): S3Client {
  cached ??= new S3Client({
    region: process.env.AWS_REGION ?? "us-east-2",
    endpoint: process.env.AWS_ENDPOINT_URL_S3,
    credentials: {
      accessKeyId: process.env.AWS_ACCESS_KEY_ID ?? "",
      secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY ?? "",
    },
    forcePathStyle: true,
  });
  return cached;
}

export type ArchivedReport = {
  key: string;
  internId: string;
  filename: string;
  size: number;
  archivedAt: Date;
};

/**
 * Stores a copy of a generated report. Storage is optional: a failure here must
 * never stop the PDF from reaching the person who asked for it.
 */
export async function archiveReportPdf(
  internId: string,
  filename: string,
  pdf: Uint8Array,
): Promise<string | null> {
  if (!storageConfigured()) return null;
  const key = `reports/${internId}/${filename}`;
  try {
    await client().send(
      new PutObjectCommand({
        Bucket: REPORT_BUCKET,
        Key: key,
        Body: pdf,
        ContentType: "application/pdf",
        ContentDisposition: `attachment; filename="${filename}"`,
        Metadata: { internId },
      }),
    );
    return key;
  } catch (error) {
    console.error("archiveReportPdf failed", error);
    return null;
  }
}

export async function listArchivedReports(): Promise<ArchivedReport[]> {
  if (!storageConfigured()) return [];
  try {
    const result = await client().send(
      new ListObjectsV2Command({ Bucket: REPORT_BUCKET, Prefix: "reports/" }),
    );
    return (result.Contents ?? [])
      .flatMap((object) => {
        const key = object.Key;
        if (!key || !key.endsWith(".pdf")) return [];
        const [, internId, filename] = key.split("/");
        if (!internId || !filename) return [];
        return [
          {
            key,
            internId,
            filename,
            size: object.Size ?? 0,
            archivedAt: object.LastModified ?? new Date(0),
          },
        ];
      })
      .sort((a, b) => b.archivedAt.getTime() - a.archivedAt.getTime());
  } catch (error) {
    console.error("listArchivedReports failed", error);
    return [];
  }
}

export async function readArchivedReport(
  key: string,
): Promise<{ bytes: Uint8Array; filename: string } | null> {
  if (!storageConfigured() || !key.startsWith("reports/") || !key.endsWith(".pdf")) return null;
  try {
    const result = await client().send(
      new GetObjectCommand({ Bucket: REPORT_BUCKET, Key: key }),
    );
    if (!result.Body) return null;
    const bytes = await result.Body.transformToByteArray();
    const filename = key.split("/").pop() ?? "report.pdf";
    return { bytes, filename };
  } catch (error) {
    console.error("readArchivedReport failed", error);
    return null;
  }
}
