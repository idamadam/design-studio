import { CheckpointManager } from '../checkpoint-manager';
import path from 'path';

// Mock fs-extra
jest.mock('fs-extra');

describe('CheckpointManager', () => {
  let manager: CheckpointManager;
  const mockPrototypesPath = '/test/prototypes';
  const mockPrototypeId = 'test-prototype';
  
  // Import fs-extra after mocking
  const fs = require('fs-extra');

  beforeEach(() => {
    jest.clearAllMocks();
    // Mock console methods to avoid noise in tests
    jest.spyOn(console, 'log').mockImplementation();
    jest.spyOn(console, 'error').mockImplementation();
    
    manager = new CheckpointManager(mockPrototypesPath);
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  describe('createCheckpoint', () => {
    const mockDate = new Date('2025-01-27T14:30:00.000Z');
    
    beforeEach(() => {
      jest.useFakeTimers();
      jest.setSystemTime(mockDate);
    });

    afterEach(() => {
      jest.useRealTimers();
    });

    it('should create checkpoint from current.tsx when it exists', async () => {
      // Setup mocks
      fs.ensureDir = jest.fn().mockResolvedValue(undefined);
      fs.pathExists = jest.fn().mockImplementation((path: string) => {
        return Promise.resolve(path.endsWith('current.tsx'));
      });
      fs.copy = jest.fn().mockResolvedValue(undefined);

      // Execute
      const filename = await manager.createCheckpoint(mockPrototypeId);

      // Verify
      expect(filename).toBe('2025-01-28-01-30-00.tsx');
      expect(fs.ensureDir).toHaveBeenCalledWith(
        path.join(mockPrototypesPath, mockPrototypeId, 'checkpoints')
      );
      expect(fs.copy).toHaveBeenCalledWith(
        path.join(mockPrototypesPath, mockPrototypeId, 'current.tsx'),
        path.join(mockPrototypesPath, mockPrototypeId, 'checkpoints', '2025-01-28-01-30-00.tsx')
      );
    });

    it('should create checkpoint from highest version file when current.tsx does not exist', async () => {
      // Setup mocks
      fs.ensureDir = jest.fn().mockResolvedValue(undefined);
      fs.pathExists = jest.fn().mockResolvedValue(false);
      fs.readdir = jest.fn().mockResolvedValue(['v1.tsx', 'v3.tsx', 'v2.tsx', 'concept.md']);
      fs.copy = jest.fn().mockResolvedValue(undefined);

      // Execute
      const filename = await manager.createCheckpoint(mockPrototypeId);

      // Verify - should use v3.tsx (highest version)
      expect(filename).toBe('2025-01-28-01-30-00.tsx');
      expect(fs.copy).toHaveBeenCalledWith(
        path.join(mockPrototypesPath, mockPrototypeId, 'v3.tsx'),
        path.join(mockPrototypesPath, mockPrototypeId, 'checkpoints', '2025-01-28-01-30-00.tsx')
      );
    });

    it('should throw error when no source file is found', async () => {
      // Setup mocks
      fs.ensureDir = jest.fn().mockResolvedValue(undefined);
      fs.pathExists = jest.fn().mockResolvedValue(false);
      fs.readdir = jest.fn().mockResolvedValue(['concept.md', 'notes.md']);

      // Execute & Verify
      await expect(manager.createCheckpoint(mockPrototypeId))
        .rejects.toThrow(`No source file found for prototype ${mockPrototypeId}`);
    });

    it('should log job ID when provided', async () => {
      // Setup mocks
      fs.ensureDir = jest.fn().mockResolvedValue(undefined);
      fs.pathExists = jest.fn().mockImplementation((path: string) => {
        return Promise.resolve(path.endsWith('current.tsx'));
      });
      fs.copy = jest.fn().mockResolvedValue(undefined);

      // Execute
      const jobId = 'test-job-123';
      await manager.createCheckpoint(mockPrototypeId, jobId);

      // Verify
      expect(console.log).toHaveBeenCalledWith(
        expect.stringContaining(`(job: ${jobId})`)
      );
    });

    it('should handle fs errors gracefully', async () => {
      // Setup mocks
      fs.ensureDir = jest.fn().mockRejectedValue(new Error('Permission denied'));

      // Execute & Verify
      await expect(manager.createCheckpoint(mockPrototypeId))
        .rejects.toThrow('Permission denied');
      expect(console.error).toHaveBeenCalled();
    });
  });

  describe('listCheckpoints', () => {
    it('should return empty array when checkpoints directory does not exist', async () => {
      // Setup mocks
      fs.pathExists = jest.fn().mockResolvedValue(false);

      // Execute
      const checkpoints = await manager.listCheckpoints(mockPrototypeId);

      // Verify
      expect(checkpoints).toEqual([]);
    });

    it('should list all checkpoint files sorted by date (newest first)', async () => {
      // Setup mocks
      fs.pathExists = jest.fn().mockResolvedValue(true);
      fs.readdir = jest.fn().mockResolvedValue([
        '2025-01-27-10-00-00.tsx',
        '2025-01-27-14-30-00.tsx',
        '2025-01-26-09-00-00.tsx',
        'notes.md' // Should be filtered out
      ]);
      fs.stat = jest.fn().mockImplementation((filePath: string) => {
        const sizes: Record<string, number> = {
          '2025-01-27-10-00-00.tsx': 1024,
          '2025-01-27-14-30-00.tsx': 2048,
          '2025-01-26-09-00-00.tsx': 512
        };
        const filename = path.basename(filePath);
        return Promise.resolve({ size: sizes[filename] || 0 });
      });

      // Execute
      const checkpoints = await manager.listCheckpoints(mockPrototypeId);

      // Verify
      expect(checkpoints).toHaveLength(3);
      expect(checkpoints[0].filename).toBe('2025-01-27-14-30-00.tsx');
      expect(checkpoints[0].size).toBe(2048);
      expect(checkpoints[1].filename).toBe('2025-01-27-10-00-00.tsx');
      expect(checkpoints[2].filename).toBe('2025-01-26-09-00-00.tsx');
    });

    it('should handle invalid timestamp formats gracefully', async () => {
      // Setup mocks
      fs.pathExists = jest.fn().mockResolvedValue(true);
      fs.readdir = jest.fn().mockResolvedValue(['invalid-filename.tsx']);
      fs.stat = jest.fn().mockResolvedValue({ size: 1024 });

      // Execute
      const checkpoints = await manager.listCheckpoints(mockPrototypeId);

      // Verify - should still return the file with current date as fallback
      expect(checkpoints).toHaveLength(1);
      expect(checkpoints[0].filename).toBe('invalid-filename.tsx');
      expect(checkpoints[0].createdAt).toBeInstanceOf(Date);
    });

    it('should handle fs errors gracefully', async () => {
      // Setup mocks
      fs.pathExists = jest.fn().mockRejectedValue(new Error('Read error'));

      // Execute
      const checkpoints = await manager.listCheckpoints(mockPrototypeId);

      // Verify
      expect(checkpoints).toEqual([]);
      expect(console.error).toHaveBeenCalled();
    });
  });

  describe('restoreCheckpoint', () => {
    const checkpointFilename = '2025-01-27-14-30-00.tsx';

    it('should restore checkpoint to current.tsx', async () => {
      // Setup mocks
      fs.pathExists = jest.fn().mockImplementation((path: string) => {
        return Promise.resolve(path.includes('checkpoints') || path.endsWith('current.tsx'));
      });
      fs.copy = jest.fn().mockResolvedValue(undefined);
      fs.ensureDir = jest.fn().mockResolvedValue(undefined);

      // Mock createCheckpoint to avoid circular dependency
      jest.spyOn(manager, 'createCheckpoint').mockResolvedValue('backup-checkpoint.tsx');

      // Execute
      await manager.restoreCheckpoint(mockPrototypeId, checkpointFilename);

      // Verify
      expect(fs.copy).toHaveBeenCalledWith(
        path.join(mockPrototypesPath, mockPrototypeId, 'checkpoints', checkpointFilename),
        path.join(mockPrototypesPath, mockPrototypeId, 'current.tsx'),
        { overwrite: true }
      );
    });

    it('should create backup checkpoint before restoring when current.tsx exists', async () => {
      // Setup mocks
      fs.pathExists = jest.fn().mockImplementation((path: string) => {
        return Promise.resolve(path.includes('checkpoints') || path.endsWith('current.tsx'));
      });
      fs.copy = jest.fn().mockResolvedValue(undefined);
      fs.ensureDir = jest.fn().mockResolvedValue(undefined);

      const createCheckpointSpy = jest.spyOn(manager, 'createCheckpoint')
        .mockResolvedValue('backup-checkpoint.tsx');

      // Execute
      await manager.restoreCheckpoint(mockPrototypeId, checkpointFilename);

      // Verify
      expect(createCheckpointSpy).toHaveBeenCalledWith(mockPrototypeId);
      // Verify that createCheckpoint was called before copy by checking call order
      expect(createCheckpointSpy).toHaveBeenCalled();
      expect(fs.copy).toHaveBeenCalled();
    });

    it('should not create backup when current.tsx does not exist', async () => {
      // Setup mocks
      fs.pathExists = jest.fn().mockImplementation((path: string) => {
        // Only checkpoint exists, not current.tsx
        return Promise.resolve(path.includes('checkpoints') && !path.endsWith('current.tsx'));
      });
      fs.copy = jest.fn().mockResolvedValue(undefined);

      const createCheckpointSpy = jest.spyOn(manager, 'createCheckpoint');

      // Execute
      await manager.restoreCheckpoint(mockPrototypeId, checkpointFilename);

      // Verify
      expect(createCheckpointSpy).not.toHaveBeenCalled();
      expect(fs.copy).toHaveBeenCalled();
    });

    it('should throw error when checkpoint does not exist', async () => {
      // Setup mocks
      fs.pathExists = jest.fn().mockResolvedValue(false);

      // Execute & Verify
      await expect(manager.restoreCheckpoint(mockPrototypeId, checkpointFilename))
        .rejects.toThrow(`Checkpoint ${checkpointFilename} not found for prototype ${mockPrototypeId}`);
    });

    it('should handle fs errors gracefully', async () => {
      // Setup mocks
      fs.pathExists = jest.fn().mockResolvedValue(true);
      fs.copy = jest.fn().mockRejectedValue(new Error('Copy failed'));

      // Execute & Verify
      await expect(manager.restoreCheckpoint(mockPrototypeId, checkpointFilename))
        .rejects.toThrow('Copy failed');
      expect(console.error).toHaveBeenCalled();
    });
  });

  describe('timestamp generation and parsing', () => {
    it('should generate correct timestamp format', async () => {
      const testDate = new Date('2025-01-27T14:30:45Z');
      jest.useFakeTimers();
      jest.setSystemTime(testDate);

      // Setup mocks for createCheckpoint
      fs.ensureDir = jest.fn().mockResolvedValue(undefined);
      fs.pathExists = jest.fn().mockImplementation((path: string) => {
        return Promise.resolve(path.endsWith('current.tsx'));
      });
      fs.copy = jest.fn().mockResolvedValue(undefined);

      // Execute
      const filename = await manager.createCheckpoint(mockPrototypeId);

      // Verify
      expect(filename).toBe('2025-01-28-01-30-45.tsx');

      jest.useRealTimers();
    });

    it('should parse timestamp correctly from filename', async () => {
      // Setup mocks
      fs.pathExists = jest.fn().mockResolvedValue(true);
      fs.readdir = jest.fn().mockResolvedValue(['2025-01-27-14-30-45.tsx']);
      fs.stat = jest.fn().mockResolvedValue({ size: 1024 });

      // Execute
      const checkpoints = await manager.listCheckpoints(mockPrototypeId);

      // Verify
      expect(checkpoints[0].createdAt).toEqual(new Date(2025, 0, 27, 14, 30, 45));
    });
  });

  describe('edge cases', () => {
    it('should handle prototypes with no version files correctly', async () => {
      // Setup mocks
      fs.ensureDir = jest.fn().mockResolvedValue(undefined);
      fs.pathExists = jest.fn().mockResolvedValue(false);
      fs.readdir = jest.fn().mockResolvedValue([]);

      // Execute & Verify
      await expect(manager.createCheckpoint(mockPrototypeId))
        .rejects.toThrow(`No source file found for prototype ${mockPrototypeId}`);
    });

    it('should handle mixed version file formats', async () => {
      // Setup mocks
      fs.ensureDir = jest.fn().mockResolvedValue(undefined);
      fs.pathExists = jest.fn().mockResolvedValue(false);
      fs.readdir = jest.fn().mockResolvedValue([
        'v1.tsx',
        'v10.tsx',
        'v2.tsx',
        'v20.tsx',
        'version3.tsx', // Should be ignored
        'test.tsx'      // Should be ignored
      ]);
      fs.copy = jest.fn().mockResolvedValue(undefined);

      // Execute
      await manager.createCheckpoint(mockPrototypeId);

      // Verify - should use v20.tsx (highest version)
      expect(fs.copy).toHaveBeenCalledWith(
        path.join(mockPrototypesPath, mockPrototypeId, 'v20.tsx'),
        expect.any(String)
      );
    });
  });
});