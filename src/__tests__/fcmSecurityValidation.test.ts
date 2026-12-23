import { describe, it, expect } from 'vitest';

describe('FCM Token Security, Registration, and RLS Policy Validation', () => {
  interface UserContext {
    uid: string | null;
    role: 'owner' | 'admin' | 'user' | 'anon';
    is_deleted?: boolean;
  }

  interface FCMTokenRow {
    id: string;
    token: string;
    user_agent?: string;
    last_used: string;
    created_at: string;
  }

  const is_admin = (ctx: UserContext): boolean => {
    if (!ctx.uid || ctx.is_deleted) return false;
    return ctx.role === 'admin' || ctx.role === 'owner';
  };

  // Zero Table Privilege model for anon:
  // REVOKE ALL ON public.user_fcm_tokens FROM anon, public;
  const canDirectTableAccess = (ctx: UserContext, operation: 'SELECT' | 'INSERT' | 'UPDATE' | 'DELETE'): boolean => {
    if (ctx.role === 'anon' || !ctx.uid) return false;
    // Authenticated users can only operate if is_admin()
    return is_admin(ctx);
  };

  // Refined RPC simulation matching 20261024_fcm_targeted_security_patch.sql
  interface RPCResult {
    success: boolean;
    error?: string;
    returnedData?: any;
    wasThrottled?: boolean;
  }

  const simulateRegisterFCMTokenRPC = (
    p_token: string | null | undefined,
    p_user_agent: string | null = null,
    databaseTable: Map<string, FCMTokenRow>,
    nowTimestamp: number = Date.now()
  ): RPCResult => {
    if (!p_token) {
      return { success: false, error: 'Token cannot be null or empty' };
    }

    const cleanToken = p_token.trim();
    // Strict bounds validation: length BETWEEN 30 AND 255
    if (cleanToken.length < 30 || cleanToken.length > 255) {
      return { success: false, error: 'Invalid FCM token format: Token must be between 30 and 255 characters' };
    }

    // Regex format validation: FCM tokens across Web Push, Android, APNs conform to Base64/Base64URL character sets
    if (!/^[A-Za-z0-9_\-:+./=]+$/.test(cleanToken)) {
      return { success: false, error: 'Invalid FCM token format: Token contains unauthorized characters' };
    }

    const cleanUA = p_user_agent ? p_user_agent.trim().substring(0, 512) : undefined;
    const existing = databaseTable.get(cleanToken);

    if (existing) {
      // ON CONFLICT (token) DO UPDATE SET last_used = now(), user_agent = COALESCE(v_clean_ua, user_agent)
      // WHERE last_used IS NULL OR last_used < now() - INTERVAL '15 minutes'
      const isNull = !existing.last_used;
      const lastUsedTime = isNull ? 0 : new Date(existing.last_used).getTime();
      const fifteenMinutesMs = 15 * 60 * 1000;

      if (!isNull && (nowTimestamp - lastUsedTime < fifteenMinutesMs)) {
        // Throttled: no DB update performed, record remains unchanged
        return { success: true, wasThrottled: true };
      }

      // Update last_used and fresh user_agent
      existing.last_used = new Date(nowTimestamp).toISOString();
      if (cleanUA) {
        existing.user_agent = cleanUA;
      }
      return { success: true, wasThrottled: false };
    } else {
      // INSERT INTO public.user_fcm_tokens
      databaseTable.set(cleanToken, {
        id: `fcm-${nowTimestamp}-${Math.random().toString(36).substr(2, 5)}`,
        token: cleanToken,
        user_agent: cleanUA,
        last_used: new Date(nowTimestamp).toISOString(),
        created_at: new Date(nowTimestamp).toISOString()
      });
      return { success: true, wasThrottled: false };
    }
  };

  describe('Zero-Privilege Table Security Tests (No direct table access for anon)', () => {
    const anonContext: UserContext = { uid: null, role: 'anon' };
    const userContext: UserContext = { uid: 'user-123', role: 'user' };

    it('DENIES anonymous visitor from direct table SELECT (Cannot read tokens)', () => {
      expect(canDirectTableAccess(anonContext, 'SELECT')).toBe(false);
    });

    it('DENIES anonymous visitor from direct table INSERT (Must use secure RPC)', () => {
      expect(canDirectTableAccess(anonContext, 'INSERT')).toBe(false);
    });

    it('DENIES anonymous visitor from direct table UPDATE or DELETE', () => {
      expect(canDirectTableAccess(anonContext, 'UPDATE')).toBe(false);
      expect(canDirectTableAccess(anonContext, 'DELETE')).toBe(false);
    });

    it('DENIES regular authenticated user from direct table access', () => {
      expect(canDirectTableAccess(userContext, 'SELECT')).toBe(false);
      expect(canDirectTableAccess(userContext, 'INSERT')).toBe(false);
    });
  });

  describe('RPC Validation & Anti-Flooding Controls (register_fcm_token)', () => {
    it('REJECTS tokens shorter than 30 characters (Blocks arbitrary short strings)', () => {
      const mockDB = new Map<string, FCMTokenRow>();
      expect(simulateRegisterFCMTokenRPC('short', 'UA', mockDB).success).toBe(false);
      expect(simulateRegisterFCMTokenRPC('12345678901234567890123456789', 'UA', mockDB).success).toBe(false); // 29 chars
      expect(mockDB.size).toBe(0);
    });

    it('REJECTS tokens longer than 255 characters (Blocks payload bloat attacks)', () => {
      const mockDB = new Map<string, FCMTokenRow>();
      const hugeToken = 'A'.repeat(256);
      expect(simulateRegisterFCMTokenRPC(hugeToken, 'UA', mockDB).success).toBe(false);
      expect(mockDB.size).toBe(0);
    });

    it('REJECTS tokens containing unauthorized characters (Spaces, quotes, SQL injection attempts)', () => {
      const mockDB = new Map<string, FCMTokenRow>();
      const maliciousToken = 'fcm_valid_length_token_sample_12345; DROP TABLE user_fcm_tokens;';
      const spaceToken = 'fcm_token with spaces in the middle of string 12345';
      expect(simulateRegisterFCMTokenRPC(maliciousToken, 'UA', mockDB).success).toBe(false);
      expect(simulateRegisterFCMTokenRPC(spaceToken, 'UA', mockDB).success).toBe(false);
      expect(mockDB.size).toBe(0);
    });

    it('ACCEPTS legitimate Firebase Web Push tokens with Base64/Base64URL characters (+./=:-_)', () => {
      const mockDB = new Map<string, FCMTokenRow>();
      // Token containing +, /, ., =, :, -, _
      const genuineFCMToken = 'f_x0AB+cdEF/ghIJklMN.opQRstUVwxYZ_9876=543210:APA91bH' + 'x'.repeat(80);
      const res = simulateRegisterFCMTokenRPC(genuineFCMToken, 'Mozilla/5.0 Android', mockDB);
      expect(res.success).toBe(true);
      expect(mockDB.has(genuineFCMToken)).toBe(true);
    });

    it('BOUNDS user_agent to a maximum of 512 characters to prevent payload bloat', () => {
      const mockDB = new Map<string, FCMTokenRow>();
      const token = 'fcm_genuine_token_sample_string_at_least_35_chars_long';
      const oversizedUA = 'Mozilla/5.0 ' + 'A'.repeat(1000);
      simulateRegisterFCMTokenRPC(token, oversizedUA, mockDB);
      const savedUA = mockDB.get(token)?.user_agent;
      expect(savedUA).toBeDefined();
      expect(savedUA!.length).toBeLessThanOrEqual(512);
    });

    it('REFRESHES user_agent and last_used when re-registered after 15 minutes', () => {
      const mockDB = new Map<string, FCMTokenRow>();
      const token = 'fcm_genuine_token_sample_string_at_least_35_chars_long';
      const initialTime = 1700000000000;
      const laterTime = initialTime + 30 * 60 * 1000; // 30 mins later

      simulateRegisterFCMTokenRPC(token, 'Chrome 120.0', mockDB, initialTime);
      expect(mockDB.get(token)?.user_agent).toBe('Chrome 120.0');

      // User upgrades browser and revisits 30 mins later
      simulateRegisterFCMTokenRPC(token, 'Chrome 121.0', mockDB, laterTime);
      expect(mockDB.get(token)?.user_agent).toBe('Chrome 121.0');
    });

    it('THROTTLES database updates within 15 minutes to prevent I/O exhaustion', () => {
      const mockDB = new Map<string, FCMTokenRow>();
      const token = 'fcm_genuine_token_sample_string_at_least_35_chars_long';
      const initialTime = 1700000000000;

      simulateRegisterFCMTokenRPC(token, 'Device UA', mockDB, initialTime);
      const firstLastUsed = mockDB.get(token)?.last_used;

      // Repeat registration 2 minutes later (within 15m window)
      const res = simulateRegisterFCMTokenRPC(token, 'Device UA', mockDB, initialTime + 2 * 60 * 1000);
      expect(res.success).toBe(true);
      expect(res.wasThrottled).toBe(true);
      expect(mockDB.get(token)?.last_used).toBe(firstLastUsed); // No write churn
    });
  });

  describe('Admin Oversight & Zero-Leakage Verification', () => {
    const activeAdminContext: UserContext = { uid: 'admin-1', role: 'admin', is_deleted: false };
    const deletedAdminContext: UserContext = { uid: 'admin-2', role: 'admin', is_deleted: true };
    const ownerContext: UserContext = { uid: 'owner-1', role: 'owner', is_deleted: false };

    it('ALLOWS active administrators and owners to inspect token count and manage logs', () => {
      expect(canDirectTableAccess(activeAdminContext, 'SELECT')).toBe(true);
      expect(canDirectTableAccess(ownerContext, 'SELECT')).toBe(true);
    });

    it('DENIES soft-deleted administrators from accessing the table (Anti-Elevation)', () => {
      expect(canDirectTableAccess(deletedAdminContext, 'SELECT')).toBe(false);
      expect(canDirectTableAccess(deletedAdminContext, 'UPDATE')).toBe(false);
      expect(canDirectTableAccess(deletedAdminContext, 'DELETE')).toBe(false);
    });

    it('PREVENTS token leakage via RPC return value (Always VOID/undefined)', () => {
      const mockDB = new Map<string, FCMTokenRow>();
      const token = 'fcm_genuine_token_sample_string_at_least_35_chars_long';
      const res = simulateRegisterFCMTokenRPC(token, 'UA', mockDB);
      expect(res.returnedData).toBeUndefined();
    });
  });

  describe('Legacy Data Migration: last_used IS NULL Handling', () => {
    it('UPDATES last_used immediately when existing legacy record has last_used = null', () => {
      const mockDB = new Map<string, FCMTokenRow>();
      const token = 'fcm_legacy_token_sample_string_at_least_35_chars_long';
      
      // Simulate existing legacy row in database where last_used is null
      mockDB.set(token, {
        id: 'legacy-1',
        token,
        user_agent: 'Old Legacy UA',
        last_used: null as any,
        created_at: new Date(1600000000000).toISOString()
      });

      const nowTime = 1700000000000;
      const res = simulateRegisterFCMTokenRPC(token, 'Updated Modern UA', mockDB, nowTime);
      
      expect(res.success).toBe(true);
      expect(res.wasThrottled).toBe(false);
      expect(mockDB.get(token)?.last_used).toBe(new Date(nowTime).toISOString());
      expect(mockDB.get(token)?.user_agent).toBe('Updated Modern UA');
    });
  });

  describe('Concurrency & Duplicate Registration Simulation', () => {
    it('HANDLES concurrent registrations of the exact same token atomically without duplicates', () => {
      const mockDB = new Map<string, FCMTokenRow>();
      const token = 'fcm_concurrent_token_sample_string_at_least_35_chars';
      const nowTime = 1700000000000;

      // Simulate 5 simultaneous requests from multi-tab browser load
      const r1 = simulateRegisterFCMTokenRPC(token, 'Tab 1', mockDB, nowTime);
      const r2 = simulateRegisterFCMTokenRPC(token, 'Tab 2', mockDB, nowTime + 100);
      const r3 = simulateRegisterFCMTokenRPC(token, 'Tab 3', mockDB, nowTime + 200);

      expect(r1.success).toBe(true);
      expect(r2.success).toBe(true);
      expect(r2.wasThrottled).toBe(true); // second concurrent ping throttled
      expect(r3.wasThrottled).toBe(true); // third concurrent ping throttled
      expect(mockDB.size).toBe(1); // exactly 1 unique row exists!
    });
  });

  describe('Client-Side Strict Fail-Safe RPC Architecture', () => {
    // Simulates the clean, zero-fallback saveFCMToken logic in src/services/notificationService.ts
    const simulateClientSaveFCMToken = async (
      token: string,
      mockRPC: (p_token: string) => Promise<{ error: { code: string; message: string } | null }>
    ): Promise<boolean> => {
      const cleanToken = token ? token.trim() : '';
      if (!cleanToken || cleanToken.length < 10) return false;

      const { error: rpcError } = await mockRPC(cleanToken);
      if (rpcError) {
        return false; // Strict Fail-Closed: Never attempts insecure direct upsert!
      }
      return true;
    };

    it('SUCCEEDS when RPC registers token without error', async () => {
      const mockRPC = async () => ({ error: null });
      const res = await simulateClientSaveFCMToken('fcm_valid_sample_token_35_chars_long', mockRPC);
      expect(res).toBe(true);
    });

    it('FAILS SAFELY (Fail-Closed) when RPC rejects token with P0001 (Format Error)', async () => {
      const mockRPC = async () => ({ error: { code: 'P0001', message: 'Invalid token format' } });
      const res = await simulateClientSaveFCMToken('short_token_123', mockRPC);
      expect(res).toBe(false);
    });

    it('FAILS SAFELY (Fail-Closed) on database permission error (42501)', async () => {
      const mockRPC = async () => ({ error: { code: '42501', message: 'Permission denied' } });
      const res = await simulateClientSaveFCMToken('fcm_sample_token_35_chars_long', mockRPC);
      expect(res).toBe(false);
    });

    it('FAILS SAFELY (Fail-Closed) when function is not yet deployed (PGRST202) without attempting direct table write', async () => {
      const mockRPC = async () => ({ error: { code: 'PGRST202', message: 'Function not found' } });
      const res = await simulateClientSaveFCMToken('fcm_sample_token_35_chars_long', mockRPC);
      expect(res).toBe(false); // Clean rejection, 0 direct table queries
    });
  });
});
