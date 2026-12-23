import React, { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Edit2, Trash2, ChevronDown, ChevronUp, Circle, Lock, ShieldCheck } from "lucide-react";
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


  return (
    <>
      <Card>
        <Table className="min-w-full text-sm md:text-base overflow-x-auto">
          <TableHeader>
            <TableRow>
              <TableHead onClick={() => handleSort('email')} className={`cursor-pointer select-none ${language === 'ar' ? 'text-right' : 'text-left'}`}>
                {t('common', 'email')}
                {sortBy === 'email' && (sortDir === 'asc' ? <ChevronUp size={16} className="inline ml-1" /> : <ChevronDown size={16} className="inline ml-1" />)}
              </TableHead>
              <TableHead onClick={() => handleSort('role')} className={`cursor-pointer select-none ${language === 'ar' ? 'text-right' : 'text-left'}`}>
                {t('common', 'role')}
                {sortBy === 'role' && (sortDir === 'asc' ? <ChevronUp size={16} className="inline ml-1" /> : <ChevronDown size={16} className="inline ml-1" />)}
              </TableHead>
              <TableHead onClick={() => handleSort('created_at')} className={`cursor-pointer select-none ${language === 'ar' ? 'text-right' : 'text-left'}`}>
                {t('common', 'date')}
                {sortBy === 'created_at' && (sortDir === 'asc' ? <ChevronUp size={16} className="inline ml-1" /> : <ChevronDown size={16} className="inline ml-1" />)}
              </TableHead>
              <TableHead className={language === 'ar' ? 'text-right' : 'text-left'}>
                {language === 'ar' ? 'الصلاحيات' : 'Permissions'}
              </TableHead>
              <TableHead className={language === 'ar' ? 'text-right' : 'text-left'}>{t('common', 'status')}</TableHead>
              <TableHead className={language === 'ar' ? 'text-right' : 'text-left'}>{t('dashboard', 'lastLoginLabel')}</TableHead>
              <TableHead className={language === 'ar' ? 'text-right' : 'text-left'}>{t('common', 'actions')}</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {sortedUsers.map((user) => {
              // يتم جلب الحالة مباشرة من قاعدة البيانات عبر user_status_view
              const status = user.status || 'inactive';
              let badgeClass = '';
              if (user.role === 'owner') badgeClass = 'bg-gradient-to-r from-purple-600 to-orange-400 text-white';
              else if (user.role === 'admin') badgeClass = 'bg-blue-100 text-blue-700';
              else if (user.role === 'viewer') badgeClass = 'bg-sky-100 text-sky-800 border border-sky-200';
              else badgeClass = 'bg-gray-100 text-gray-700';
              const rowClass = user.role === 'owner' ? 'bg-gradient-to-r from-purple-50 to-orange-50 border-l-4 border-noor-purple shadow-sm' : '';
              return (
                <TableRow key={user.id} className={rowClass}>
                  <TableCell className="break-all max-w-xs">{user.email}</TableCell>
                  <TableCell>
                    <span className={`inline-block px-3 py-1 rounded-full text-xs font-bold ${badgeClass}`}>
                      {user.role === 'owner'
                        ? t('userManagement', 'owner')
                        : user.role === 'admin'
                          ? t('userManagement', 'admin')
                          : user.role === 'viewer'
                            ? (language === 'ar' ? 'مشاهدة فقط' : 'Viewer')
                            : t('userManagement', 'user')}
                    </span>
                  </TableCell>
                  <TableCell>{new Date(user.created_at).toLocaleDateString(language === 'ar' ? 'ar-SA' : 'en-US')}</TableCell>
                  <TableCell>
                    {user.role === 'owner' ? (
                      <Badge className="bg-purple-100 text-noor-purple border border-purple-200 font-bold text-[11px]">
                        {language === 'ar' ? 'صلاحيات كاملة' : 'Full Access'}
                      </Badge>
                    ) : user.role === 'viewer' ? (
                      <Badge variant="outline" className="bg-sky-50 text-sky-700 border-sky-200 font-bold text-[11px]">
                        {(user.permissions?.length || 0)} {language === 'ar' ? 'صفحة (مشاهدة)' : 'pages (view)'}
                      </Badge>
                    ) : user.role === 'admin' ? (
                      <Badge variant="outline" className="bg-indigo-50 text-indigo-700 border-indigo-200 font-bold text-[11px]">
                        {(user.permissions?.length || 0)} {language === 'ar' ? 'صلاحية' : 'perms'}
                      </Badge>
                    ) : (
                      <span className="text-xs text-slate-400">-</span>
                    )}
                  </TableCell>
                  <TableCell>
                    <span className="flex items-center gap-2">
                      <div className="relative">
                        <Circle
                          size={12}
                          className={
                            status === 'online' ? 'text-green-500 animate-pulse' :
                              status === 'active' ? 'text-blue-500' :
                                status === 'inactive' ? 'text-yellow-500' :
                                  'text-gray-400'
                          }
                          fill="currentColor"
                        />
                        {status === 'online' && (
                          <div className="absolute inset-0 bg-green-500 rounded-full animate-ping opacity-20"></div>
                        )}
                      </div>
                      <Badge
                        variant="secondary"
                        className={
                          status === 'online' ? 'bg-green-50 text-green-700 border-green-200' :
                            status === 'active' ? 'bg-blue-50 text-blue-700 border-blue-200' :
                              status === 'inactive' ? 'bg-yellow-50 text-yellow-700 border-yellow-200' :
                                'bg-gray-50 text-gray-500 border-gray-200'
                        }
                      >
                        {status === 'online' ? t('dashboard', 'online') :
                          status === 'active' ? t('dashboard', 'active') :
                            status === 'inactive' ? t('dashboard', 'inactive') :
                              t('dashboard', 'neverLoggedIn')}
                      </Badge>
                    </span>
                  </TableCell>
                  <TableCell>
                    <div className="flex flex-col">
                      <span>
                        {user.last_sign_in_at
                          ? new Date(user.last_sign_in_at).toLocaleDateString(language === 'ar' ? 'ar-SA' : 'en-US', {
                            year: 'numeric',
                            month: 'short',
                            day: 'numeric',
                            hour: '2-digit',
                            minute: '2-digit'
                          })
                          : t('dashboard', 'notLoggedInYetLabel')}
                      </span>
                      {user.last_activity && status === 'online' && (
                        <span className="text-xs text-green-600">
                          {t('dashboard', 'lastActivity')} {new Date(user.last_activity).toLocaleTimeString(language === 'ar' ? 'ar-SA' : 'en-US', {
                            hour: '2-digit',
                            minute: '2-digit'
                          })}
                        </span>
                      )}
                      {user.last_ip && (
                        <span className="text-xs text-gray-500">
                          IP: {user.last_ip}
                        </span>
                      )}
                      {!user.last_sign_in_at && (
                        <span className="text-xs text-gray-500">
                          {t('dashboard', 'createdLabel')} {new Date(user.created_at).toLocaleDateString(language === 'ar' ? 'ar-SA' : 'en-US')}
                        </span>
                      )}
                    </div>
                  </TableCell>
                  <TableCell>
                    <div className="flex flex-wrap gap-2">
                      {(isOwner || userPermissions.includes('edit_user')) && (
                        <Button
                          variant="outline"
                          size="sm"
                          className="flex items-center gap-1.5 h-8 px-2.5 text-noor-purple hover:bg-purple-50 border-purple-200"
                          onClick={() => onEditUser(user)}
                        >
                          <ShieldCheck className="h-3.5 w-3.5" />
                          <span className="text-xs font-bold">
                            {language === 'ar' ? 'الصلاحيات / تعديل' : 'Permissions / Edit'}
                          </span>
                        </Button>
                      )}
                      {(isOwner || userPermissions.includes('edit_user')) && (
                        <Button
                          variant="outline"
                          size="sm"
                          className="flex items-center gap-1.5 h-8 px-2.5 text-amber-600 hover:text-amber-700 hover:bg-amber-50 border-amber-200"
                          onClick={() => onResetPassword && onResetPassword(user)}
                        >
                          <Lock className="h-3.5 w-3.5" />
                          <span className="text-xs">{t('userManagement', 'resetPassword')}</span>
                        </Button>
                      )}
                      {(isOwner || userPermissions.includes('delete_user')) && user.id !== currentUserId && (
                        <Button
                          variant="outline"
                          size="sm"
                          className="flex items-center gap-1.5 h-8 px-2.5 text-red-600 hover:text-red-700 hover:bg-red-50 border-red-200"
                          onClick={() => handleDelete(user)}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          <span className="text-xs">{t('common', 'delete')}</span>
                        </Button>
                      )}
                    </div>
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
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
