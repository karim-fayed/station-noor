import React, { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import {
  Trash2,
  ChevronDown,
  ChevronUp,
  Circle,
  Lock,
  ShieldCheck,
  ClipboardCheck,
  UserCheck,
  Crown,
  Eye,
  User as UserIcon,
} from "lucide-react";
import { User } from "../types";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import ApprovalCodeDialog from "@/components/admin/ApprovalCodeDialog";
import { useLanguage } from "@/i18n/LanguageContext";

interface UserTableProps {
  users: User[];
  onEditUser: (user: User) => void;
  currentUserId?: string;
  isOwner?: boolean;
  handleDeleteUser: (userId: string, approvalCode?: string, supervisorId?: string) => Promise<boolean>;
  onUserDeleted: (userId: string) => void;
  loading?: boolean;
  onResetPassword?: (user: User, approvalCode?: string, supervisorId?: string) => Promise<void>;
  userPermissions?: string[];
}

export const UserTable: React.FC<UserTableProps> = ({
  users,
  onEditUser,
  currentUserId,
  isOwner = false,
  handleDeleteUser,
  onUserDeleted,
  loading = false,
  onResetPassword,
  userPermissions = []
}) => {
  const { t, language } = useLanguage();
  const [sortBy, setSortBy] = useState<'email' | 'role' | 'created_at' | null>(null);
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('asc');
  const [confirmDialogOpen, setConfirmDialogOpen] = useState(false);
  const [userToDelete, setUserToDelete] = useState<User | null>(null);
  const [showApprovalDialog, setShowApprovalDialog] = useState(false);

  const handleSort = (col: 'email' | 'role' | 'created_at') => {
    if (sortBy === col) {
      setSortDir(sortDir === 'asc' ? 'desc' : 'asc');
    } else {
      setSortBy(col);
      setSortDir('asc');
    }
  };

  const sortedUsers = React.useMemo(() => {
    if (!sortBy) return users;
    return [...users].sort((a, b) => {
      let aVal = a[sortBy] || '';
      let bVal = b[sortBy] || '';
      if (sortBy === 'created_at') {
        const aTime = new Date(aVal).getTime();
        const bTime = new Date(bVal).getTime();
        if (aTime < bTime) return sortDir === 'asc' ? -1 : 1;
        if (aTime > bTime) return sortDir === 'asc' ? 1 : -1;
        return 0;
      } else {
        const aStr = aVal.toString().toLowerCase();
        const bStr = bVal.toString().toLowerCase();
        if (aStr < bStr) return sortDir === 'asc' ? -1 : 1;
        if (aStr > bStr) return sortDir === 'asc' ? 1 : -1;
        return 0;
      }
    });
  }, [users, sortBy, sortDir]);

  const handleDelete = (user: User) => {
    setUserToDelete(user);
    if (isOwner) {
      setConfirmDialogOpen(true);
    } else {
      setShowApprovalDialog(true);
    }
  };

  const handleApprovalConfirm = async (approvalCode: string, supervisorId: string) => {
    if (userToDelete) {
      try {
        const success = await handleDeleteUser(userToDelete.id, approvalCode, supervisorId);
        if (success) {
          onUserDeleted(userToDelete.id);
        }
      } catch (error: any) {
        if (error.message === "APPROVAL_REQUIRED") {
          // This shouldn't happen here as we just provided one, 
          // but keeping it for consistency if the hook re-throws
        }
      }
    }
    setShowApprovalDialog(false);
    setUserToDelete(null);
  };

  const confirmDelete = async () => {
    if (userToDelete) {
      const success = await handleDeleteUser(userToDelete.id);
      if (success) {
        onUserDeleted(userToDelete.id);
      }
    }
    setConfirmDialogOpen(false);
    setUserToDelete(null);
  };

  if (loading) {
    return (
      <Card className="border-purple-100/80 shadow-xs overflow-hidden">
        <div className="p-4 space-y-3">
          <div className="h-10 bg-slate-100 rounded-lg animate-pulse" />
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="flex items-center justify-between p-3 border-b border-slate-100 gap-4">
              <div className="h-5 bg-slate-100 rounded w-1/4 animate-pulse" />
              <div className="h-6 bg-slate-100 rounded-full w-20 animate-pulse" />
              <div className="h-5 bg-slate-100 rounded w-24 animate-pulse" />
              <div className="h-6 bg-slate-100 rounded-full w-16 animate-pulse" />
              <div className="h-8 bg-slate-100 rounded-lg w-28 animate-pulse" />
            </div>
          ))}
        </div>
      </Card>
    );
  }


  const formatDateEn = (dateStr?: string | null) => {
    if (!dateStr) return "-";
    const d = new Date(dateStr);
    if (Number.isNaN(d.getTime())) return "-";
    return d.toISOString().slice(0, 10);
  };

  const formatDateTimeEn = (dateStr?: string | null) => {
    if (!dateStr) return "";
    const d = new Date(dateStr);
    if (Number.isNaN(d.getTime())) return "";
    const datePart = d.toISOString().slice(0, 10);
    const timePart = d.toLocaleTimeString("en-GB", {
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
    });
    return `${datePart} ${timePart}`;
  };

  const getInitials = (user: User) => {
    const base = (user.name || user.email || "U").trim();
    return base.slice(0, 2).toUpperCase();
  };

  return (
    <>
      <Card className="rounded-2xl border-slate-200/90 shadow-2xs overflow-hidden">
        <div className="overflow-x-auto">
          <Table className="min-w-full text-sm">
            <TableHeader className="bg-slate-50/90 border-b border-slate-200">
              <TableRow className="hover:bg-transparent">
                <TableHead
                  onClick={() => handleSort('email')}
                  className={`cursor-pointer select-none font-bold text-slate-700 py-3.5 ${language === 'ar' ? 'text-right' : 'text-left'}`}
                >
                  {language === 'ar' ? 'المستخدم' : 'User'}
                  {sortBy === 'email' && (sortDir === 'asc' ? <ChevronUp size={15} className="inline mx-1" /> : <ChevronDown size={15} className="inline mx-1" />)}
                </TableHead>
                <TableHead
                  onClick={() => handleSort('role')}
                  className={`cursor-pointer select-none font-bold text-slate-700 py-3.5 ${language === 'ar' ? 'text-right' : 'text-left'}`}
                >
                  {t('common', 'role')}
                  {sortBy === 'role' && (sortDir === 'asc' ? <ChevronUp size={15} className="inline mx-1" /> : <ChevronDown size={15} className="inline mx-1" />)}
                </TableHead>
                <TableHead
                  onClick={() => handleSort('created_at')}
                  className={`cursor-pointer select-none font-bold text-slate-700 py-3.5 whitespace-nowrap ${language === 'ar' ? 'text-right' : 'text-left'}`}
                >
                  {t('common', 'date')}
                  {sortBy === 'created_at' && (sortDir === 'asc' ? <ChevronUp size={15} className="inline mx-1" /> : <ChevronDown size={15} className="inline mx-1" />)}
                </TableHead>
                <TableHead className={`font-bold text-slate-700 py-3.5 whitespace-nowrap ${language === 'ar' ? 'text-right' : 'text-left'}`}>
                  {language === 'ar' ? 'الصلاحيات' : 'Permissions'}
                </TableHead>
                <TableHead className={`font-bold text-slate-700 py-3.5 whitespace-nowrap ${language === 'ar' ? 'text-right' : 'text-left'}`}>
                  {t('common', 'status')}
                </TableHead>
                <TableHead className={`font-bold text-slate-700 py-3.5 whitespace-nowrap ${language === 'ar' ? 'text-right' : 'text-left'}`}>
                  {t('dashboard', 'lastLoginLabel')}
                </TableHead>
                <TableHead className={`font-bold text-slate-700 py-3.5 whitespace-nowrap ${language === 'ar' ? 'text-left' : 'text-right'}`}>
                  {t('common', 'actions')}
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {sortedUsers.map((user) => {
                const status = user.status || 'inactive';
                const perms = user.permissions || [];
                const isMonitoringSupervisor =
                  user.role === 'admin' && perms.includes('approve_inspection');

                let badgeClass = 'bg-slate-100 text-slate-700 border border-slate-200';
                let roleLabel = t('userManagement', 'user');
                let roleIcon = <UserIcon className="w-3 h-3" />;

                if (user.role === 'owner') {
                  badgeClass = 'bg-gradient-to-r from-noor-purple to-noor-orange text-white shadow-2xs';
                  roleLabel = t('userManagement', 'owner');
                  roleIcon = <Crown className="w-3 h-3" />;
                } else if (user.role === 'inspector') {
                  badgeClass = 'bg-purple-100 text-noor-purple border border-purple-200';
                  roleLabel = language === 'ar' ? 'مراقب ميداني' : 'Inspector';
                  roleIcon = <ClipboardCheck className="w-3 h-3" />;
                } else if (isMonitoringSupervisor) {
                  badgeClass = 'bg-orange-100 text-orange-800 border border-orange-200';
                  roleLabel = language === 'ar' ? 'مشرف مراقبين' : 'Supervisor';
                  roleIcon = <UserCheck className="w-3 h-3" />;
                } else if (user.role === 'admin') {
                  badgeClass = 'bg-blue-100 text-blue-700 border border-blue-200';
                  roleLabel = t('userManagement', 'admin');
                  roleIcon = <ShieldCheck className="w-3 h-3" />;
                } else if (user.role === 'viewer') {
                  badgeClass = 'bg-sky-100 text-sky-800 border border-sky-200';
                  roleLabel = language === 'ar' ? 'مشاهدة فقط' : 'Viewer';
                  roleIcon = <Eye className="w-3 h-3" />;
                }

                const rowClass =
                  user.role === 'owner'
                    ? 'bg-gradient-to-r from-purple-50/70 to-orange-50/50 hover:from-purple-50 hover:to-orange-50/80'
                    : 'hover:bg-slate-50/80 transition-colors';

                return (
                  <TableRow key={user.id} className={rowClass}>
                    <TableCell className="py-3">
                      <div className="flex items-center gap-2.5 min-w-[200px]">
                        <div
                          className={`w-9 h-9 rounded-xl flex items-center justify-center text-xs font-black shrink-0 ${
                            user.role === 'owner'
                              ? 'bg-gradient-to-br from-noor-purple to-noor-orange text-white'
                              : user.role === 'inspector'
                                ? 'bg-purple-100 text-noor-purple'
                                : 'bg-slate-100 text-slate-700'
                          }`}
                        >
                          {getInitials(user)}
                        </div>
                        <div className="min-w-0">
                          {user.name && (
                            <p className="text-xs font-bold text-slate-900 truncate">
                              {user.name}
                            </p>
                          )}
                          <p className="text-xs text-slate-600 font-mono truncate max-w-[220px]" dir="ltr">
                            {user.email}
                          </p>
                        </div>
                      </div>
                    </TableCell>
                    <TableCell className="py-3 whitespace-nowrap">
                      <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold ${badgeClass}`}>
                        {roleIcon}
                        {roleLabel}
                      </span>
                    </TableCell>
                    <TableCell className="py-3 font-mono text-xs text-slate-600 whitespace-nowrap" dir="ltr">
                      {formatDateEn(user.created_at)}
                    </TableCell>
                    <TableCell className="py-3 whitespace-nowrap">
                      {user.role === 'owner' ? (
                        <Badge className="bg-purple-100 text-noor-purple border border-purple-200 font-bold text-[11px]">
                          {language === 'ar' ? 'صلاحيات كاملة' : 'Full Access'}
                        </Badge>
                      ) : user.role === 'inspector' ? (
                        <Badge variant="outline" className="bg-purple-50 text-noor-purple border-purple-200 font-bold text-[11px]">
                          {language === 'ar' ? 'رقابة ميدانية' : 'Field Monitoring'}
                        </Badge>
                      ) : user.role === 'viewer' ? (
                        <Badge variant="outline" className="bg-sky-50 text-sky-700 border-sky-200 font-bold text-[11px]">
                          <span className="font-mono mx-0.5">{perms.length}</span>
                          {language === 'ar' ? 'صفحة (مشاهدة)' : 'pages (view)'}
                        </Badge>
                      ) : user.role === 'admin' ? (
                        <div className="flex items-center gap-1.5">
                          <Badge variant="outline" className="bg-indigo-50 text-indigo-700 border-indigo-200 font-bold text-[11px]">
                            <span className="font-mono mx-0.5">{perms.length}</span>
                            {language === 'ar' ? 'صلاحية' : 'perms'}
                          </Badge>
                          {isMonitoringSupervisor && (
                            <Badge variant="outline" className="bg-orange-50 text-orange-700 border-orange-200 font-bold text-[10px]">
                              {language === 'ar' ? 'اعتماد وتوزيع' : 'Approve'}
                            </Badge>
                          )}
                        </div>
                      ) : (
                        <span className="text-xs text-slate-400">-</span>
                      )}
                    </TableCell>
                    <TableCell className="py-3 whitespace-nowrap">
                      <span className="inline-flex items-center gap-2">
                        <div className="relative">
                          <Circle
                            size={10}
                            className={
                              status === 'online' ? 'text-green-500 animate-pulse' :
                                status === 'active' ? 'text-blue-500' :
                                  status === 'inactive' ? 'text-amber-500' :
                                    'text-slate-400'
                            }
                            fill="currentColor"
                          />
                          {status === 'online' && (
                            <div className="absolute inset-0 bg-green-500 rounded-full animate-ping opacity-20"></div>
                          )}
                        </div>
                        <Badge
                          variant="secondary"
                          className={`text-[11px] font-bold ${
                            status === 'online' ? 'bg-green-50 text-green-700 border-green-200' :
                              status === 'active' ? 'bg-blue-50 text-blue-700 border-blue-200' :
                                status === 'inactive' ? 'bg-amber-50 text-amber-700 border-amber-200' :
                                  'bg-slate-50 text-slate-500 border-slate-200'
                          }`}
                        >
                          {status === 'online' ? t('dashboard', 'online') :
                            status === 'active' ? t('dashboard', 'active') :
                              status === 'inactive' ? t('dashboard', 'inactive') :
                                t('dashboard', 'neverLoggedIn')}
                        </Badge>
                      </span>
                    </TableCell>
                    <TableCell className="py-3 whitespace-nowrap">
                      <div className="flex flex-col text-xs">
                        <span className={user.last_sign_in_at ? "font-mono text-slate-700" : "text-slate-500"}>
                          {user.last_sign_in_at
                            ? formatDateTimeEn(user.last_sign_in_at)
                            : t('dashboard', 'notLoggedInYetLabel')}
                        </span>
                        {user.last_activity && status === 'online' && (
                          <span className="text-[11px] text-green-600 font-mono">
                            {t('dashboard', 'lastActivity')} {formatDateTimeEn(user.last_activity)}
                          </span>
                        )}
                        {user.last_ip && (
                          <span className="text-[11px] text-slate-400 font-mono">
                            IP: {user.last_ip}
                          </span>
                        )}
                        {!user.last_sign_in_at && (
                          <span className="text-[11px] text-slate-400 font-mono">
                            {t('dashboard', 'createdLabel')} {formatDateEn(user.created_at)}
                          </span>
                        )}
                      </div>
                    </TableCell>
                    <TableCell className="py-3 whitespace-nowrap">
                      <div className={`flex items-center gap-1.5 ${language === 'ar' ? 'justify-end' : 'justify-end'}`}>
                        {(isOwner || userPermissions.includes('edit_user')) && (
                          <Button
                            variant="outline"
                            size="sm"
                            className="flex items-center gap-1.5 h-8 px-2.5 rounded-lg text-noor-purple bg-purple-50/50 hover:bg-purple-100/70 border-purple-200 whitespace-nowrap"
                            onClick={() => onEditUser(user)}
                          >
                            <ShieldCheck className="h-3.5 w-3.5 shrink-0" />
                            <span className="text-xs font-bold">
                              {language === 'ar' ? 'تعديل والصلاحيات' : 'Edit & Perms'}
                            </span>
                          </Button>
                        )}
                        {(isOwner || userPermissions.includes('edit_user')) && (
                          <Button
                            variant="outline"
                            size="sm"
                            title={t('userManagement', 'resetPassword')}
                            className="flex items-center gap-1 h-8 px-2.5 rounded-lg text-amber-700 bg-amber-50/50 hover:bg-amber-100/70 border-amber-200 whitespace-nowrap"
                            onClick={() => onResetPassword && onResetPassword(user)}
                          >
                            <Lock className="h-3.5 w-3.5 shrink-0" />
                            <span className="text-xs font-semibold hidden xl:inline">
                              {t('userManagement', 'resetPassword')}
                            </span>
                          </Button>
                        )}
                        {(isOwner || userPermissions.includes('delete_user')) && user.id !== currentUserId && (
                          <Button
                            variant="outline"
                            size="sm"
                            title={t('common', 'delete')}
                            className="flex items-center gap-1 h-8 px-2.5 rounded-lg text-rose-600 bg-rose-50/40 hover:bg-rose-100/70 border-rose-200 whitespace-nowrap"
                            onClick={() => handleDelete(user)}
                          >
                            <Trash2 className="h-3.5 w-3.5 shrink-0" />
                          </Button>
                        )}
                      </div>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </div>
      </Card>
      <ApprovalCodeDialog
        open={showApprovalDialog}
        onClose={() => {
          setShowApprovalDialog(false);
          setUserToDelete(null);
        }}
        onApprove={handleApprovalConfirm}
        title={t('dashboard', 'confirmDeleteUser')}
        description={language === 'ar'
          ? `هذه العملية تتطلب رقم اعتماد من المشرف. سيتم حذف المستخدم: ${userToDelete?.email || ''}`
          : `This action requires a supervisor approval code. The user will be deleted: ${userToDelete?.email || ''}`}
        actionType="USER_DELETE"
        targetName={userToDelete?.email}
      />

      <Dialog open={confirmDialogOpen} onOpenChange={setConfirmDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t('dashboard', 'confirmDeleteUser')}</DialogTitle>
          </DialogHeader>
          <div className="py-4 text-center">
            {userToDelete && (
              <>
                <div className="mb-2 text-lg font-semibold text-red-600">
                  {t('dashboard', 'deleteUserQuestion')}
                </div>
                <div className="mb-1">{t('common', 'email')}: <span className="font-mono">{userToDelete.email}</span></div>
              </>
            )}
            <div className="text-sm text-gray-500 mt-2">
              {t('dashboard', 'cannotUndo')}
            </div>
          </div>
          <DialogFooter className="gap-2">
            <Button variant="outline" onClick={() => setConfirmDialogOpen(false)}>{t('common', 'cancel')}</Button>
            <Button variant="destructive" onClick={confirmDelete}>{t('common', 'confirm')}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
};
