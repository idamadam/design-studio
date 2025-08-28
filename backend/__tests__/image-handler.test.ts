import { ImageHandler } from '../services/image-handler';
import { SimpleDatabase } from '../simple-database';
import * as fs from 'fs/promises';
import * as path from 'path';

describe('ImageHandler', () => {
  let imageHandler: ImageHandler;
  let database: SimpleDatabase;
  let testUploadDir: string;

  beforeAll(async () => {
    imageHandler = new ImageHandler();
    database = new SimpleDatabase(':memory:');
    testUploadDir = path.join(__dirname, 'tmp-uploads');
    
    // Ensure test upload directory exists
    await fs.mkdir(testUploadDir, { recursive: true });
  });

  afterAll(async () => {
    database.close();
    // Clean up test directory
    try {
      await fs.rm(testUploadDir, { recursive: true, force: true });
    } catch (_error) {
      // Ignore cleanup errors
    }
  });

  describe('Image Validation', () => {
    it('should reject invalid base64 data', async () => {
      await expect(imageHandler.processImage(
        'invalid-base64-data',
        'test.jpg',
        'proto-1',
        'version-1'
      )).rejects.toThrow();
    });

    it('should reject non-image data', async () => {
      // PDF header base64 encoded
      const pdfBase64 = Buffer.from('%PDF-1.4').toString('base64');
      
      await expect(imageHandler.processImage(
        pdfBase64,
        'test.pdf',
        'proto-1',
        'version-1'  
      )).rejects.toThrow('Invalid image file - cannot be processed');
    });

    it('should accept valid image base64 data', async () => {
      // Create a simple 1x1 PNG image in base64
      const pngBase64 = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8/5+hHgAHggJ/PchI7wAAAABJRU5ErkJggg==';
      
      const result = await imageHandler.processImage(
        pngBase64,
        'test.png',
        'proto-1',
        'version-1'
      );
      
      expect(result.id).toBeDefined();
      expect(result.filename).toBe('test.png');
      expect(result.mime_type).toBe('image/jpeg'); // Sharp converts to JPEG
      expect(result.size).toBeGreaterThan(0);
    });
  });

  describe('Database Integration', () => {
    it('should save and retrieve image references', async () => {
      const pngBase64 = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8/5+hHgAHggJ/PchI7wAAAABJRU5ErkJggg==';
      
      // First create the prototype and version that the image will reference
      const prototypeId = 'proto-db';
      const versionId = await database.savePrototype(prototypeId, 'Test Prototype', 'console.log("test")', 'Test description');
      
      const imageRef = await imageHandler.processImage(
        pngBase64,
        'test-db.png',
        prototypeId,
        versionId
      );
      
      // Save to database
      await database.saveImageReference(imageRef);
      
      // Retrieve from database
      const retrieved = await database.getImageReference(imageRef.id);
      expect(retrieved).toEqual(expect.objectContaining({
        id: imageRef.id,
        prototype_id: imageRef.prototype_id,
        version_id: imageRef.version_id,
        filename: imageRef.filename,
        mime_type: imageRef.mime_type
      }));
      
      // Get by version
      const versionImages = await database.getImagesByVersion(versionId);
      expect(versionImages).toHaveLength(1);
      expect(versionImages[0].id).toBe(imageRef.id);
    });
  });

  describe('File Operations', () => {
    it('should check if image files exist', async () => {
      const pngBase64 = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8/5+hHgAHggJ/PchI7wAAAABJRU5ErkJggg==';
      
      const imageRef = await imageHandler.processImage(
        pngBase64,
        'test-exists.png',
        'proto-exists',
        'version-exists'
      );
      
      // File should exist
      const exists = await imageHandler.exists(imageRef.path);
      expect(exists).toBe(true);
      
      // Non-existent file should not exist
      const notExists = await imageHandler.exists('non/existent/path.jpg');
      expect(notExists).toBe(false);
    });
  });
});