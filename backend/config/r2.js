import { createHash, createHmac } from "node:crypto";
import { Readable } from "node:stream";

const EMPTY_SHA256 = createHash("sha256").update("").digest("hex");
const REGION = "auto";
const SERVICE = "s3";

function requiredEnv(name) {
  const value = process.env[name]?.trim();
  if (!value) {
    throw new Error(`Missing required environment variable: ${name}`);
  }
  return value;
}

function getConfig() {
  const accountId = requiredEnv("R2_ACCOUNT_ID");
  return {
    accountId,
    accessKeyId: requiredEnv("R2_ACCESS_KEY_ID"),
    secretAccessKey: requiredEnv("R2_SECRET_ACCESS_KEY"),
    bucket: requiredEnv("R2_BUCKET_NAME"),
    publicUrl: requiredEnv("R2_PUBLIC_URL").replace(/\/+$/, ""),
    endpoint: `https://${accountId}.r2.cloudflarestorage.com`,
  };
}

function sha256(value) {
  return createHash("sha256").update(value).digest("hex");
}

function hmac(key, value, encoding) {
  return createHmac("sha256", key).update(value).digest(encoding);
}

function awsEncode(value) {
  return encodeURIComponent(value).replace(/[!'()*]/g, (character) =>
    `%${character.charCodeAt(0).toString(16).toUpperCase()}`,
  );
}

function encodedKey(key) {
  return String(key)
    .split("/")
    .filter(Boolean)
    .map(awsEncode)
    .join("/");
}

function createSignedRequest(method, key, body, contentType) {
  const config = getConfig();
  const host = `${config.accountId}.r2.cloudflarestorage.com`;
  const canonicalUri = `/${awsEncode(config.bucket)}/${encodedKey(key)}`;
  const url = `${config.endpoint}${canonicalUri}`;
  const now = new Date();
  const amzDate = now.toISOString().replace(/[:-]|\.\d{3}/g, "");
  const dateStamp = amzDate.slice(0, 8);
  const payloadHash = body ? sha256(body) : EMPTY_SHA256;

  const headers = {
    host,
    "x-amz-content-sha256": payloadHash,
    "x-amz-date": amzDate,
  };

  if (contentType) {
    headers["content-type"] = contentType;
  }

  const signedHeaderNames = Object.keys(headers).sort();
  const canonicalHeaders = signedHeaderNames
    .map((name) => `${name}:${String(headers[name]).trim().replace(/\s+/g, " ")}\n`)
    .join("");
  const signedHeaders = signedHeaderNames.join(";");
  const canonicalRequest = [
    method,
    canonicalUri,
    "",
    canonicalHeaders,
    signedHeaders,
    payloadHash,
  ].join("\n");

  const credentialScope = `${dateStamp}/${REGION}/${SERVICE}/aws4_request`;
  const stringToSign = [
    "AWS4-HMAC-SHA256",
    amzDate,
    credentialScope,
    sha256(canonicalRequest),
  ].join("\n");

  const dateKey = hmac(`AWS4${config.secretAccessKey}`, dateStamp);
  const regionKey = hmac(dateKey, REGION);
  const serviceKey = hmac(regionKey, SERVICE);
  const signingKey = hmac(serviceKey, "aws4_request");
  const signature = hmac(signingKey, stringToSign, "hex");

  headers.Authorization =
    `AWS4-HMAC-SHA256 Credential=${config.accessKeyId}/${credentialScope}, ` +
    `SignedHeaders=${signedHeaders}, Signature=${signature}`;

  return { url, headers, config };
}

async function requestR2(method, key, body = null, contentType = null) {
  const { url, headers } = createSignedRequest(method, key, body, contentType);
  const response = await fetch(url, {
    method,
    headers,
    ...(body ? { body } : {}),
  });

  if (!response.ok) {
    const details = await response.text().catch(() => "");
    const error = new Error(
      `Cloudflare R2 ${method} failed (${response.status})${details ? `: ${details.slice(0, 500)}` : ""}`,
    );
    error.status = response.status;
    throw error;
  }

  return response;
}

export function createR2Key(folder, filename) {
  return `${folder}/${filename}`.replace(/^\/+/, "");
}

export function getR2PublicUrl(key) {
  const { publicUrl } = getConfig();
  return `${publicUrl}/${encodedKey(key)}`;
}

export async function putR2Object({ key, buffer, contentType }) {
  if (!Buffer.isBuffer(buffer)) {
    throw new TypeError("R2 upload expects a Buffer");
  }

  await requestR2("PUT", key, buffer, contentType || "application/octet-stream");

  return {
    key,
    url: getR2PublicUrl(key),
  };
}

export async function deleteR2Object(key) {
  if (!key) return;
  await requestR2("DELETE", key);
}

export async function getR2Object(key) {
  const response = await requestR2("GET", key);
  return {
    body: response.body ? Readable.fromWeb(response.body) : null,
    contentType: response.headers.get("content-type"),
    contentLength: response.headers.get("content-length"),
  };
}

export function getR2KeyFromPublicUrl(value) {
  if (typeof value !== "string" || !value) return null;

  try {
    const { publicUrl } = getConfig();
    const publicBase = new URL(publicUrl);
    const candidate = new URL(value);

    if (candidate.origin !== publicBase.origin) return null;

    const basePath = publicBase.pathname.replace(/\/+$/, "");
    if (basePath && !candidate.pathname.startsWith(`${basePath}/`)) {
      return null;
    }

    const encodedObjectKey = candidate.pathname.slice(basePath.length).replace(/^\/+/, "");
    return encodedObjectKey
      .split("/")
      .map((segment) => decodeURIComponent(segment))
      .join("/");
  } catch {
    return null;
  }
}
