import React, { useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { AlertCircle, CheckCircle, Loader2 } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';

interface PasswordTesterProps {
  email: string;
  onPasswordFound: (password: string) => void;
}

const PasswordTester: React.FC<PasswordTesterProps> = ({ email, onPasswordFound }) => {
  const [isLoading, setIsLoading] = useState(false);
  const [results, setResults] = useState<Array<{password: string, success: boolean, error?: string}>>([]);
  const { toast } = useToast();

  // كلمات مرور شائعة للاختبار
  const commonPasswords = [
    '123456',
    'password',
    'admin123',
    'admin',
    '12345678',
    'qwerty',
    'abc123',
    'Password123',
    'admin@123',
    'test123',
    'user123',
    '1234567890',
    'password123',
    'admin1234',
    'test'
  ];

  const testPassword = async (password: string) => {
    try {
      // مسح الجلسة أولاً
      await supabase.auth.signOut();
      
      const { data, error } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password: password
      });

      if (error) {
        return { password, success: false, error: error.message };
      }

      if (data.user) {
        // تسجيل خروج فوري بعد النجاح
        await supabase.auth.signOut();
        return { password, success: true };
      }

      return { password, success: false, error: 'No user returned' };
    } catch (error) {
      return { 
        password, 
        success: false, 
        error: error instanceof Error ? error.message : 'Unknown error' 
      };
    }
  };

  const testAllPasswords = async () => {
    setIsLoading(true);
    setResults([]);
    
    for (const password of commonPasswords) {
      const result = await testPassword(password);
      setResults(prev => [...prev, result]);
      
      if (result.success) {
        toast({
          title: "✅ تم العثور على كلمة المرور!",
          description: `كلمة المرور الصحيحة هي: ${password}`,
          duration: 5000,
        });
        onPasswordFound(password);
        break;
      }
      
      // انتظار قصير بين المحاولات
      await new Promise(resolve => setTimeout(resolve, 500));
    }
    
    setIsLoading(false);
  };

  return (
    <Card className="border-yellow-200 bg-yellow-50/50 mt-4">
      <CardHeader className="pb-3">
        <CardTitle className="flex items-center gap-2 text-yellow-700 text-sm">
          <AlertCircle size={16} />
          اختبار كلمات المرور الشائعة
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        <div className="text-xs text-yellow-600 mb-3">
          سيتم اختبار كلمات المرور الشائعة للحساب: <strong>{email}</strong>
        </div>

        <Button
          onClick={testAllPasswords}
          disabled={isLoading}
          className="w-full bg-yellow-600 hover:bg-yellow-700"
          size="sm"
        >
          {isLoading ? (
            <>
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              جاري الاختبار...
            </>
          ) : (
            "اختبار كلمات المرور"
          )}
        </Button>

        {results.length > 0 && (
          <div className="space-y-1 max-h-40 overflow-y-auto">
            <div className="text-xs text-gray-600 mb-2">النتائج:</div>
            {results.map((result, index) => (
              <div
                key={index}
                className={`flex items-center justify-between p-2 rounded text-xs ${
                  result.success
                    ? 'bg-green-100 text-green-700 border border-green-200'
                    : 'bg-red-100 text-red-700 border border-red-200'
                }`}
              >
                <span className="font-mono">{result.password}</span>
                {result.success ? (
                  <CheckCircle size={14} className="text-green-600" />
                ) : (
                  <AlertCircle size={14} className="text-red-600" />
                )}
              </div>
            ))}
          </div>
        )}

        <div className="text-xs text-gray-500 mt-2 text-center">
          ⚠️ هذه أداة للاختبار فقط - لا تستخدمها على حسابات حقيقية
        </div>
      </CardContent>
    </Card>
  );
};

export default PasswordTester;
