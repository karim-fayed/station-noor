import React, { useState } from 'react';
import { useForm } from "react-hook-form";
import {
  Form,
  FormField,
  FormItem,
  FormLabel,
  FormControl,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/hooks/use-toast";
import { sendNotificationToAll } from "@/services/notificationService";

interface NotificationFormProps {
  onSuccess?: () => void;
  onSubmit?: (title: string, message: string) => void;
}

interface FormValues {
  title: string;
  message: string;
  imageUrl?: string;
  linkUrl?: string;
}

const CreateNotificationForm: React.FC<NotificationFormProps> = ({ onSubmit, onSuccess }) => {
  const [error, setError] = useState('');
  const [isSending, setIsSending] = useState(false);
  const { toast } = useToast();
  const form = useForm<FormValues>({
    defaultValues: {
      title: '',
      message: '',
      imageUrl: '',
      linkUrl: ''
    }
  });

  const handleSubmit = form.handleSubmit(async (data) => {
    if (!data.title.trim() || !data.message.trim()) {
      setError('الرجاء تعبئة جميع الحقول.');
      return;
    }

    setIsSending(true);
    setError('');

    try {
      // Send notification via service
      const result = await sendNotificationToAll({
        title: data.title.trim(),
        body: data.message.trim(),
        imageUrl: data.imageUrl?.trim() || undefined,
        linkUrl: data.linkUrl?.trim() || undefined
      });

      // Call onSubmit if provided (for backward compatibility)
      if (onSubmit) {
        onSubmit(data.title, data.message);
      }

      if (onSuccess) {
        onSuccess();
      }

      // Reset form and show success toast
      form.reset();
      toast({
        title: "تم إرسال الإشعار بنجاح",
        description: `تم إرسال الإشعار إلى ${result.totalTokens} مستخدم (${result.sentCount} نجح، ${result.failedCount} فشل)`,
        variant: "default",
      });
    } catch (error: any) {
      console.error('Error sending notification:', error);
      setError(`فشل في إرسال الإشعار: ${error.message}`);
      toast({
        variant: 'destructive',
        title: 'خطأ في إرسال الإشعار',
        description: error.message || 'حدث خطأ غير متوقع'
      });
    } finally {
      setIsSending(false);
    }
  });

  return (
    <Form {...form}>
      <form onSubmit={handleSubmit} className="space-y-4">
        <FormField
          control={form.control}
          name="title"
          render={({ field }) => (
            <FormItem>
              <FormLabel>عنوان الإشعار</FormLabel>
              <FormControl>
                <Input placeholder="أدخل عنوان الإشعار" {...field} />
              </FormControl>
            </FormItem>
          )}
        />

        <FormField
          control={form.control}
          name="message"
          render={({ field }) => (
            <FormItem>
              <FormLabel>محتوى الإشعار</FormLabel>
              <FormControl>
                <Textarea
                  placeholder="أدخل محتوى الإشعار"
                  rows={4}
                  {...field}
                />
              </FormControl>
            </FormItem>
          )}
        />

        <FormField
          control={form.control}
          name="imageUrl"
          render={({ field }) => (
            <FormItem>
              <FormLabel>رابط الصورة (اختياري)</FormLabel>
              <FormControl>
                <Input placeholder="https://example.com/image.jpg" {...field} />
              </FormControl>
            </FormItem>
          )}
        />

        <FormField
          control={form.control}
          name="linkUrl"
          render={({ field }) => (
            <FormItem>
              <FormLabel>رابط الإشعار (اختياري)</FormLabel>
              <FormControl>
                <Input placeholder="https://example.com/page" {...field} />
              </FormControl>
            </FormItem>
          )}
        />

        {error && (
          <div className="text-red-500 text-sm">{error}</div>
        )}

        <Button type="submit" className="w-full" disabled={isSending}>
          {isSending ? 'جاري الإرسال...' : 'إرسال الإشعار'}
        </Button>
      </form>
    </Form>
  );
};

export default CreateNotificationForm;
