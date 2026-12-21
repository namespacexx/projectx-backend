import { BadRequestException, Injectable, Logger } from '@nestjs/common';
import * as fs from 'node:fs';
import * as path from 'node:path';
import { v4 as uuidv4 } from 'uuid';

export interface UploadedImageInput {
  originalname?: string;
  mimetype?: string;
  buffer: Buffer;
}

const ALLOWED_EXTENSIONS = new Set(['png', 'jpg', 'jpeg', 'webp']);
const MAX_IMAGE_BYTES = 5 * 1024 * 1024;

@Injectable()
export class UploadsService {
  private readonly logger = new Logger(UploadsService.name);

  private resolveExtension(fileName?: string, mimeType?: string): string {
    if (fileName) {
      const ext = path.extname(fileName).replace('.', '').toLowerCase();
      if (ALLOWED_EXTENSIONS.has(ext)) {
        return ext;
      }
    }
    if (mimeType) {
      const sub = mimeType.split('/').pop()?.toLowerCase() ?? '';
      if (sub === 'jpeg') return 'jpg';
      if (ALLOWED_EXTENSIONS.has(sub)) return sub;
    }
    throw new BadRequestException('Only PNG, JPG, JPEG, and WEBP images are supported');
  }

  private sanitizeFolder(folder?: string): string {
    const clean = (folder || 'general').toLowerCase().replace(/[^a-z0-9_-]/g, '');
    return clean || 'general';
  }

  async uploadImage(input: UploadedImageInput, folder?: string) {
    if (!input.buffer || input.buffer.length === 0) {
      throw new BadRequestException('Image file is empty');
    }
    if (input.buffer.length > MAX_IMAGE_BYTES) {
      throw new BadRequestException('Image exceeds 5 MB size limit');
    }

    const ext = this.resolveExtension(input.originalname, input.mimetype);
    const safeFolder = this.sanitizeFolder(folder);
    const objectName = `${safeFolder}/${uuidv4()}.${ext}`;
    const contentType = input.mimetype || `image/${ext === 'jpg' ? 'jpeg' : ext}`;

    const supabaseUrl = process.env.SUPABASE_URL?.trim().replace(/\/$/, '');
    const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
    const bucket = process.env.SUPABASE_STORAGE_BUCKET?.trim() || 'projectx-media';

    if (supabaseUrl && serviceKey && process.env.NODE_ENV !== 'test') {
      const res = await fetch(`${supabaseUrl}/storage/v1/object/${bucket}/${objectName}`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${serviceKey}`,
          apikey: serviceKey,
          'Content-Type': contentType,
          'x-upsert': 'true',
        },
        body: new Uint8Array(input.buffer),
      });

      if (res.ok) {
        const publicUrl = `${supabaseUrl}/storage/v1/object/public/${bucket}/${objectName}`;
        return { url: publicUrl, storage: 'supabase' };
      }
      this.logger.warn(`Supabase Storage upload failed (${res.status}); falling back to local storage`);
    }

    const localRoot = path.resolve(process.cwd(), 'uploads', safeFolder);
    fs.mkdirSync(localRoot, { recursive: true });
    const fileName = path.basename(objectName);
    fs.writeFileSync(path.join(localRoot, fileName), input.buffer);

    return {
      url: `/uploads/${safeFolder}/${fileName}`,
      storage: 'local',
    };
  }
}
