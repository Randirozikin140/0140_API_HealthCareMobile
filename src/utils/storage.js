import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';

const SUPABASE_URL = process.env.SUPABASE_URL?.replace(/\/+$/, '');
const SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;
const SUPABASE_BUCKET = process.env.SUPABASE_STORAGE_BUCKET || 'medical-records';

export const isSupabaseStorageEnabled = () =>
  Boolean(SUPABASE_URL && SUPABASE_SERVICE_ROLE_KEY);

const localDir = process.env.VERCEL
  ? path.join('/tmp', 'medical-records')
  : path.resolve('storage/medical-records');

export async function saveUploadedFile({ originalName, buffer, mimeType, idRecord }) {
  const safeExt = path.extname(originalName || '').toLowerCase().replace(/[^a-z0-9.]/g, '');
  const objectName = `record-${idRecord}/${Date.now()}-${crypto.randomUUID()}${safeExt}`;

  if (isSupabaseStorageEnabled()) {
    const uploadUrl = `${SUPABASE_URL}/storage/v1/object/${encodeURIComponent(SUPABASE_BUCKET)}/${objectName}`;
    const resp = await fetch(uploadUrl, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${SUPABASE_SERVICE_ROLE_KEY}`,
        apikey: SUPABASE_SERVICE_ROLE_KEY,
        'Content-Type': mimeType || 'application/octet-stream',
        'x-upsert': 'false',
      },
      body: buffer,
    });
    if (!resp.ok) {
      const detail = await resp.text().catch(() => '');
      throw new Error(`Gagal mengunggah ke Supabase Storage (${resp.status}): ${detail}`);
    }
    return {
      storagePath: objectName,
      storageProvider: 'supabase',
    };
  }

  await fs.mkdir(localDir, { recursive: true });
  const fileName = `${Date.now()}-${crypto.randomUUID()}${safeExt}`;
  const fullPath = path.join(localDir, fileName);
  await fs.writeFile(fullPath, buffer);
  return {
    storagePath: fullPath,
    storageProvider: 'local',
  };
}

export async function readStoredFile(fileRecord) {
  if (fileRecord.storage_provider === 'supabase' && isSupabaseStorageEnabled()) {
    const downloadUrl = `${SUPABASE_URL}/storage/v1/object/${encodeURIComponent(SUPABASE_BUCKET)}/${fileRecord.storage_path}`;
    const resp = await fetch(downloadUrl, {
      headers: {
        Authorization: `Bearer ${SUPABASE_SERVICE_ROLE_KEY}`,
        apikey: SUPABASE_SERVICE_ROLE_KEY,
      },
    });
    if (!resp.ok) {
      const err = new Error('Berkas tidak ditemukan di Supabase Storage.');
      err.statusCode = 404;
      throw err;
    }
    const arrayBuffer = await resp.arrayBuffer();
    return Buffer.from(arrayBuffer);
  }

  return fs.readFile(fileRecord.storage_path);
}

export async function deleteStoredFile(fileRecord) {
  if (fileRecord.storage_provider === 'supabase' && isSupabaseStorageEnabled()) {
    const deleteUrl = `${SUPABASE_URL}/storage/v1/object/${encodeURIComponent(SUPABASE_BUCKET)}/${fileRecord.storage_path}`;
    await fetch(deleteUrl, {
      method: 'DELETE',
      headers: {
        Authorization: `Bearer ${SUPABASE_SERVICE_ROLE_KEY}`,
        apikey: SUPABASE_SERVICE_ROLE_KEY,
      },
    }).catch(() => {});
    return;
  }
  await fs.unlink(fileRecord.storage_path).catch(() => {});
}
