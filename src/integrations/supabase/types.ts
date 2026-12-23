export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export interface Database {
  public: {
    Tables: {
      // جدول المحطات
      stations: {
        Row: {
          id: string
          name: string
          latitude: number
          longitude: number
          region: string
          sub_region?: string | null
          heading?: number | null
          status?: string | null
          fuel_types?: string | null
          additional_info?: string | null
          address?: string | null
          phone?: string | null
          image_url?: string | null
          services?: string[] | null
          rating?: number | null
          reviews?: number | null
          is_open?: boolean | null
          created_at: string
          updated_at?: string | null
        }
        Insert: {
          id?: string
          name: string
          latitude: number
          longitude: number
          region: string
          sub_region?: string | null
          heading?: number | null
          status?: string | null
          fuel_types?: string | null
          additional_info?: string | null
          address?: string | null
          phone?: string | null
          image_url?: string | null
          services?: string[] | null
          rating?: number | null
          reviews?: number | null
          is_open?: boolean | null
          created_at?: string
          updated_at?: string | null
        }
        Update: {
          id?: string
          name?: string
          latitude?: number
          longitude?: number
          region?: string
          sub_region?: string | null
          heading?: number | null
          status?: string | null
          fuel_types?: string | null
          additional_info?: string | null
          address?: string | null
          phone?: string | null
          image_url?: string | null
          services?: string[] | null
          rating?: number | null
          reviews?: number | null
          is_open?: boolean | null
          updated_at?: string | null
        }
      }

      // جدول مستخدمي الإدارة
      admin_users: {
        Row: {
          id: string
          email: string
          name: string
          role: 'owner' | 'admin' | 'user'
          permissions: string[]
          created_at?: string
          updated_at?: string | null
        }
        Insert: {
          id: string
          email: string
          name: string
          role: 'owner' | 'admin' | 'user'
          permissions?: string[]
          created_at?: string
          updated_at?: string | null
        }
        Update: {
          id?: string
          email?: string
          name?: string
          role?: 'owner' | 'admin' | 'user'
          permissions?: string[]
          updated_at?: string | null
        }
      }

      // جدول التقييمات والملاحظات
      feedbacks: {
        Row: {
          id: string
          customer_name: string
          quality_rating: number
          app_rating: number
          suggestion?: string | null
          latitude?: number | null
          longitude?: number | null
          city?: string | null
          region?: string | null
          station_id?: string | null
          created_at: string
        }
        Insert: {
          id?: string
          customer_name: string
          quality_rating: number
          app_rating: number
          suggestion?: string | null
          latitude?: number | null
          longitude?: number | null
          city?: string | null
          region?: string | null
          station_id?: string | null
          created_at?: string
        }
        Update: {
          id?: string
          customer_name?: string
          quality_rating?: number
          app_rating?: number
          suggestion?: string | null
          latitude?: number | null
          longitude?: number | null
          city?: string | null
          region?: string | null
          station_id?: string | null
        }
      }

      // جدول أنشطة المستخدمين
      user_activities: {
        Row: {
          id: string
          user_id: string
          action_type: string
          target_type?: string | null
          target_id?: string | null
          target_name?: string | null
          description: string
          old_data?: Json | null
          new_data?: Json | null
          ip_address?: string | null
          user_agent?: string | null
          approval_code?: string | null
          approved_by?: string | null
          approved_at?: string | null
          status: 'PENDING' | 'COMPLETED' | 'FAILED' | 'CANCELLED'
          error_message?: string | null
          session_id?: string | null
          created_at: string
        }
        Insert: {
          id?: string
          user_id: string
          action_type: string
          target_type?: string | null
          target_id?: string | null
          target_name?: string | null
          description: string
          old_data?: Json | null
          new_data?: Json | null
          ip_address?: string | null
          user_agent?: string | null
          approval_code?: string | null
          approved_by?: string | null
          approved_at?: string | null
          status?: 'PENDING' | 'COMPLETED' | 'FAILED' | 'CANCELLED'
          error_message?: string | null
          session_id?: string | null
          created_at?: string
        }
        Update: {
          status?: 'PENDING' | 'COMPLETED' | 'FAILED' | 'CANCELLED'
          error_message?: string | null
          approved_by?: string | null
          approved_at?: string | null
        }
      }

      // جدول جلسات المستخدمين
      user_sessions: {
        Row: {
          id: string
          user_id: string
          session_token: string
          ip_address?: string | null
          user_agent?: string | null
          is_active: boolean
          last_activity: string
          created_at: string
          ended_at?: string | null
        }
        Insert: {
          id?: string
          user_id: string
          session_token: string
          ip_address?: string | null
          user_agent?: string | null
          is_active?: boolean
          last_activity?: string
          created_at?: string
          ended_at?: string | null
        }
        Update: {
          is_active?: boolean
          last_activity?: string
          ended_at?: string | null
        }
      }

      // جدول المدن والمناطق
      cities: {
        Row: {
          id: string
          name_ar: string
          name_en: string
          latitude: number
          longitude: number
          zoom?: number | null
          created_at?: string
        }
        Insert: {
          id?: string
          name_ar: string
          name_en: string
          latitude: number
          longitude: number
          zoom?: number | null
          created_at?: string
        }
        Update: {
          id?: string
          name_ar?: string
          name_en?: string
          latitude?: number
          longitude?: number
          zoom?: number | null
        }
      }

      // جدول رموز إشعارات Firebase
      fcm_tokens: {
        Row: {
          id: string
          token: string
          user_id?: string | null
          device_type?: string | null
          created_at: string
          updated_at?: string | null
          is_active: boolean
        }
        Insert: {
          id?: string
          token: string
          user_id?: string | null
          device_type?: string | null
          created_at?: string
          updated_at?: string | null
          is_active?: boolean
        }
        Update: {
          token?: string
          is_active?: boolean
          updated_at?: string | null
        }
      }

      // جدول الإشعارات
      notifications: {
        Row: {
          id: string
          title: string
          message: string
          recipients: string[]
          created_at: string
          created_by: string | null
        }
        Insert: {
          id?: string
          title: string
          message: string
          recipients: string[]
          created_at?: string
          created_by?: string | null
        }
        Update: {
          id?: string
          title?: string
          message?: string
          recipients?: string[]
          created_at?: string
          created_by?: string | null
        }
      }

      // جدول الملفات الشخصية
      profiles: {
        Row: {
          id: string
          name: string
          email: string
          role: string
        }
        Insert: {
          id: string
          name: string
          email: string
          role: string
        }
        Update: {
          id?: string
          name?: string
          email?: string
          role?: string
        }
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      [_ in never]: never
    }
    Enums: {
      [_ in never]: never
    }
  }
}

export type TablesInsert<T extends keyof Database['public']['Tables']> = Database['public']['Tables'][T]['Insert']
export type TablesRow<T extends keyof Database['public']['Tables']> = Database['public']['Tables'][T]['Row']
export type TablesUpdate<T extends keyof Database['public']['Tables']> = Database['public']['Tables'][T]['Update']
