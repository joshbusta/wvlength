// Keeps access key out of client bundle
import "server-only";
import { PutObjectCommand, S3Client } from "@aws-sdk/client-s3";
import { env } from "@/config/env";

// Throws before any network call if env is incomplete
function requireR2() {
    const r2 = env.r2;
    if (
        !r2.hasCredentials ||
        !r2.accountId ||
        !r2.accessKeyId ||
        !r2.secretAccessKey ||
        !r2.bucket ||
        !r2.publicBaseUrl
    ) {
        throw new Error(
            "R2 is not configured. Set R2 Environment Variables."
        );
    }
    return {
        accountId: r2.accountId,
        accessKeyId: r2.accessKeyId,
        secretAccessKey: r2.secretAccessKey,
        bucket: r2.bucket,
        publicBaseUrl: r2.publicBaseUrl,
    };
}

let client: S3Client | undefined;

function getClient() {
    const r2 = requireR2();
    client ??= new S3Client({
        region: "auto",
        endpoint: `https://${r2.accountId}.r2.cloudflarestorage.com`,
        credentials: {
            accessKeyId: r2.accessKeyId,
            secretAccessKey: r2.secretAccessKey,
        },
        requestChecksumCalculation: "WHEN_REQUIRED",
        responseChecksumValidation: "WHEN_REQUIRED",
    });
    return client;
}

export async function uploadAlbumArt(albumId: string, body: Buffer): Promise<string> {
    const r2 = requireR2();
    const key = `albums/${albumId}.jpg`;

    await getClient().send(
        new PutObjectCommand({
            Bucket: r2.bucket,
            Key: key,
            Body: body,
            ContentType: "image/jpeg",
            CacheControl: "public, max-age=86400",
        }),
    );
    return `${r2.publicBaseUrl}/${key}?v=${Date.now()}`;
}