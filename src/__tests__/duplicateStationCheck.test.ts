import { checkDuplicateStation } from '../services/stationService';
import { supabase } from '../integrations/supabase/client';
import { describe, test, expect, beforeEach, vi } from 'vitest';
import { GasStation } from '../types/station';

// Mock supabase client
vi.mock('../integrations/supabase/client', () => ({
  supabase: {
    from: vi.fn(),
  }
}));

describe('checkDuplicateStation', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  test('should return isDuplicate false when no duplicate found', async () => {
    // 1st query: exact name match -> returns null
    // 2nd query: nearby stations list -> returns empty array
    (supabase.from as any).mockImplementation((table: string) => {
      return {
        select: vi.fn().mockReturnValue({
          eq: vi.fn().mockReturnValue({
            neq: vi.fn().mockReturnValue({
              maybeSingle: vi.fn().mockResolvedValue({ data: null, error: null })
            })
          }),
          neq: vi.fn().mockResolvedValue({ data: [], error: null })
        })
      };
    });

    const result = await checkDuplicateStation('New Unique Station', 24.774265, 46.738586);
    expect(result.isDuplicate).toBe(false);
  });

  test('should return isDuplicate true when exact name duplicate found', async () => {
    const mockStation = {
      id: '123',
      name: 'Existing Station',
      latitude: 24.774265,
      longitude: 46.738586,
      heading: 0,
      status: 'active'
    };

    (supabase.from as any).mockImplementation((table: string) => {
      return {
        select: vi.fn().mockReturnValue({
          eq: vi.fn().mockReturnValue({
            neq: vi.fn().mockReturnValue({
              maybeSingle: vi.fn().mockResolvedValue({ data: mockStation, error: null })
            })
          })
        })
      };
    });

    const result = await checkDuplicateStation('Existing Station', 24.774265, 46.738586);
    expect(result.isDuplicate).toBe(true);
    expect(result.duplicateType).toBe('name');
    expect(result.duplicateStation?.name).toBe('Existing Station');
  });

  test('should return isDuplicate true when nearby station found within 100 meters', async () => {
    // Nearby coordinates: difference is ~11 meters
    const nearbyStation = {
      id: '456',
      name: 'Nearby Station',
      latitude: 24.774265,
      longitude: 46.738686,
      heading: 0,
      status: 'active'
    };

    (supabase.from as any).mockImplementation((table: string) => {
      return {
        select: vi.fn().mockReturnValue({
          eq: vi.fn().mockReturnValue({
            neq: vi.fn().mockReturnValue({
              maybeSingle: vi.fn().mockResolvedValue({ data: null, error: null })
            })
          }),
          neq: vi.fn().mockResolvedValue({ data: [nearbyStation], error: null })
        })
      };
    });

    const result = await checkDuplicateStation('Different Name Station', 24.774265, 46.738686, 0);
    expect(result.isDuplicate).toBe(true);
    expect(result.duplicateType).toBe('location');
    expect(result.duplicateStation?.id).toBe('456');
  });
});
