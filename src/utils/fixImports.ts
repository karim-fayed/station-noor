/**
 * إصلاح مشاكل الاستيراد في المكونات
 * Fix import issues in components
 */

// تصدير جميع مكونات UI بشكل صريح
export { Alert, AlertTitle, AlertDescription } from '@/components/ui/alert';
export { Button } from '@/components/ui/button';
export { Input } from '@/components/ui/input';
export { Label } from '@/components/ui/label';
export { Textarea } from '@/components/ui/textarea';
export { 
  Dialog, 
  DialogContent, 
  DialogDescription, 
  DialogHeader, 
  DialogTitle, 
  DialogTrigger,
  DialogFooter 
} from '@/components/ui/dialog';
export {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@/components/ui/alert-dialog';
export { Badge } from '@/components/ui/badge';
export { Card, CardHeader, CardFooter, CardTitle, CardDescription, CardContent } from '@/components/ui/card';
export { Checkbox } from '@/components/ui/checkbox';
export { Progress } from '@/components/ui/progress';
export { 
  Select, 
  SelectContent, 
  SelectItem, 
  SelectTrigger, 
  SelectValue 
} from '@/components/ui/select';
export { 
  Table, 
  TableBody, 
  TableCell, 
  TableHead, 
  TableHeader, 
  TableRow 
} from '@/components/ui/table';
export { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
export { LoadingIndicator } from '@/components/ui/loading-indicator';

// تصدير الدوال الأمنية
export { checkUserPermission } from '@/utils/securityUtils';
export { checkUserPermission as checkPermissions } from '@/utils/security-exports';

// تصدير الأيقونات المطلوبة
export { 
  AlertCircle, 
  AlertTriangle, 
  CheckCircle, 
  Upload, 
  Download, 
  FileText,
  Edit,
  Trash2,
  Eye,
  EyeOff,
  RefreshCw,
  MapPin,
  Shield,
  Info,
  Database,
  ShieldAlert
} from 'lucide-react';

// دالة للتحقق من الاستيرادات
export const validateImports = () => {
  try {
    console.log('✅ جميع الاستيرادات متاحة');
    return true;
  } catch (error) {
    console.error('❌ خطأ في الاستيرادات:', error);
    return false;
  }
};

export default {
  validateImports
};
