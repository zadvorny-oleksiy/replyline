export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

export type Database = {
  public: {
    Tables: {
      api_keys: {
        Row: {
          assistant_id: string;
          created_at: string;
          id: string;
          key_hash: string;
          key_prefix: string;
          last_used_at: string | null;
          name: string;
          window_count: number;
          window_started_at: string;
        };
        ComputedFields: never;
        Insert: {
          assistant_id: string;
          created_at?: string;
          id?: string;
          key_hash: string;
          key_prefix: string;
          last_used_at?: string | null;
          name: string;
          window_count?: number;
          window_started_at?: string;
        };
        Update: {
          assistant_id?: string;
          created_at?: string;
          id?: string;
          key_hash?: string;
          key_prefix?: string;
          last_used_at?: string | null;
          name?: string;
          window_count?: number;
          window_started_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "api_keys_assistant_id_fkey";
            columns: ["assistant_id"];
            isOneToOne: false;
            referencedRelation: "assistants";
            referencedColumns: ["id"];
          },
        ];
      };
      assistants: {
        Row: {
          accent_color: string;
          created_at: string;
          greeting: string;
          id: string;
          instructions: string;
          monthly_message_limit: number;
          name: string;
          owner_id: string;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          accent_color?: string;
          created_at?: string;
          greeting?: string;
          id?: string;
          instructions?: string;
          monthly_message_limit?: number;
          name?: string;
          owner_id: string;
          updated_at?: string;
        };
        Update: {
          accent_color?: string;
          created_at?: string;
          greeting?: string;
          id?: string;
          instructions?: string;
          monthly_message_limit?: number;
          name?: string;
          owner_id?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      billing: {
        Row: {
          assistant_id: string;
          cancel_at_period_end: boolean;
          current_period_end: string | null;
          last_event_at: string | null;
          plan: string;
          stripe_customer_id: string | null;
          stripe_subscription_id: string | null;
          subscription_status: string | null;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          assistant_id: string;
          cancel_at_period_end?: boolean;
          current_period_end?: string | null;
          last_event_at?: string | null;
          plan?: string;
          stripe_customer_id?: string | null;
          stripe_subscription_id?: string | null;
          subscription_status?: string | null;
          updated_at?: string;
        };
        Update: {
          assistant_id?: string;
          cancel_at_period_end?: boolean;
          current_period_end?: string | null;
          last_event_at?: string | null;
          plan?: string;
          stripe_customer_id?: string | null;
          stripe_subscription_id?: string | null;
          subscription_status?: string | null;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "billing_assistant_id_fkey";
            columns: ["assistant_id"];
            isOneToOne: true;
            referencedRelation: "assistants";
            referencedColumns: ["id"];
          },
        ];
      };
      chunks: {
        Row: {
          assistant_id: string;
          content: string;
          document_id: string;
          fts: unknown;
          id: number;
          position: number;
        };
        ComputedFields: never;
        Insert: {
          assistant_id: string;
          content: string;
          document_id: string;
          fts?: never;
          id?: never;
          position: number;
        };
        Update: {
          assistant_id?: string;
          content?: string;
          document_id?: string;
          fts?: never;
          id?: never;
          position?: number;
        };
        Relationships: [
          {
            foreignKeyName: "chunks_assistant_id_fkey";
            columns: ["assistant_id"];
            isOneToOne: false;
            referencedRelation: "assistants";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "chunks_document_id_fkey";
            columns: ["document_id"];
            isOneToOne: false;
            referencedRelation: "documents";
            referencedColumns: ["id"];
          },
        ];
      };
      conversations: {
        Row: {
          assistant_id: string;
          created_at: string;
          id: string;
          ip_hash: string | null;
          last_message_at: string;
          page_url: string | null;
          visitor_id: string;
        };
        ComputedFields: never;
        Insert: {
          assistant_id: string;
          created_at?: string;
          id?: string;
          ip_hash?: string | null;
          last_message_at?: string;
          page_url?: string | null;
          visitor_id: string;
        };
        Update: {
          assistant_id?: string;
          created_at?: string;
          id?: string;
          ip_hash?: string | null;
          last_message_at?: string;
          page_url?: string | null;
          visitor_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "conversations_assistant_id_fkey";
            columns: ["assistant_id"];
            isOneToOne: false;
            referencedRelation: "assistants";
            referencedColumns: ["id"];
          },
        ];
      };
      documents: {
        Row: {
          assistant_id: string;
          char_count: number;
          chunk_count: number;
          created_at: string;
          id: string;
          source_type: string;
          source_url: string | null;
          title: string;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          assistant_id: string;
          char_count: number;
          chunk_count?: number;
          created_at?: string;
          id?: string;
          source_type: string;
          source_url?: string | null;
          title: string;
          updated_at?: string;
        };
        Update: {
          assistant_id?: string;
          char_count?: number;
          chunk_count?: number;
          created_at?: string;
          id?: string;
          source_type?: string;
          source_url?: string | null;
          title?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "documents_assistant_id_fkey";
            columns: ["assistant_id"];
            isOneToOne: false;
            referencedRelation: "assistants";
            referencedColumns: ["id"];
          },
        ];
      };
      integrations: {
        Row: {
          assistant_id: string;
          notify_leads: boolean;
          notify_unanswered: boolean;
          telegram_chat_id: number | null;
          telegram_connected_at: string | null;
          telegram_username: string | null;
          updated_at: string;
          webhook_secret: string;
          webhook_url: string | null;
        };
        ComputedFields: never;
        Insert: {
          assistant_id: string;
          notify_leads?: boolean;
          notify_unanswered?: boolean;
          telegram_chat_id?: number | null;
          telegram_connected_at?: string | null;
          telegram_username?: string | null;
          updated_at?: string;
          webhook_secret?: string;
          webhook_url?: string | null;
        };
        Update: {
          assistant_id?: string;
          notify_leads?: boolean;
          notify_unanswered?: boolean;
          telegram_chat_id?: number | null;
          telegram_connected_at?: string | null;
          telegram_username?: string | null;
          updated_at?: string;
          webhook_secret?: string;
          webhook_url?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "integrations_assistant_id_fkey";
            columns: ["assistant_id"];
            isOneToOne: true;
            referencedRelation: "assistants";
            referencedColumns: ["id"];
          },
        ];
      };
      leads: {
        Row: {
          assistant_id: string;
          contact: string;
          conversation_id: string | null;
          created_at: string;
          id: string;
          ip_hash: string | null;
          name: string;
          note: string;
        };
        ComputedFields: never;
        Insert: {
          assistant_id: string;
          contact: string;
          conversation_id?: string | null;
          created_at?: string;
          id?: string;
          ip_hash?: string | null;
          name: string;
          note?: string;
        };
        Update: {
          assistant_id?: string;
          contact?: string;
          conversation_id?: string | null;
          created_at?: string;
          id?: string;
          ip_hash?: string | null;
          name?: string;
          note?: string;
        };
        Relationships: [
          {
            foreignKeyName: "leads_assistant_id_fkey";
            columns: ["assistant_id"];
            isOneToOne: false;
            referencedRelation: "assistants";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "leads_conversation_id_fkey";
            columns: ["conversation_id"];
            isOneToOne: false;
            referencedRelation: "conversations";
            referencedColumns: ["id"];
          },
        ];
      };
      messages: {
        Row: {
          ai_generated: boolean;
          assistant_id: string;
          content: string;
          conversation_id: string;
          created_at: string;
          id: number;
          role: string;
          sources: NonNullable<Json>;
          unanswered: boolean;
        };
        ComputedFields: never;
        Insert: {
          ai_generated?: boolean;
          assistant_id: string;
          content: string;
          conversation_id: string;
          created_at?: string;
          id?: never;
          role: string;
          sources?: NonNullable<Json>;
          unanswered?: boolean;
        };
        Update: {
          ai_generated?: boolean;
          assistant_id?: string;
          content?: string;
          conversation_id?: string;
          created_at?: string;
          id?: never;
          role?: string;
          sources?: NonNullable<Json>;
          unanswered?: boolean;
        };
        Relationships: [
          {
            foreignKeyName: "messages_assistant_id_fkey";
            columns: ["assistant_id"];
            isOneToOne: false;
            referencedRelation: "assistants";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "messages_conversation_id_fkey";
            columns: ["conversation_id"];
            isOneToOne: false;
            referencedRelation: "conversations";
            referencedColumns: ["id"];
          },
        ];
      };
      outbox: {
        Row: {
          assistant_id: string | null;
          attempts: number;
          channel: string;
          created_at: string;
          event: string;
          id: number;
          last_error: string | null;
          next_attempt_at: string;
          payload: NonNullable<Json>;
          sent_at: string | null;
          status: string;
        };
        ComputedFields: never;
        Insert: {
          assistant_id?: string | null;
          attempts?: number;
          channel: string;
          created_at?: string;
          event: string;
          id?: never;
          last_error?: string | null;
          next_attempt_at?: string;
          payload: NonNullable<Json>;
          sent_at?: string | null;
          status?: string;
        };
        Update: {
          assistant_id?: string | null;
          attempts?: number;
          channel?: string;
          created_at?: string;
          event?: string;
          id?: never;
          last_error?: string | null;
          next_attempt_at?: string;
          payload?: NonNullable<Json>;
          sent_at?: string | null;
          status?: string;
        };
        Relationships: [
          {
            foreignKeyName: "outbox_assistant_id_fkey";
            columns: ["assistant_id"];
            isOneToOne: false;
            referencedRelation: "assistants";
            referencedColumns: ["id"];
          },
        ];
      };
      stripe_events: {
        Row: {
          id: string;
          received_at: string;
          type: string;
        };
        ComputedFields: never;
        Insert: {
          id: string;
          received_at?: string;
          type: string;
        };
        Update: {
          id?: string;
          received_at?: string;
          type?: string;
        };
        Relationships: [];
      };
      telegram_link_codes: {
        Row: {
          assistant_id: string;
          code_hash: string;
          expires_at: string;
        };
        ComputedFields: never;
        Insert: {
          assistant_id: string;
          code_hash: string;
          expires_at?: string;
        };
        Update: {
          assistant_id?: string;
          code_hash?: string;
          expires_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "telegram_link_codes_assistant_id_fkey";
            columns: ["assistant_id"];
            isOneToOne: false;
            referencedRelation: "assistants";
            referencedColumns: ["id"];
          },
        ];
      };
    };
    Views: {
      [_ in never]: never;
    };
    Functions: {
      apply_subscription: {
        Args: {
          p_assistant_id: string;
          p_cancel_at_period_end: boolean;
          p_current_period_end: string;
          p_customer_id: string;
          p_event_at: string;
          p_status: string;
          p_subscription_id: string;
        };
        Returns: string;
      };
      claim_outbox: {
        Args: { p_limit?: number };
        Returns: {
          assistant_id: string | null;
          attempts: number;
          channel: string;
          created_at: string;
          event: string;
          id: number;
          last_error: string | null;
          next_attempt_at: string;
          payload: NonNullable<Json>;
          sent_at: string | null;
          status: string;
        }[];
        SetofOptions: {
          from: "*";
          to: "outbox";
          isOneToOne: false;
          isSetofReturn: true;
        };
      };
      match_chunks: {
        Args: { p_assistant_id: string; p_limit?: number; p_query: string; p_terms: string[] };
        Returns: {
          content: string;
          document_id: string;
          id: number;
          score: number;
          title: string;
        }[];
      };
      plan_document_limit: { Args: { p_plan: string }; Returns: number };
      plan_message_limit: { Args: { p_plan: string }; Returns: number };
      prune_outbox: { Args: Record<PropertyKey, never>; Returns: number };
      save_web_document: {
        Args: {
          p_assistant_id: string;
          p_char_count: number;
          p_chunks: string[];
          p_source_url: string;
          p_title: string;
        };
        Returns: {
          created: boolean;
          document_id: string;
        }[];
      };
      use_api_key: {
        Args: { p_hourly_limit?: number; p_key_hash: string };
        Returns: {
          allowed: boolean;
          assistant_id: string;
        }[];
      };
    };
    Enums: {
      [_ in never]: never;
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
};

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">;

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">];

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R;
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] & DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R;
      }
      ? R
      : never
    : never;

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    keyof DefaultSchema["Tables"] | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I;
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I;
      }
      ? I
      : never
    : never;

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    keyof DefaultSchema["Tables"] | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U;
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U;
      }
      ? U
      : never
    : never;

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    keyof DefaultSchema["Enums"] | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never;

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    keyof DefaultSchema["CompositeTypes"] | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never;

export const Constants = {
  public: {
    Enums: {},
  },
} as const;
