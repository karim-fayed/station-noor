export interface User {
  id: string;
  email: string;
  name?: string;
  role?: string;
  created_at: string;
  last_sign_in_at?: string | null;
  email_confirmed_at?: string | null;
  status?: 'online' | 'active' | 'inactive' | 'never_logged_in';
  last_activity?: string;
  last_ip?: string;
  last_user_agent?: string;
  is_deleted?: boolean;
  updated_at?: string;
  permissions?: string[];
}

export interface NewUser {
  email: string;
  password: string;
  role: string;
  name?: string;
  permissions?: string[];
}

export interface UserUpdate {
  email?: string;
  password?: string;
  role?: string;
  permissions?: string[];
}
