export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "14.18"
  }
  public: {
    Tables: {
      alert_events: {
        Row: {
          created_at: string
          failed_count: number
          id: string
          is_test: boolean
          kind: string
          location: string | null
          sent_count: number
          severity: string
          title: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          failed_count?: number
          id?: string
          is_test?: boolean
          kind: string
          location?: string | null
          sent_count?: number
          severity: string
          title?: string | null
        }
        Update: {
          created_at?: string
          failed_count?: number
          id?: string
          is_test?: boolean
          kind?: string
          location?: string | null
          sent_count?: number
          severity?: string
          title?: string | null
        }
        Relationships: []
      }
      detection_map_events: {
        Row: {
          id: string
          kind: string
          latitude: number
          longitude: number
          observed_at: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          kind: string
          latitude: number
          longitude: number
          observed_at: string
        }
        Update: {
          id?: string
          kind?: string
          latitude?: number
          longitude?: number
          observed_at?: string
        }
        Relationships: []
      }
      detections: {
        Row: {
          created_at: string
          false_alert: boolean | null
          fire: boolean
          fire_conf: number
          flood: boolean
          flood_conf: number
          id: string
          image_path: string | null
          latitude: number | null
          location: string | null
          longitude: number | null
          reviewed_at: string | null
          reviewed_by: string | null
          severity: string | null
          source: string
          summary: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          false_alert?: boolean | null
          fire?: boolean
          fire_conf?: number
          flood?: boolean
          flood_conf?: number
          id?: string
          image_path?: string | null
          latitude?: number | null
          location?: string | null
          longitude?: number | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          severity?: string | null
          source?: string
          summary?: string | null
        }
        Update: {
          created_at?: string
          false_alert?: boolean | null
          fire?: boolean
          fire_conf?: number
          flood?: boolean
          flood_conf?: number
          id?: string
          image_path?: string | null
          latitude?: number | null
          location?: string | null
          longitude?: number | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          severity?: string | null
          source?: string
          summary?: string | null
        }
        Relationships: []
      }
      monitor_settings: {
        Row: {
          camera_checked_at: string | null
          camera_ok: boolean | null
          camera_url: string | null
          cron_token: string
          enabled: boolean
          id: number
          last_run_at: string | null
          last_status: string | null
          latitude: number | null
          location: string | null
          longitude: number | null
          threshold: number
          updated_at: string
          zone_radius_m: number
        }
        ComputedFields: never
        Insert: {
          camera_checked_at?: string | null
          camera_ok?: boolean | null
          camera_url?: string | null
          cron_token?: string
          enabled?: boolean
          id?: number
          last_run_at?: string | null
          last_status?: string | null
          latitude?: number | null
          location?: string | null
          longitude?: number | null
          threshold?: number
          updated_at?: string
          zone_radius_m?: number
        }
        Update: {
          camera_checked_at?: string | null
          camera_ok?: boolean | null
          camera_url?: string | null
          cron_token?: string
          enabled?: boolean
          id?: number
          last_run_at?: string | null
          last_status?: string | null
          latitude?: number | null
          location?: string | null
          longitude?: number | null
          threshold?: number
          updated_at?: string
          zone_radius_m?: number
        }
        Relationships: []
      }
      push_subscriptions: {
        Row: {
          auth: string
          created_at: string
          endpoint: string
          id: string
          label: string | null
          p256dh: string
        }
        ComputedFields: never
        Insert: {
          auth: string
          created_at?: string
          endpoint: string
          id?: string
          label?: string | null
          p256dh: string
        }
        Update: {
          auth?: string
          created_at?: string
          endpoint?: string
          id?: string
          label?: string | null
          p256dh?: string
        }
        Relationships: []
      }
      system_health: {
        Row: {
          ai_checked_at: string | null
          ai_ok: boolean | null
          id: number
        }
        ComputedFields: never
        Insert: {
          ai_checked_at?: string | null
          ai_ok?: boolean | null
          id: number
        }
        Update: {
          ai_checked_at?: string | null
          ai_ok?: boolean | null
          id?: number
        }
        Relationships: []
      }
      user_roles: {
        Row: {
          created_at: string
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      surveillance_overview: { Args: Record<PropertyKey, never>; Returns: Json }
    }
    Enums: {
      app_role: "admin" | "agent"
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {
      app_role: ["admin", "agent"],
    },
  },
} as const
