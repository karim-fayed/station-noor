import { describe, it, expect } from 'vitest';
import { sanitizeFileName, isValidFileSize, isValidFileExtension } from '../utils/secureFiles';

describe('File and Input Sanitization', () => {
  it('should remove path traversal and forbidden characters from filenames', () => {
    const maliciousName = '../../etc/passwd<script>.png';
    const sanitized = sanitizeFileName(maliciousName);
    
    expect(sanitized).not.toContain('..');
    expect(sanitized).not.toContain('<');
    expect(sanitized).not.toContain('>');
    expect(sanitized).not.toContain('/');
    expect(sanitized).toBe('____etc_passwd_script_.png');
  });

  it('should validate allowed file extensions correctly', () => {
    const allowed = ['.xlsx', '.xls', '.csv'];
    expect(isValidFileExtension('stations.xlsx', allowed)).toBe(true);
    expect(isValidFileExtension('stations.XLS', allowed)).toBe(true);
    expect(isValidFileExtension('malware.exe', allowed)).toBe(false);
    expect(isValidFileExtension('script.js', allowed)).toBe(false);
  });

  it('should validate max file sizes correctly', () => {
    const maxSize = 5 * 1024 * 1024; // 5 MB
    const fakeSmallFile = { size: 1024 * 1024 } as File;
    const fakeLargeFile = { size: 10 * 1024 * 1024 } as File;

    expect(isValidFileSize(fakeSmallFile, maxSize)).toBe(true);
    expect(isValidFileSize(fakeLargeFile, maxSize)).toBe(false);
  });
});

describe('Coordinate and Location Validation for Saudi Arabia', () => {
  // Saudi Arabia latitude: ~16 to 32.5, longitude: ~34.5 to 55.7
  const isValidSaudiCoordinates = (lat: number, lng: number): boolean => {
    if (typeof lat !== 'number' || typeof lng !== 'number') return false;
    if (isNaN(lat) || isNaN(lng)) return false;
    return lat >= 15.0 && lat <= 33.0 && lng >= 34.0 && lng <= 56.0;
  };

  it('should validate valid coordinates in Riyadh and Jeddah', () => {
    // Riyadh: 24.7136, 46.6753
    expect(isValidSaudiCoordinates(24.7136, 46.6753)).toBe(true);
    // Jeddah: 21.4858, 39.1925
    expect(isValidSaudiCoordinates(21.4858, 39.1925)).toBe(true);
    // Dammam: 26.4207, 50.0888
    expect(isValidSaudiCoordinates(26.4207, 50.0888)).toBe(true);
  });

  it('should reject invalid coordinates outside Saudi Arabia or out of world bounds', () => {
    // London: 51.5074, -0.1278
    expect(isValidSaudiCoordinates(51.5074, -0.1278)).toBe(false);
    // Extreme coordinates
    expect(isValidSaudiCoordinates(95.0, 200.0)).toBe(false);
    expect(isValidSaudiCoordinates(NaN, 45.0)).toBe(false);
  });
});
