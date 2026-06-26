/**
 * Tipos do banco Setur Engage.
 * Espelha supabase/migrations. Regenere com:
 *   supabase gen types typescript --local > src/lib/database.types.ts
 * (mantido à mão até o projeto Supabase estar conectado.)
 */

export type UserRole = "sdr" | "gestor";
export type LeadStatus = "ativo" | "ganho" | "perdido" | "descartado";
export type ActivityType =
  | "call"
  | "whatsapp"
  | "note"
  | "task"
  | "stage_change"
  | "email";
export type TaskChannel = "call" | "whatsapp" | "task" | "email";
export type TaskStatus = "pendente" | "concluida" | "cancelada";
export type CallDirection = "outbound" | "inbound";
export type CallDisposition =
  | "atendeu"
  | "caixa_postal"
  | "nao_atendeu"
  | "agendou"
  | "sem_interesse"
  | "callback"
  | "numero_errado";
export type WaDirection = "inbound" | "outbound";
export type CadenceChannel = "call" | "whatsapp" | "task";
export type EnrollmentStatus = "ativa" | "pausada" | "concluida" | "cancelada";

type Timestamps = { created_at: string };

export interface Database {
  public: {
    Tables: {
      profiles: {
        Row: {
          id: string;
          full_name: string | null;
          email: string | null;
          role: UserRole;
          avatar_url: string | null;
          meta_mensal: number;
          active: boolean;
        } & Timestamps;
        Insert: {
          id: string;
          full_name?: string | null;
          email?: string | null;
          role?: UserRole;
          avatar_url?: string | null;
          meta_mensal?: number;
          active?: boolean;
        };
        Update: Partial<Database["public"]["Tables"]["profiles"]["Insert"]>;
        Relationships: [];
      };
      pipelines: {
        Row: { id: string; name: string; is_default: boolean } & Timestamps;
        Insert: { id?: string; name: string; is_default?: boolean };
        Update: Partial<Database["public"]["Tables"]["pipelines"]["Insert"]>;
        Relationships: [];
      };
      stages: {
        Row: {
          id: string;
          pipeline_id: string;
          name: string;
          position: number;
          color: string | null;
          is_won: boolean;
          is_lost: boolean;
        } & Timestamps;
        Insert: {
          id?: string;
          pipeline_id: string;
          name: string;
          position: number;
          color?: string | null;
          is_won?: boolean;
          is_lost?: boolean;
        };
        Update: Partial<Database["public"]["Tables"]["stages"]["Insert"]>;
        Relationships: [];
      };
      leads: {
        Row: {
          id: string;
          name: string;
          company: string | null;
          phone: string | null;
          email: string | null;
          source: string | null;
          owner_id: string | null;
          pipeline_id: string | null;
          stage_id: string | null;
          status: LeadStatus;
          next_action_at: string | null;
          bitrix_lead_id: string | null;
          custom_fields: Record<string, unknown>;
          updated_at: string;
        } & Timestamps;
        Insert: {
          id?: string;
          name: string;
          company?: string | null;
          phone?: string | null;
          email?: string | null;
          source?: string | null;
          owner_id?: string | null;
          pipeline_id?: string | null;
          stage_id?: string | null;
          status?: LeadStatus;
          next_action_at?: string | null;
          bitrix_lead_id?: string | null;
          custom_fields?: Record<string, unknown>;
        };
        Update: Partial<Database["public"]["Tables"]["leads"]["Insert"]>;
        Relationships: [];
      };
      deals: {
        Row: {
          id: string;
          lead_id: string;
          title: string | null;
          value: number;
          stage: string | null;
          status: string;
          owner_id: string | null;
          bitrix_deal_id: string | null;
          updated_at: string;
        } & Timestamps;
        Insert: {
          id?: string;
          lead_id: string;
          title?: string | null;
          value?: number;
          stage?: string | null;
          status?: string;
          owner_id?: string | null;
          bitrix_deal_id?: string | null;
        };
        Update: Partial<Database["public"]["Tables"]["deals"]["Insert"]>;
        Relationships: [];
      };
      activities: {
        Row: {
          id: string;
          lead_id: string;
          user_id: string | null;
          type: ActivityType;
          outcome: string | null;
          payload: Record<string, unknown>;
        } & Timestamps;
        Insert: {
          id?: string;
          lead_id: string;
          user_id?: string | null;
          type: ActivityType;
          outcome?: string | null;
          payload?: Record<string, unknown>;
        };
        Update: Partial<Database["public"]["Tables"]["activities"]["Insert"]>;
        Relationships: [];
      };
      cadences: {
        Row: {
          id: string;
          name: string;
          description: string | null;
          active: boolean;
          created_by: string | null;
        } & Timestamps;
        Insert: {
          id?: string;
          name: string;
          description?: string | null;
          active?: boolean;
          created_by?: string | null;
        };
        Update: Partial<Database["public"]["Tables"]["cadences"]["Insert"]>;
        Relationships: [];
      };
      cadence_steps: {
        Row: {
          id: string;
          cadence_id: string;
          day_offset: number;
          channel: CadenceChannel;
          template: string | null;
          position: number;
        } & Timestamps;
        Insert: {
          id?: string;
          cadence_id: string;
          day_offset?: number;
          channel: CadenceChannel;
          template?: string | null;
          position: number;
        };
        Update: Partial<Database["public"]["Tables"]["cadence_steps"]["Insert"]>;
        Relationships: [];
      };
      cadence_enrollments: {
        Row: {
          id: string;
          lead_id: string;
          cadence_id: string;
          current_step: number;
          status: EnrollmentStatus;
          next_due_at: string | null;
          enrolled_by: string | null;
        } & Timestamps;
        Insert: {
          id?: string;
          lead_id: string;
          cadence_id: string;
          current_step?: number;
          status?: EnrollmentStatus;
          next_due_at?: string | null;
          enrolled_by?: string | null;
        };
        Update: Partial<
          Database["public"]["Tables"]["cadence_enrollments"]["Insert"]
        >;
        Relationships: [];
      };
      tasks: {
        Row: {
          id: string;
          lead_id: string;
          assignee_id: string | null;
          channel: TaskChannel;
          title: string;
          notes: string | null;
          due_at: string | null;
          status: TaskStatus;
          cadence_step_id: string | null;
          completed_at: string | null;
        } & Timestamps;
        Insert: {
          id?: string;
          lead_id: string;
          assignee_id?: string | null;
          channel?: TaskChannel;
          title: string;
          notes?: string | null;
          due_at?: string | null;
          status?: TaskStatus;
          cadence_step_id?: string | null;
          completed_at?: string | null;
        };
        Update: Partial<Database["public"]["Tables"]["tasks"]["Insert"]>;
        Relationships: [];
      };
      calls: {
        Row: {
          id: string;
          lead_id: string | null;
          user_id: string | null;
          provider: string;
          provider_call_id: string | null;
          direction: CallDirection;
          duration_seconds: number;
          recording_url: string | null;
          disposition: CallDisposition | null;
          notes: string | null;
          started_at: string | null;
        } & Timestamps;
        Insert: {
          id?: string;
          lead_id?: string | null;
          user_id?: string | null;
          provider?: string;
          provider_call_id?: string | null;
          direction?: CallDirection;
          duration_seconds?: number;
          recording_url?: string | null;
          disposition?: CallDisposition | null;
          notes?: string | null;
          started_at?: string | null;
        };
        Update: Partial<Database["public"]["Tables"]["calls"]["Insert"]>;
        Relationships: [];
      };
      wa_sessions: {
        Row: {
          id: string;
          provider: string;
          external_id: string | null;
          phone: string | null;
          status: string;
        } & Timestamps;
        Insert: {
          id?: string;
          provider?: string;
          external_id?: string | null;
          phone?: string | null;
          status?: string;
        };
        Update: Partial<Database["public"]["Tables"]["wa_sessions"]["Insert"]>;
        Relationships: [];
      };
      wa_messages: {
        Row: {
          id: string;
          lead_id: string | null;
          session_id: string | null;
          direction: WaDirection;
          body: string | null;
          media_url: string | null;
          external_message_id: string | null;
          status: string | null;
        } & Timestamps;
        Insert: {
          id?: string;
          lead_id?: string | null;
          session_id?: string | null;
          direction: WaDirection;
          body?: string | null;
          media_url?: string | null;
          external_message_id?: string | null;
          status?: string | null;
        };
        Update: Partial<Database["public"]["Tables"]["wa_messages"]["Insert"]>;
        Relationships: [];
      };
      integrations: {
        Row: {
          id: string;
          provider: string;
          config: Record<string, unknown>;
          active: boolean;
          updated_at: string;
        };
        Insert: {
          id?: string;
          provider: string;
          config?: Record<string, unknown>;
          active?: boolean;
        };
        Update: Partial<Database["public"]["Tables"]["integrations"]["Insert"]>;
        Relationships: [];
      };
    };
    Views: Record<never, never>;
    Functions: {
      is_gestor: { Args: Record<never, never>; Returns: boolean };
      can_access_lead: { Args: { p_lead: string }; Returns: boolean };
    };
    Enums: {
      user_role: UserRole;
      lead_status: LeadStatus;
      activity_type: ActivityType;
      task_channel: TaskChannel;
      task_status: TaskStatus;
      call_direction: CallDirection;
      call_disposition: CallDisposition;
      wa_direction: WaDirection;
      cadence_channel: CadenceChannel;
      enrollment_status: EnrollmentStatus;
    };
    CompositeTypes: Record<never, never>;
  };
}

// Aliases convenientes
type Tbl = Database["public"]["Tables"];
export type Profile = Tbl["profiles"]["Row"];
export type Pipeline = Tbl["pipelines"]["Row"];
export type Stage = Tbl["stages"]["Row"];
export type Lead = Tbl["leads"]["Row"];
export type Deal = Tbl["deals"]["Row"];
export type Activity = Tbl["activities"]["Row"];
export type Cadence = Tbl["cadences"]["Row"];
export type CadenceStep = Tbl["cadence_steps"]["Row"];
export type CadenceEnrollment = Tbl["cadence_enrollments"]["Row"];
export type Task = Tbl["tasks"]["Row"];
export type Call = Tbl["calls"]["Row"];
export type WaSession = Tbl["wa_sessions"]["Row"];
export type WaMessage = Tbl["wa_messages"]["Row"];
export type Integration = Tbl["integrations"]["Row"];
