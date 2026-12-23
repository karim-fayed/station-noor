import React, { useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Eye, EyeOff, Copy, Info, ExternalLink } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { motion } from 'framer-motion';

interface DemoCredentialsProps {
  onFillCredentials: (email: string, password: string) => void;
}

const DemoCredentials: React.FC<DemoCredentialsProps> = ({ onFillCredentials }) => {
  const [showPassword, setShowPassword] = useState(false);
  const { toast } = useToast();

  // البيانات الحقيقية من قاعدة البيانات
  const realAccounts = [
    { email: "karim-h@outlook.sa", role: "owner", label: "المالك الرئيسي" },
    { email: "admin@test-station.com", role: "admin", label: "مدير الاختبار" },
    { email: "admin@example.com", role: "user", label: "مدير عام" }
  ];

  const [selectedAccount, setSelectedAccount] = useState(0);
  const currentAccount = realAccounts[selectedAccount];

  const demoEmail = currentAccount.email;
  const demoPassword = "123456"; // كلمة مرور افتراضية شائعة

  const copyToClipboard = (text: string, type: string) => {
    navigator.clipboard.writeText(text).then(() => {
      toast({
        title: "تم النسخ",
        description: `تم نسخ ${type} إلى الحافظة`,
        duration: 2000,
      });
    });
  };

  const fillCredentials = () => {
    onFillCredentials(demoEmail, demoPassword);
    toast({
      title: "تم ملء البيانات",
      description: "تم ملء بيانات الدخول التجريبية",
      duration: 2000,
    });
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3 }}
      className="mt-6"
    >
      <Card className="border-blue-200 bg-blue-50/50">
        <CardHeader className="pb-3">
          <CardTitle className="flex items-center gap-2 text-blue-700 text-sm">
            <Info size={16} />
            بيانات دخول حقيقية
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="text-xs text-blue-600 mb-3">
            اختر حساب من الحسابات الموجودة في قاعدة البيانات:
          </div>

          {/* اختيار الحساب */}
          <div className="space-y-2">
            <div className="text-xs text-gray-600">اختر الحساب:</div>
            <div className="grid grid-cols-1 gap-2">
              {realAccounts.map((account, index) => (
                <button
                  key={index}
                  onClick={() => setSelectedAccount(index)}
                  className={`p-2 rounded border text-xs text-right transition-colors ${
                    selectedAccount === index
                      ? 'bg-blue-100 border-blue-300 text-blue-700'
                      : 'bg-gray-50 border-gray-200 text-gray-600 hover:bg-gray-100'
                  }`}
                >
                  <div className="font-medium">{account.label}</div>
                  <div className="text-xs opacity-75">{account.email}</div>
                  <div className="text-xs opacity-60">الدور: {account.role}</div>
                </button>
              ))}
            </div>
          </div>
          
          {/* Email */}
          <div className="flex items-center gap-2">
            <div className="flex-1">
              <div className="text-xs text-gray-600 mb-1">البريد الإلكتروني:</div>
              <div className="bg-white p-2 rounded border text-sm font-mono">
                {demoEmail}
              </div>
            </div>
            <Button
              variant="outline"
              size="sm"
              onClick={() => copyToClipboard(demoEmail, "البريد الإلكتروني")}
              className="h-8 w-8 p-0"
            >
              <Copy size={12} />
            </Button>
          </div>

          {/* Password */}
          <div className="flex items-center gap-2">
            <div className="flex-1">
              <div className="text-xs text-gray-600 mb-1">كلمة المرور:</div>
              <div className="bg-white p-2 rounded border text-sm font-mono flex items-center justify-between">
                <span>{showPassword ? demoPassword : '••••••••••••••••'}</span>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setShowPassword(!showPassword)}
                  className="h-6 w-6 p-0"
                >
                  {showPassword ? <EyeOff size={12} /> : <Eye size={12} />}
                </Button>
              </div>
            </div>
            <Button
              variant="outline"
              size="sm"
              onClick={() => copyToClipboard(demoPassword, "كلمة المرور")}
              className="h-8 w-8 p-0"
            >
              <Copy size={12} />
            </Button>
          </div>

          {/* Fill Button */}
          <Button
            onClick={fillCredentials}
            className="w-full mt-4 bg-blue-600 hover:bg-blue-700"
            size="sm"
          >
            ملء البيانات تلقائياً
          </Button>

          <div className="text-xs text-gray-500 mt-2 text-center">
            ✅ هذه بيانات حقيقية من قاعدة البيانات<br/>
            💡 جرب كلمات مرور مختلفة إذا لم تعمل
          </div>

          <div className="text-xs text-orange-600 mt-2 p-2 bg-orange-50 rounded border">
            <strong>تنبيه:</strong> إذا لم تعمل كلمة المرور الافتراضية، جرب: admin123, password, 123456, أو اتصل بالمطور.
          </div>

          {/* رابط أداة إنشاء الحساب */}
          <Button
            variant="outline"
            size="sm"
            onClick={() => window.open('/create-admin-account.html', '_blank')}
            className="w-full mt-2 text-xs border-green-200 text-green-700 hover:bg-green-50"
          >
            <ExternalLink size={12} className="mr-1" />
            فتح أداة إنشاء حساب المدير
          </Button>
        </CardContent>
      </Card>
    </motion.div>
  );
};

export default DemoCredentials;
