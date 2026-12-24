import React, { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Link } from "react-router-dom";
import { UserTable } from "./components/UserTable";
import CreateUserDialog from "./components/CreateUserDialog";
import PasswordResetDialog from "./components/PasswordResetDialog";
import DeleteUserDialog from "./components/DeleteUserDialog";
import PromoteToOwnerDialog from "./components/PromoteToOwnerDialog";
import { useUserManagement } from "./hooks/useUserManagement";
import { User, NewUser, UserUpdate } from "./types";
import { Loader2, Home, ArrowLeft, Plus, Search, Lock, Users } from "lucide-react";
import { motion } from "framer-motion";
import { AddUserDialog } from "./components/AddUserDialog";
import { EditUserDialog } from "./components/EditUserDialog";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import ApprovalCodeManager from "@/components/admin/ApprovalCodeManager";
import { useLanguage } from "@/i18n/LanguageContext";
import AdminPageHeader from "@/components/admin/AdminPageHeader";

interface UserManagementProps {
  isEmbedded?: boolean;
}

const UserManagement = ({ isEmbedded = false }: UserManagementProps) => {
  const { t, language } = useLanguage();
  const [showAddUser, setShowAddUser] = useState(false);
  const [editingUser, setEditingUser] = useState<User | null>(null);
  const [users, setUsers] = useState<User[]>([]);
  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState("all");
  const [lastSignInFilter, setLastSignInFilter] = useState("all");
  const [activeTab, setActiveTab] = useState<'users' | 'approval-codes'>('users');
  const {
    users: fetchedUsers,
    loading,
    currentUser,
    fetchUsers,
    createUser,
    initiatePasswordReset,
    changeUserPassword,
    changeUserRole,
    updateUserPermissions,
    deleteUser
  } = useUserManagement();

  useEffect(() => {
    if (fetchedUsers) {
      setUsers(fetchedUsers);
    }
  }, [fetchedUsers]);

  const handleEditUser = (user: User) => {
    setEditingUser(user);
  };

  const handleAddUser = async (newUser: NewUser) => {
    const success = await createUser(newUser);
    if (success) {
      setShowAddUser(false);
      await fetchUsers();
    }
    return success;
  };

  const handleUpdateUser = async (user: User, updates: UserUpdate, approvalCode?: string, supervisorId?: string) => {
    let success = true;

    // Handle permissions update (only for owner, no approval needed)
    if (updates.permissions !== undefined) {
      const permOk = await updateUserPermissions(user.id, updates.permissions);
      if (!permOk) success = false;
      if (!updates.password && !updates.email && !updates.role) return permOk;
    }

    if (updates.password || updates.email) {
      const credOk = await changeUserPassword(
        user,
        updates.password || '',
        approvalCode,
        supervisorId,
        updates.email
      ) ?? false;
      if (!credOk) success = false;
    }
    if (updates.role) {
      const roleOk = await changeUserRole(user, updates.role, undefined, approvalCode, supervisorId) ?? false;
      if (!roleOk) success = false;
    }
    return success;
  };

  const handleUserDeleted = (userId: string) => {
    setUsers(users.filter(user => user.id !== userId));
  };

  // تصفية المستخدمين حسب البحث والفلترة
  const filteredUsers = users.filter(user => {
    const q = search.trim().toLowerCase();
    let match = true;
    if (q) {
      match = (
        user.email.toLowerCase().includes(q) ||
        (user.name && user.name.toLowerCase().includes(q)) ||
        (user.role && user.role.toLowerCase().includes(q))
      );
    }
    if (roleFilter !== "all" && user.role !== roleFilter) {
      return false;
    }
    // فلترة حسب حالة آخر تسجيل دخول
    if (lastSignInFilter !== "all") {
      const now = new Date();
      let isActive = false;
      if (user.last_sign_in_at) {
        const lastSignIn = new Date(user.last_sign_in_at);
        const diffDays = (now.getTime() - lastSignIn.getTime()) / (1000 * 60 * 60 * 24);
        isActive = diffDays <= 30;
      }
      if (lastSignInFilter === "active" && !isActive) return false;
      if (lastSignInFilter === "inactive" && isActive) return false;
      if (lastSignInFilter === "inactive" && !user.last_sign_in_at) return true;
    }
    return match;
  });

  if (loading && currentUser === null) {
    return (
      <div className="container mx-auto py-8 flex justify-center items-center h-64">
        <Loader2 className="h-8 w-8 animate-spin text-noor-purple" />
      </div>
    );
  }

  if (!currentUser || currentUser.role !== 'owner') {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="text-center">
          <h1 className="text-2xl font-bold text-red-600 mb-4">{t('userManagement', 'unauthorized')}</h1>
          <p className="text-gray-600">{t('userManagement', 'unauthorizedDesc')}</p>
        </div>
      </div>
    );
  }

  const totalAccounts = users.length;
  const ownersCount = users.filter(u => u.role === 'owner').length;
  const adminsCount = users.filter(u => u.role === 'admin').length;
  const inspectorsCount = users.filter(u => u.role === 'inspector').length;
  const activeCount = users.filter(u => u.status === 'online' || u.status === 'active').length;

  if (isEmbedded) {
    return (
      <div className="p-4 sm:p-6 space-y-6" dir={language === 'ar' ? 'rtl' : 'ltr'}>
        {/* Header Title */}
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 pb-3 border-b border-slate-100">
          <div>
            <h2 className="text-xl sm:text-2xl font-black text-slate-900 flex items-center gap-2.5">
              <span className="p-2 bg-gradient-to-br from-noor-purple/10 to-noor-orange/10 text-noor-purple rounded-xl border border-purple-100">
                <Users className="h-5 w-5" />
              </span>
              {language === 'ar' ? 'إدارة حسابات المستخدمين والمشرفين' : 'User & Admin Accounts Management'}
            </h2>
            <p className="text-slate-500 text-xs sm:text-sm mt-1">
              {language === 'ar'
                ? 'إدارة حسابات النظام وتعيين الصلاحيات للملاك والمشرفين والمراقبين الميدانيين'
                : 'Manage system accounts and assign permissions for owners, admins, and field inspectors'}
            </p>
          </div>

          {(currentUser?.role === 'owner' || currentUser?.permissions?.includes('add_user')) && (
            <Button
              size="sm"
              className="flex items-center gap-2 bg-gradient-to-r from-noor-purple to-noor-orange text-white shadow-sm hover:opacity-95 font-bold px-4 h-10 rounded-xl text-xs sm:text-sm"
              onClick={() => setShowAddUser(true)}
            >
              <Plus size={16} /> {t('userManagement', 'addUser')}
            </Button>
          )}
        </div>

        {/* KPI Mini-Cards */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3 sm:gap-4">
          <div className="p-4 bg-white rounded-2xl border border-slate-200/80 shadow-2xs">
            <p className="text-xs font-bold text-slate-500">{t('userManagement', 'totalAccounts') || (language === 'ar' ? 'إجمالي الحسابات' : 'Total Accounts')}</p>
            <p className="text-2xl font-black font-mono text-slate-800 mt-1">{totalAccounts}</p>
          </div>
          <div className="p-4 bg-white rounded-2xl border border-purple-100 shadow-2xs">
            <p className="text-xs font-bold text-noor-purple">{t('userManagement', 'ownerAccounts') || (language === 'ar' ? 'حسابات الملاك' : 'Owner Accounts')}</p>
            <p className="text-2xl font-black font-mono text-noor-purple mt-1">{ownersCount}</p>
          </div>
          <div className="p-4 bg-white rounded-2xl border border-blue-100 shadow-2xs">
            <p className="text-xs font-bold text-blue-600">{t('userManagement', 'adminAccounts') || (language === 'ar' ? 'المشرفين المعتمدين' : 'Admins')}</p>
            <p className="text-2xl font-black font-mono text-blue-700 mt-1">{adminsCount}</p>
          </div>
          <div className="p-4 bg-white rounded-2xl border border-orange-100 shadow-2xs">
            <p className="text-xs font-bold text-orange-600">{language === 'ar' ? 'المراقبون الميدانيون' : 'Field Inspectors'}</p>
            <p className="text-2xl font-black font-mono text-orange-700 mt-1">{inspectorsCount}</p>
          </div>
          <div className="p-4 bg-white rounded-2xl border border-emerald-100 shadow-2xs col-span-2 sm:col-span-1">
            <p className="text-xs font-bold text-emerald-600">{t('userManagement', 'activeAccounts') || (language === 'ar' ? 'الحسابات النشطة' : 'Active Accounts')}</p>
            <p className="text-2xl font-black font-mono text-emerald-700 mt-1">{activeCount}</p>
          </div>
        </div>

        {/* Toolbar */}
        <div className="p-3 sm:p-4 bg-slate-50/70 rounded-2xl border border-slate-200/80 flex flex-col md:flex-row items-center justify-between gap-3">
          <div className="relative w-full md:w-80">
            <input
              type="text"
              className={`w-full rounded-xl border border-slate-200 px-3.5 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-noor-purple/40 bg-white transition-all font-medium shadow-2xs ${
                language === 'ar' ? 'pr-9 pl-3.5 text-right' : 'pl-9 pr-3.5 text-left'
              }`}
              placeholder={t('userManagement', 'searchPlaceholder')}
              value={search}
              onChange={e => setSearch(e.target.value)}
            />
            <Search className={`absolute ${language === 'ar' ? 'right-2.5' : 'left-2.5'} top-1/2 -translate-y-1/2 text-slate-400`} size={16} />
          </div>

          <div className="flex flex-wrap items-center gap-2.5 w-full md:w-auto justify-end">
            <select
              className="rounded-xl border border-slate-200 px-3 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-noor-purple/40 bg-white text-slate-700 font-bold transition-all min-w-[140px] shadow-2xs h-9"
              value={roleFilter}
              onChange={e => setRoleFilter(e.target.value)}
            >
              <option value="all">{language === 'ar' ? 'كل الأدوار' : 'All Roles'}</option>
              <option value="owner">{language === 'ar' ? 'مالك' : 'Owner'}</option>
              <option value="admin">{language === 'ar' ? 'مدير / مشرف' : 'Admin / Supervisor'}</option>
              <option value="inspector">{language === 'ar' ? 'مراقب ميداني' : 'Inspector'}</option>
              <option value="viewer">{language === 'ar' ? 'مشاهدة فقط' : 'Viewer'}</option>
              <option value="user">{language === 'ar' ? 'مستخدم' : 'User'}</option>
            </select>
            <select
              className="rounded-xl border border-slate-200 px-3 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-noor-purple/40 bg-white text-slate-700 font-bold transition-all min-w-[130px] shadow-2xs h-9"
              value={lastSignInFilter}
              onChange={e => setLastSignInFilter(e.target.value)}
            >
              <option value="all">{t('userManagement', 'filterAll')}</option>
              <option value="active">{t('userManagement', 'filterActive')}</option>
              <option value="inactive">{t('userManagement', 'filterInactive')}</option>
            </select>
          </div>
        </div>


        <div className="overflow-hidden">
          <UserTable
            users={filteredUsers}
            loading={loading}
            onEditUser={handleEditUser}
            currentUserId={currentUser?.id}
            isOwner={currentUser?.role === 'owner'}
            handleDeleteUser={deleteUser}
            onUserDeleted={handleUserDeleted}
            onResetPassword={async (u, code, sId) => { await initiatePasswordReset(u, code, sId); }}
            userPermissions={currentUser?.permissions || []}
          />
        </div>

        {showAddUser && (
          <AddUserDialog
            open={showAddUser}
            onClose={() => setShowAddUser(false)}
            onAddUser={handleAddUser}
          />
        )}
        {editingUser && (
          <EditUserDialog
            open={!!editingUser}
            onClose={() => setEditingUser(null)}
            user={editingUser}
            isOwner={currentUser?.role === 'owner'}
            onUpdateUser={async (u, updates, code, sId) => { return await handleUpdateUser(u, updates, code, sId); }}
            onInitiatePasswordReset={async (u, code, sId) => { await initiatePasswordReset(u, code, sId); }}
          />
        )}
      </div>
    );
  }

  return (
    <div className={`min-h-screen bg-gradient-to-br from-white via-purple-50 to-orange-50 ${language === 'ar' ? 'text-right' : 'text-left'}`} dir={language === 'ar' ? 'rtl' : 'ltr'}>
      <div className="w-full max-w-none py-4 px-2 sm:px-4">
        <AdminPageHeader
          title={t('userManagement', 'mainTitle')}
          description={t('userManagement', 'mainSubtitle')}
          icon={Users}
          badgeText={currentUser?.role === 'owner' ? (language === 'ar' ? 'المالك الرئيسي' : 'Owner') : undefined}
          badgeVariant="purple"
          backUrl="/admin/dashboard"
          breadcrumbs={[
            { label: t('userManagement', 'mainTitle') }
          ]}
          actions={
            <div className="flex items-center gap-2">
              <Link to="/admin/dashboard">
                <Button
                  variant="outline"
                  size="sm"
                  className="flex items-center gap-1.5 border-purple-200 text-noor-purple hover:bg-purple-50 rounded-xl h-9 text-xs font-bold"
                >
                  <Home size={15} /> {t('common', 'dashboard')}
                </Button>
              </Link>
              {(currentUser?.role === 'owner' || currentUser?.permissions?.includes('add_user')) && (
                <Button
                  size="sm"
                  className="flex items-center gap-1.5 bg-gradient-to-r from-noor-purple to-noor-orange text-white hover:opacity-95 shadow-sm rounded-xl h-9 text-xs font-bold"
                  onClick={() => setShowAddUser(true)}
                >
                  <Plus size={15} /> {t('userManagement', 'addUser')}
                </Button>
              )}
            </div>
          }
        />

        {/* Search and Filter Card */}
        <div className="p-4 bg-white/70 backdrop-blur-md rounded-2xl border border-purple-100/80 shadow-xs mb-6 flex flex-col md:flex-row items-center justify-between gap-3">
          <div className="relative w-full md:w-80">
            <input
              type="text"
              className={`w-full rounded-xl border border-slate-200 px-4 py-2.5 pr-10 focus:outline-none focus:ring-2 focus:ring-noor-purple/40 bg-white transition-all text-xs font-medium ${language === 'ar' ? 'text-right pr-10 pl-4' : 'text-left pl-10 pr-4'}`}
              placeholder={t('userManagement', 'searchPlaceholder')}
              value={search}
              onChange={e => setSearch(e.target.value)}
            />
            <Search className={`absolute ${language === 'ar' ? 'right-3' : 'left-3'} top-1/2 -translate-y-1/2 text-slate-400`} size={16} />
          </div>
          <div className="flex items-center gap-2 w-full md:w-auto">
            <select
              className="rounded-xl border border-slate-200 px-3.5 py-2.5 focus:outline-none focus:ring-2 focus:ring-noor-purple/40 bg-white text-slate-700 text-xs font-bold transition-all min-w-[150px]"
              value={lastSignInFilter}
              onChange={e => setLastSignInFilter(e.target.value)}
            >
              <option value="all">{t('userManagement', 'filterAll')}</option>
              <option value="active">{t('userManagement', 'filterActive')}</option>
              <option value="inactive">{t('userManagement', 'filterInactive')}</option>
            </select>
          </div>
        </div>

        <Tabs value={activeTab} onValueChange={(v) => setActiveTab(v as any)} className="w-full">
          <TabsList className="grid w-full grid-cols-2 mb-6 h-12 bg-white shadow-sm border border-purple-100">
            <TabsTrigger value="users" className="text-base data-[state=active]:bg-noor-purple data-[state=active]:text-white">
              <div className="flex items-center gap-2">
                <Plus size={16} />
                {t('userManagement', 'manageUsers')}
              </div>
            </TabsTrigger>
            <TabsTrigger value="approval-codes" className="text-base data-[state=active]:bg-noor-purple data-[state=active]:text-white">
              <div className="flex items-center gap-2">
                <Lock size={16} />
                {t('userManagement', 'manageApprovalCodes')}
              </div>
            </TabsTrigger>
          </TabsList>

          <TabsContent value="users" className="mt-0">
            <motion.div
              initial={{ y: 20, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              transition={{ duration: 0.7 }}
              className="bg-white rounded-lg shadow-xl border border-purple-100 overflow-hidden"
            >
              <UserTable
                users={filteredUsers}
                loading={loading}
                onEditUser={handleEditUser}
                currentUserId={currentUser?.id}
                isOwner={currentUser?.role === 'owner'}
                handleDeleteUser={deleteUser}
                onUserDeleted={handleUserDeleted}
                onResetPassword={async (u, code, sId) => { await initiatePasswordReset(u, code, sId); }}
                userPermissions={currentUser?.permissions || []}
              />
            </motion.div>
          </TabsContent>

          <TabsContent value="approval-codes" className="mt-0">
            <motion.div
              initial={{ y: 20, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              transition={{ duration: 0.7 }}
              className="bg-white rounded-lg shadow-xl border border-purple-100 overflow-hidden p-6"
            >
              <ApprovalCodeManager />
            </motion.div>
          </TabsContent>
        </Tabs>
        {showAddUser && (
          <AddUserDialog
            open={showAddUser}
            onClose={() => setShowAddUser(false)}
            onAddUser={handleAddUser}
          />
        )}
        {editingUser && (
          <EditUserDialog
            open={!!editingUser}
            onClose={() => setEditingUser(null)}
            user={editingUser}
            isOwner={currentUser?.role === 'owner'}
            onUpdateUser={async (u, updates, code, sId) => { return await handleUpdateUser(u, updates, code, sId); }}
            onInitiatePasswordReset={async (u, code, sId) => { await initiatePasswordReset(u, code, sId); }}
          />
        )}
      </div>
    </div>
  );
};

export default UserManagement;
