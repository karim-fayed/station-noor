import React from "react";
import { User, Mail, Shield, Calendar, RefreshCcw } from "lucide-react";

interface ProfileInfoProps {
  user: any;
}

const ProfileInfo: React.FC<ProfileInfoProps> = ({ user }) => {
  if (!user) return null;

  const infoItems = [
    {
      icon: <Mail className="h-5 w-5 text-noor-purple" />,
      label: "البريد الإلكتروني",
      value: user.email,
    },
    {
      icon: <User className="h-5 w-5 text-noor-purple" />,
      label: "الاسم",
      value: user.profile?.name || "غير محدد",
    },
    {
      icon: <Shield className="h-5 w-5 text-noor-purple" />,
      label: "الدور",
      value: user.profile?.role === 'owner' ? 'مالك النظام' : user.profile?.role || "مستخدم",
    },
    {
      icon: <Calendar className="h-5 w-5 text-noor-purple" />,
      label: "تاريخ الإنشاء",
      value: user.profile?.created_at
        ? new Date(user.profile.created_at).toLocaleDateString("ar-SA", {
          year: 'numeric',
          month: 'long',
          day: 'numeric'
        })
        : "غير محدد",
    },
    {
      icon: <RefreshCcw className="h-5 w-5 text-noor-purple" />,
      label: "آخر تحديث",
      value: user.profile?.updated_at
        ? new Date(user.profile.updated_at).toLocaleDateString("ar-SA", {
          year: 'numeric',
          month: 'long',
          day: 'numeric'
        })
        : "غير محدد",
    },
  ];

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-6">
        {infoItems.map((item, index) => (
          <div key={index} className="flex items-start gap-4 p-4 rounded-xl bg-gray-50/50 border border-gray-100/50 hover:bg-white hover:shadow-md transition-all duration-300 group">
            <div className="mt-1 p-2 bg-white rounded-lg shadow-sm group-hover:bg-noor-purple/10 transition-colors">
              {item.icon}
            </div>
            <div className="flex flex-col">
              <span className="text-xs font-bold text-gray-400 uppercase tracking-wider mb-1">
                {item.label}
              </span>
              <span className="text-base font-semibold text-gray-900 break-all">
                {item.value}
              </span>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

export default ProfileInfo;
