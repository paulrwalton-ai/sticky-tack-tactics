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
    PostgrestVersion: "14.5"
  }
  public: {
    Tables: {
      club_members: {
        Row: {
          club_id: string
          created_at: string
          id: string
          role: Database["public"]["Enums"]["club_role"]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          club_id: string
          created_at?: string
          id?: string
          role?: Database["public"]["Enums"]["club_role"]
          user_id: string
        }
        Update: {
          club_id?: string
          created_at?: string
          id?: string
          role?: Database["public"]["Enums"]["club_role"]
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "club_members_club_id_fkey"
            columns: ["club_id"]
            isOneToOne: false
            referencedRelation: "clubs"
            referencedColumns: ["id"]
          },
        ]
      }
      clubs: {
        Row: {
          code: string
          created_at: string
          id: string
          name: string
          owner_id: string
          parents_enabled: boolean
          player_code: string | null
          status: Database["public"]["Enums"]["club_status"]
          status_override: boolean
        }
        ComputedFields: never
        Insert: {
          code: string
          created_at?: string
          id?: string
          name: string
          owner_id: string
          parents_enabled?: boolean
          player_code?: string | null
          status?: Database["public"]["Enums"]["club_status"]
          status_override?: boolean
        }
        Update: {
          code?: string
          created_at?: string
          id?: string
          name?: string
          owner_id?: string
          parents_enabled?: boolean
          player_code?: string | null
          status?: Database["public"]["Enums"]["club_status"]
          status_override?: boolean
        }
        Relationships: []
      }
      coach_assistant_settings: {
        Row: {
          audio_alerts: boolean
          bench_enabled: boolean
          bench_limit_seconds: number
          enabled: boolean
          instructions_text: string | null
          notes_enabled: boolean
          rules: NonNullable<Json>
          screen_alerts: boolean
          snapshots_enabled: boolean
          team_id: string
          timers_enabled: boolean
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          audio_alerts?: boolean
          bench_enabled?: boolean
          bench_limit_seconds?: number
          enabled?: boolean
          instructions_text?: string | null
          notes_enabled?: boolean
          rules?: NonNullable<Json>
          screen_alerts?: boolean
          snapshots_enabled?: boolean
          team_id: string
          timers_enabled?: boolean
          updated_at?: string
        }
        Update: {
          audio_alerts?: boolean
          bench_enabled?: boolean
          bench_limit_seconds?: number
          enabled?: boolean
          instructions_text?: string | null
          notes_enabled?: boolean
          rules?: NonNullable<Json>
          screen_alerts?: boolean
          snapshots_enabled?: boolean
          team_id?: string
          timers_enabled?: boolean
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "coach_assistant_settings_team_id_fkey"
            columns: ["team_id"]
            isOneToOne: true
            referencedRelation: "teams"
            referencedColumns: ["id"]
          },
        ]
      }
      coach_notes: {
        Row: {
          created_at: string
          created_by: string
          game_clock_seconds: number
          id: string
          match_id: string
          quarter: number
          source: string
          text: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string
          game_clock_seconds?: number
          id?: string
          match_id: string
          quarter?: number
          source?: string
          text: string
        }
        Update: {
          created_at?: string
          created_by?: string
          game_clock_seconds?: number
          id?: string
          match_id?: string
          quarter?: number
          source?: string
          text?: string
        }
        Relationships: [
          {
            foreignKeyName: "coach_notes_match_id_fkey"
            columns: ["match_id"]
            isOneToOne: false
            referencedRelation: "matches"
            referencedColumns: ["id"]
          },
        ]
      }
      match_credits: {
        Row: {
          balance: number
          created_at: string
          environment: string
          id: string
          owner_id: string
          tier: Database["public"]["Enums"]["plan_tier"]
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          balance?: number
          created_at?: string
          environment?: string
          id?: string
          owner_id: string
          tier: Database["public"]["Enums"]["plan_tier"]
          updated_at?: string
        }
        Update: {
          balance?: number
          created_at?: string
          environment?: string
          id?: string
          owner_id?: string
          tier?: Database["public"]["Enums"]["plan_tier"]
          updated_at?: string
        }
        Relationships: []
      }
      match_entitlement_usage: {
        Row: {
          created_at: string
          match_id: string
          owner_id: string
          season_pass_id: string | null
          source: string
          tier: Database["public"]["Enums"]["plan_tier"]
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          match_id: string
          owner_id: string
          season_pass_id?: string | null
          source: string
          tier: Database["public"]["Enums"]["plan_tier"]
        }
        Update: {
          created_at?: string
          match_id?: string
          owner_id?: string
          season_pass_id?: string | null
          source?: string
          tier?: Database["public"]["Enums"]["plan_tier"]
        }
        Relationships: [
          {
            foreignKeyName: "match_entitlement_usage_match_id_fkey"
            columns: ["match_id"]
            isOneToOne: true
            referencedRelation: "matches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "match_entitlement_usage_season_pass_id_fkey"
            columns: ["season_pass_id"]
            isOneToOne: false
            referencedRelation: "season_passes"
            referencedColumns: ["id"]
          },
        ]
      }
      match_players: {
        Row: {
          id: string
          location: Database["public"]["Enums"]["player_location"]
          match_id: string
          on_field_since: string | null
          player_id: string
          pos_x: number | null
          pos_y: number | null
          position_key: string | null
          time_on_seconds: number
        }
        ComputedFields: never
        Insert: {
          id?: string
          location?: Database["public"]["Enums"]["player_location"]
          match_id: string
          on_field_since?: string | null
          player_id: string
          pos_x?: number | null
          pos_y?: number | null
          position_key?: string | null
          time_on_seconds?: number
        }
        Update: {
          id?: string
          location?: Database["public"]["Enums"]["player_location"]
          match_id?: string
          on_field_since?: string | null
          player_id?: string
          pos_x?: number | null
          pos_y?: number | null
          position_key?: string | null
          time_on_seconds?: number
        }
        Relationships: [
          {
            foreignKeyName: "match_players_match_id_fkey"
            columns: ["match_id"]
            isOneToOne: false
            referencedRelation: "matches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "match_players_player_id_fkey"
            columns: ["player_id"]
            isOneToOne: false
            referencedRelation: "players"
            referencedColumns: ["id"]
          },
        ]
      }
      match_videos: {
        Row: {
          created_at: string
          duration_seconds: number | null
          file_name: string | null
          id: string
          match_id: string
          quarter_offsets: NonNullable<Json>
          status: string
          storage_path: string
          uploaded_by: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          duration_seconds?: number | null
          file_name?: string | null
          id?: string
          match_id: string
          quarter_offsets?: NonNullable<Json>
          status?: string
          storage_path: string
          uploaded_by?: string
        }
        Update: {
          created_at?: string
          duration_seconds?: number | null
          file_name?: string | null
          id?: string
          match_id?: string
          quarter_offsets?: NonNullable<Json>
          status?: string
          storage_path?: string
          uploaded_by?: string
        }
        Relationships: [
          {
            foreignKeyName: "match_videos_match_id_fkey"
            columns: ["match_id"]
            isOneToOne: false
            referencedRelation: "matches"
            referencedColumns: ["id"]
          },
        ]
      }
      matches: {
        Row: {
          created_at: string
          current_quarter: number
          id: string
          opp_score_behinds: number
          opp_score_goals: number
          opponent: string
          played_at: string
          players_on_bench: number
          players_on_field: number
          quarter_elapsed_seconds: number
          quarter_length_seconds: number
          quarter_started_at: string | null
          status: Database["public"]["Enums"]["match_status"]
          team_id: string
          team_score_behinds: number
          team_score_goals: number
          timer_running: boolean
          venue: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          current_quarter?: number
          id?: string
          opp_score_behinds?: number
          opp_score_goals?: number
          opponent?: string
          played_at?: string
          players_on_bench?: number
          players_on_field?: number
          quarter_elapsed_seconds?: number
          quarter_length_seconds?: number
          quarter_started_at?: string | null
          status?: Database["public"]["Enums"]["match_status"]
          team_id: string
          team_score_behinds?: number
          team_score_goals?: number
          timer_running?: boolean
          venue?: string | null
        }
        Update: {
          created_at?: string
          current_quarter?: number
          id?: string
          opp_score_behinds?: number
          opp_score_goals?: number
          opponent?: string
          played_at?: string
          players_on_bench?: number
          players_on_field?: number
          quarter_elapsed_seconds?: number
          quarter_length_seconds?: number
          quarter_started_at?: string | null
          status?: Database["public"]["Enums"]["match_status"]
          team_id?: string
          team_score_behinds?: number
          team_score_goals?: number
          timer_running?: boolean
          venue?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "matches_team_id_fkey"
            columns: ["team_id"]
            isOneToOne: false
            referencedRelation: "teams"
            referencedColumns: ["id"]
          },
        ]
      }
      parent_match_scores: {
        Row: {
          id: string
          match_id: string
          opp_score_behinds: number
          opp_score_goals: number
          team_score_behinds: number
          team_score_goals: number
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          match_id: string
          opp_score_behinds?: number
          opp_score_goals?: number
          team_score_behinds?: number
          team_score_goals?: number
          updated_at?: string
          user_id: string
        }
        Update: {
          id?: string
          match_id?: string
          opp_score_behinds?: number
          opp_score_goals?: number
          team_score_behinds?: number
          team_score_goals?: number
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      payment_grants: {
        Row: {
          created_at: string
          environment: string
          kind: string
          owner_id: string
          paddle_transaction_id: string
          quantity: number
          tier: Database["public"]["Enums"]["plan_tier"]
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          environment?: string
          kind: string
          owner_id: string
          paddle_transaction_id: string
          quantity?: number
          tier: Database["public"]["Enums"]["plan_tier"]
        }
        Update: {
          created_at?: string
          environment?: string
          kind?: string
          owner_id?: string
          paddle_transaction_id?: string
          quantity?: number
          tier?: Database["public"]["Enums"]["plan_tier"]
        }
        Relationships: []
      }
      player_parents: {
        Row: {
          created_at: string
          id: string
          player_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          player_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          player_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "player_parents_player_id_fkey"
            columns: ["player_id"]
            isOneToOne: false
            referencedRelation: "players"
            referencedColumns: ["id"]
          },
        ]
      }
      players: {
        Row: {
          active: boolean
          created_at: string
          date_of_birth: string | null
          expires_at: string | null
          id: string
          jumper_number: number
          name: string
          parents_enabled: boolean | null
          player_code: string | null
          team_id: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          created_at?: string
          date_of_birth?: string | null
          expires_at?: string | null
          id?: string
          jumper_number: number
          name: string
          parents_enabled?: boolean | null
          player_code?: string | null
          team_id: string
        }
        Update: {
          active?: boolean
          created_at?: string
          date_of_birth?: string | null
          expires_at?: string | null
          id?: string
          jumper_number?: number
          name?: string
          parents_enabled?: boolean | null
          player_code?: string | null
          team_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "players_team_id_fkey"
            columns: ["team_id"]
            isOneToOne: false
            referencedRelation: "teams"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          account_type: Database["public"]["Enums"]["account_type"]
          club_id: string | null
          created_at: string
          display_name: string | null
          id: string
          onboarded: boolean
        }
        ComputedFields: never
        Insert: {
          account_type?: Database["public"]["Enums"]["account_type"]
          club_id?: string | null
          created_at?: string
          display_name?: string | null
          id: string
          onboarded?: boolean
        }
        Update: {
          account_type?: Database["public"]["Enums"]["account_type"]
          club_id?: string | null
          created_at?: string
          display_name?: string | null
          id?: string
          onboarded?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "profiles_club_id_fkey"
            columns: ["club_id"]
            isOneToOne: false
            referencedRelation: "clubs"
            referencedColumns: ["id"]
          },
        ]
      }
      rotations: {
        Row: {
          created_at: string
          from_location: Database["public"]["Enums"]["player_location"] | null
          from_position: string | null
          game_clock_seconds: number
          id: string
          match_id: string
          player_id: string
          quarter: number
          to_location: Database["public"]["Enums"]["player_location"]
          to_position: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          from_location?: Database["public"]["Enums"]["player_location"] | null
          from_position?: string | null
          game_clock_seconds?: number
          id?: string
          match_id: string
          player_id: string
          quarter?: number
          to_location: Database["public"]["Enums"]["player_location"]
          to_position?: string | null
        }
        Update: {
          created_at?: string
          from_location?: Database["public"]["Enums"]["player_location"] | null
          from_position?: string | null
          game_clock_seconds?: number
          id?: string
          match_id?: string
          player_id?: string
          quarter?: number
          to_location?: Database["public"]["Enums"]["player_location"]
          to_position?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "rotations_match_id_fkey"
            columns: ["match_id"]
            isOneToOne: false
            referencedRelation: "matches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "rotations_player_id_fkey"
            columns: ["player_id"]
            isOneToOne: false
            referencedRelation: "players"
            referencedColumns: ["id"]
          },
        ]
      }
      score_snapshots: {
        Row: {
          bench: string[]
          created_at: string
          field: NonNullable<Json>
          game_clock_seconds: number
          id: string
          kind: string
          match_id: string
          quarter: number
          side: string
        }
        ComputedFields: never
        Insert: {
          bench?: string[]
          created_at?: string
          field?: NonNullable<Json>
          game_clock_seconds?: number
          id?: string
          kind: string
          match_id: string
          quarter: number
          side: string
        }
        Update: {
          bench?: string[]
          created_at?: string
          field?: NonNullable<Json>
          game_clock_seconds?: number
          id?: string
          kind?: string
          match_id?: string
          quarter?: number
          side?: string
        }
        Relationships: [
          {
            foreignKeyName: "score_snapshots_match_id_fkey"
            columns: ["match_id"]
            isOneToOne: false
            referencedRelation: "matches"
            referencedColumns: ["id"]
          },
        ]
      }
      season_passes: {
        Row: {
          created_at: string
          ends_at: string
          environment: string
          id: string
          matches_allowed: number
          matches_used: number
          owner_id: string
          paddle_transaction_id: string | null
          starts_at: string
          tier: Database["public"]["Enums"]["plan_tier"]
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          ends_at: string
          environment?: string
          id?: string
          matches_allowed?: number
          matches_used?: number
          owner_id: string
          paddle_transaction_id?: string | null
          starts_at: string
          tier: Database["public"]["Enums"]["plan_tier"]
          updated_at?: string
        }
        Update: {
          created_at?: string
          ends_at?: string
          environment?: string
          id?: string
          matches_allowed?: number
          matches_used?: number
          owner_id?: string
          paddle_transaction_id?: string | null
          starts_at?: string
          tier?: Database["public"]["Enums"]["plan_tier"]
          updated_at?: string
        }
        Relationships: []
      }
      stat_events: {
        Row: {
          created_at: string
          created_by: string | null
          delta: number
          edited_by: string | null
          game_clock_seconds: number
          id: string
          match_id: string
          player_id: string
          quarter: number
          source: string
          stat: Database["public"]["Enums"]["stat_type"]
          updated_at: string | null
          video_id: string | null
          video_seconds: number | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          delta?: number
          edited_by?: string | null
          game_clock_seconds?: number
          id?: string
          match_id: string
          player_id: string
          quarter?: number
          source?: string
          stat: Database["public"]["Enums"]["stat_type"]
          updated_at?: string | null
          video_id?: string | null
          video_seconds?: number | null
        }
        Update: {
          created_at?: string
          created_by?: string | null
          delta?: number
          edited_by?: string | null
          game_clock_seconds?: number
          id?: string
          match_id?: string
          player_id?: string
          quarter?: number
          source?: string
          stat?: Database["public"]["Enums"]["stat_type"]
          updated_at?: string | null
          video_id?: string | null
          video_seconds?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "stat_events_match_id_fkey"
            columns: ["match_id"]
            isOneToOne: false
            referencedRelation: "matches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "stat_events_player_id_fkey"
            columns: ["player_id"]
            isOneToOne: false
            referencedRelation: "players"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "stat_events_video_id_fkey"
            columns: ["video_id"]
            isOneToOne: false
            referencedRelation: "match_videos"
            referencedColumns: ["id"]
          },
        ]
      }
      subscriptions: {
        Row: {
          cancel_at_period_end: boolean | null
          created_at: string | null
          current_period_end: string | null
          current_period_start: string | null
          data_retention_until: string | null
          environment: string
          id: string
          paddle_customer_id: string
          paddle_subscription_id: string
          past_due_since: string | null
          price_id: string
          product_id: string
          scheduled_change_action: string | null
          scheduled_change_at: string | null
          scheduled_change_price_id: string | null
          status: string
          updated_at: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          cancel_at_period_end?: boolean | null
          created_at?: string | null
          current_period_end?: string | null
          current_period_start?: string | null
          data_retention_until?: string | null
          environment?: string
          id?: string
          paddle_customer_id: string
          paddle_subscription_id: string
          past_due_since?: string | null
          price_id: string
          product_id: string
          scheduled_change_action?: string | null
          scheduled_change_at?: string | null
          scheduled_change_price_id?: string | null
          status?: string
          updated_at?: string | null
          user_id: string
        }
        Update: {
          cancel_at_period_end?: boolean | null
          created_at?: string | null
          current_period_end?: string | null
          current_period_start?: string | null
          data_retention_until?: string | null
          environment?: string
          id?: string
          paddle_customer_id?: string
          paddle_subscription_id?: string
          past_due_since?: string | null
          price_id?: string
          product_id?: string
          scheduled_change_action?: string | null
          scheduled_change_at?: string | null
          scheduled_change_price_id?: string | null
          status?: string
          updated_at?: string | null
          user_id?: string
        }
        Relationships: []
      }
      team_assignments: {
        Row: {
          created_at: string
          id: string
          role: string
          team_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          role: string
          team_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          role?: string
          team_id?: string
          user_id?: string
        }
        Relationships: []
      }
      teams: {
        Row: {
          age_group: string | null
          club_id: string | null
          colour: string | null
          created_at: string
          gender: string | null
          id: string
          name: string
          owner_id: string
        }
        ComputedFields: never
        Insert: {
          age_group?: string | null
          club_id?: string | null
          colour?: string | null
          created_at?: string
          gender?: string | null
          id?: string
          name: string
          owner_id: string
        }
        Update: {
          age_group?: string | null
          club_id?: string | null
          colour?: string | null
          created_at?: string
          gender?: string | null
          id?: string
          name?: string
          owner_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "teams_club_id_fkey"
            columns: ["club_id"]
            isOneToOne: false
            referencedRelation: "clubs"
            referencedColumns: ["id"]
          },
        ]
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
      can_access_team: { Args: { _team_id: string }; Returns: boolean }
      can_manage_team: { Args: { _team_id: string }; Returns: boolean }
      club_code_taken: { Args: { _code: string }; Returns: boolean }
      consume_match_entitlement: {
        Args: { _env?: string; _match_id: string }
        Returns: string
      }
      current_plan_tier: {
        Args: { _env?: string; _user: string }
        Returns: Database["public"]["Enums"]["plan_tier"]
      }
      current_tier: {
        Args: { check_env?: string; user_uuid: string }
        Returns: string
      }
      find_club_by_player_code: { Args: { _code: string }; Returns: string }
      gen_short_code: { Args: { _len?: number }; Returns: string }
      get_club_codes: {
        Args: { _club_id: string }
        Returns: {
          code: string
          player_code: string
        }[]
      }
      grant_match_purchase: {
        Args: {
          _env: string
          _kind: string
          _owner: string
          _quantity: number
          _season_start?: string
          _tier: Database["public"]["Enums"]["plan_tier"]
          _transaction_id: string
        }
        Returns: string
      }
      has_active_subscription: {
        Args: { check_env?: string; user_uuid: string }
        Returns: boolean
      }
      has_club_role: {
        Args: {
          _club_id: string
          _role: Database["public"]["Enums"]["club_role"]
          _user_id: string
        }
        Returns: boolean
      }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      is_club_admin: {
        Args: { _club_id: string; _user_id: string }
        Returns: boolean
      }
      is_club_member: {
        Args: { _club_id: string; _user_id: string }
        Returns: boolean
      }
      is_in_export_grace: {
        Args: { check_env?: string; user_uuid: string }
        Returns: boolean
      }
      is_parent_account: { Args: { _user_id: string }; Returns: boolean }
      is_player_parent: {
        Args: { _player_id: string; _user_id: string }
        Returns: boolean
      }
      is_team_member: {
        Args: { _team_id: string; _user_id: string }
        Returns: boolean
      }
      join_club_by_code: { Args: { _code: string }; Returns: string }
      link_parent_by_codes: {
        Args: { _club_player_code: string; _player_code: string }
        Returns: string
      }
      matches_remaining: {
        Args: { _env?: string; _user: string }
        Returns: number
      }
      sync_club_status_for_owner: {
        Args: { _env: string; _owner: string }
        Returns: undefined
      }
      team_is_limited: { Args: { _team_id: string }; Returns: boolean }
      user_parent_player_ids: { Args: { _user_id: string }; Returns: string[] }
    }
    Enums: {
      account_type: "individual" | "club"
      app_role: "admin" | "coach" | "manager"
      club_role: "admin" | "coach" | "team_manager" | "member"
      club_status: "limited" | "full"
      match_status: "setup" | "in_progress" | "completed"
      plan_tier: "pro" | "club_small" | "club_medium" | "club_large"
      player_location: "field" | "bench" | "out"
      stat_type:
        | "kick"
        | "handball"
        | "mark"
        | "tackle"
        | "goal"
        | "behind"
        | "possession"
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
      account_type: ["individual", "club"],
      app_role: ["admin", "coach", "manager"],
      club_role: ["admin", "coach", "team_manager", "member"],
      club_status: ["limited", "full"],
      match_status: ["setup", "in_progress", "completed"],
      plan_tier: ["pro", "club_small", "club_medium", "club_large"],
      player_location: ["field", "bench", "out"],
      stat_type: [
        "kick",
        "handball",
        "mark",
        "tackle",
        "goal",
        "behind",
        "possession",
      ],
    },
  },
} as const
