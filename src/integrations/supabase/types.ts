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
    PostgrestVersion: "14.1"
  }
  public: {
    Tables: {
      account_shares: {
        Row: {
          account_id: string
          account_name: string
          created_at: string
          id: string
          owner_id: string
          permission: string
          shared_with_email: string
          shared_with_user_id: string | null
          status: string
        }
        Insert: {
          account_id: string
          account_name?: string
          created_at?: string
          id?: string
          owner_id: string
          permission?: string
          shared_with_email: string
          shared_with_user_id?: string | null
          status?: string
        }
        Update: {
          account_id?: string
          account_name?: string
          created_at?: string
          id?: string
          owner_id?: string
          permission?: string
          shared_with_email?: string
          shared_with_user_id?: string | null
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "account_shares_account_id_fkey"
            columns: ["account_id"]
            isOneToOne: false
            referencedRelation: "trading_accounts"
            referencedColumns: ["id"]
          },
        ]
      }
      admin_add_user_reasons: {
        Row: {
          created_at: string
          created_by: string
          id: string
          reason: string
        }
        Insert: {
          created_at?: string
          created_by: string
          id?: string
          reason?: string
        }
        Update: {
          created_at?: string
          created_by?: string
          id?: string
          reason?: string
        }
        Relationships: []
      }
      admin_ai_tones: {
        Row: {
          created_at: string
          created_by: string
          icon: string
          id: string
          name: string
          sort_order: number
        }
        Insert: {
          created_at?: string
          created_by: string
          icon?: string
          id?: string
          name: string
          sort_order?: number
        }
        Update: {
          created_at?: string
          created_by?: string
          icon?: string
          id?: string
          name?: string
          sort_order?: number
        }
        Relationships: []
      }
      admin_blogs: {
        Row: {
          category: string
          content: string
          created_at: string
          created_by: string
          icon: string
          id: string
          locked: boolean
          sort_order: number
          status: string
          title: string
          updated_at: string
        }
        Insert: {
          category?: string
          content?: string
          created_at?: string
          created_by: string
          icon?: string
          id?: string
          locked?: boolean
          sort_order?: number
          status?: string
          title?: string
          updated_at?: string
        }
        Update: {
          category?: string
          content?: string
          created_at?: string
          created_by?: string
          icon?: string
          id?: string
          locked?: boolean
          sort_order?: number
          status?: string
          title?: string
          updated_at?: string
        }
        Relationships: []
      }
      admin_business_expense_categories: {
        Row: {
          created_at: string
          created_by: string
          icon: string
          id: string
          name: string
          sort_order: number
        }
        Insert: {
          created_at?: string
          created_by: string
          icon?: string
          id?: string
          name?: string
          sort_order?: number
        }
        Update: {
          created_at?: string
          created_by?: string
          icon?: string
          id?: string
          name?: string
          sort_order?: number
        }
        Relationships: []
      }
      admin_business_expenses: {
        Row: {
          amount: number
          category: string
          created_at: string
          created_by: string
          currency: string
          expense_date: string
          frequency: string
          icon: string
          id: string
          invoice_number: string
          is_recurring: boolean
          kaleid_confirmed: boolean
          kaleid_confirmed_at: string | null
          locked: boolean
          name: string
          notes: string
          receipt_number: string
          receipt_url: string
          updated_at: string
        }
        Insert: {
          amount?: number
          category?: string
          created_at?: string
          created_by: string
          currency?: string
          expense_date?: string
          frequency?: string
          icon?: string
          id?: string
          invoice_number?: string
          is_recurring?: boolean
          kaleid_confirmed?: boolean
          kaleid_confirmed_at?: string | null
          locked?: boolean
          name?: string
          notes?: string
          receipt_number?: string
          receipt_url?: string
          updated_at?: string
        }
        Update: {
          amount?: number
          category?: string
          created_at?: string
          created_by?: string
          currency?: string
          expense_date?: string
          frequency?: string
          icon?: string
          id?: string
          invoice_number?: string
          is_recurring?: boolean
          kaleid_confirmed?: boolean
          kaleid_confirmed_at?: string | null
          locked?: boolean
          name?: string
          notes?: string
          receipt_number?: string
          receipt_url?: string
          updated_at?: string
        }
        Relationships: []
      }
      admin_business_goal_categories: {
        Row: {
          color: string
          created_at: string
          created_by: string
          icon: string
          id: string
          name: string
          sort_order: number
        }
        Insert: {
          color?: string
          created_at?: string
          created_by: string
          icon?: string
          id?: string
          name?: string
          sort_order?: number
        }
        Update: {
          color?: string
          created_at?: string
          created_by?: string
          icon?: string
          id?: string
          name?: string
          sort_order?: number
        }
        Relationships: []
      }
      admin_business_goals: {
        Row: {
          category_id: string | null
          completed_at: string | null
          created_at: string
          created_by: string
          description: string
          icon: string
          id: string
          locked: boolean
          priority: string
          progress: number
          sort_order: number
          status: string
          target_date: string | null
          title: string
          updated_at: string
        }
        Insert: {
          category_id?: string | null
          completed_at?: string | null
          created_at?: string
          created_by: string
          description?: string
          icon?: string
          id?: string
          locked?: boolean
          priority?: string
          progress?: number
          sort_order?: number
          status?: string
          target_date?: string | null
          title?: string
          updated_at?: string
        }
        Update: {
          category_id?: string | null
          completed_at?: string | null
          created_at?: string
          created_by?: string
          description?: string
          icon?: string
          id?: string
          locked?: boolean
          priority?: string
          progress?: number
          sort_order?: number
          status?: string
          target_date?: string | null
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "admin_business_goals_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "admin_business_goal_categories"
            referencedColumns: ["id"]
          },
        ]
      }
      admin_campaign_categories: {
        Row: {
          created_at: string
          created_by: string
          icon: string
          id: string
          name: string
          sort_order: number
        }
        Insert: {
          created_at?: string
          created_by: string
          icon?: string
          id?: string
          name?: string
          sort_order?: number
        }
        Update: {
          created_at?: string
          created_by?: string
          icon?: string
          id?: string
          name?: string
          sort_order?: number
        }
        Relationships: []
      }
      admin_campaigns: {
        Row: {
          category_id: string | null
          created_at: string
          created_by: string
          description: string
          flow_type: string
          icon: string
          id: string
          is_active: boolean
          locked: boolean
          name: string
          status: string
          steps: Json
          updated_at: string
        }
        Insert: {
          category_id?: string | null
          created_at?: string
          created_by: string
          description?: string
          flow_type?: string
          icon?: string
          id?: string
          is_active?: boolean
          locked?: boolean
          name?: string
          status?: string
          steps?: Json
          updated_at?: string
        }
        Update: {
          category_id?: string | null
          created_at?: string
          created_by?: string
          description?: string
          flow_type?: string
          icon?: string
          id?: string
          is_active?: boolean
          locked?: boolean
          name?: string
          status?: string
          steps?: Json
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "admin_campaigns_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "admin_campaign_categories"
            referencedColumns: ["id"]
          },
        ]
      }
      admin_contact_activities: {
        Row: {
          activity_type: string
          body: string
          contact_id: string
          created_at: string
          created_by: string
          id: string
          metadata: Json
          subject: string
        }
        Insert: {
          activity_type?: string
          body?: string
          contact_id: string
          created_at?: string
          created_by: string
          id?: string
          metadata?: Json
          subject?: string
        }
        Update: {
          activity_type?: string
          body?: string
          contact_id?: string
          created_at?: string
          created_by?: string
          id?: string
          metadata?: Json
          subject?: string
        }
        Relationships: [
          {
            foreignKeyName: "admin_contact_activities_contact_id_fkey"
            columns: ["contact_id"]
            isOneToOne: false
            referencedRelation: "admin_contacts"
            referencedColumns: ["id"]
          },
        ]
      }
      admin_contact_categories: {
        Row: {
          color: string
          created_at: string
          created_by: string
          icon: string
          id: string
          name: string
          sort_order: number
        }
        Insert: {
          color?: string
          created_at?: string
          created_by: string
          icon?: string
          id?: string
          name?: string
          sort_order?: number
        }
        Update: {
          color?: string
          created_at?: string
          created_by?: string
          icon?: string
          id?: string
          name?: string
          sort_order?: number
        }
        Relationships: []
      }
      admin_contacts: {
        Row: {
          avatar_color: string
          business_name: string
          categories: Json
          created_at: string
          created_by: string
          email: string
          first_name: string
          id: string
          last_name: string
          locked: boolean
          notes: string
          phone: string
          updated_at: string
          website: string
        }
        Insert: {
          avatar_color?: string
          business_name?: string
          categories?: Json
          created_at?: string
          created_by: string
          email?: string
          first_name?: string
          id?: string
          last_name?: string
          locked?: boolean
          notes?: string
          phone?: string
          updated_at?: string
          website?: string
        }
        Update: {
          avatar_color?: string
          business_name?: string
          categories?: Json
          created_at?: string
          created_by?: string
          email?: string
          first_name?: string
          id?: string
          last_name?: string
          locked?: boolean
          notes?: string
          phone?: string
          updated_at?: string
          website?: string
        }
        Relationships: []
      }
      admin_dev_categories: {
        Row: {
          created_at: string
          created_by: string
          icon: string
          id: string
          name: string
          sort_order: number
        }
        Insert: {
          created_at?: string
          created_by: string
          icon?: string
          id?: string
          name?: string
          sort_order?: number
        }
        Update: {
          created_at?: string
          created_by?: string
          icon?: string
          id?: string
          name?: string
          sort_order?: number
        }
        Relationships: []
      }
      admin_dev_expenses: {
        Row: {
          amount: number
          category: string
          created_at: string
          created_by: string
          currency: string
          expense_date: string
          frequency: string
          icon: string
          id: string
          invoice_number: string
          is_recurring: boolean
          kaleid_confirmed: boolean
          kaleid_confirmed_at: string | null
          locked: boolean
          name: string
          notes: string
          receipt_number: string
          receipt_url: string
          updated_at: string
        }
        Insert: {
          amount?: number
          category?: string
          created_at?: string
          created_by: string
          currency?: string
          expense_date?: string
          frequency?: string
          icon?: string
          id?: string
          invoice_number?: string
          is_recurring?: boolean
          kaleid_confirmed?: boolean
          kaleid_confirmed_at?: string | null
          locked?: boolean
          name?: string
          notes?: string
          receipt_number?: string
          receipt_url?: string
          updated_at?: string
        }
        Update: {
          amount?: number
          category?: string
          created_at?: string
          created_by?: string
          currency?: string
          expense_date?: string
          frequency?: string
          icon?: string
          id?: string
          invoice_number?: string
          is_recurring?: boolean
          kaleid_confirmed?: boolean
          kaleid_confirmed_at?: string | null
          locked?: boolean
          name?: string
          notes?: string
          receipt_number?: string
          receipt_url?: string
          updated_at?: string
        }
        Relationships: []
      }
      admin_email_ctas: {
        Row: {
          background_color: string
          button_border_radius: string
          button_color: string
          button_text: string
          button_text_color: string
          button_url: string
          created_at: string
          created_by: string
          cta_type: string
          headline: string
          id: string
          locked: boolean
          name: string
          sort_order: number
          subtitle: string
          updated_at: string
        }
        Insert: {
          background_color?: string
          button_border_radius?: string
          button_color?: string
          button_text?: string
          button_text_color?: string
          button_url?: string
          created_at?: string
          created_by: string
          cta_type?: string
          headline?: string
          id?: string
          locked?: boolean
          name?: string
          sort_order?: number
          subtitle?: string
          updated_at?: string
        }
        Update: {
          background_color?: string
          button_border_radius?: string
          button_color?: string
          button_text?: string
          button_text_color?: string
          button_url?: string
          created_at?: string
          created_by?: string
          cta_type?: string
          headline?: string
          id?: string
          locked?: boolean
          name?: string
          sort_order?: number
          subtitle?: string
          updated_at?: string
        }
        Relationships: []
      }
      admin_events: {
        Row: {
          category: string
          color: string
          created_at: string
          created_by: string
          description: string
          end_date: string | null
          event_date: string
          icon: string
          id: string
          is_recurring: boolean
          recurrence_frequency: string
          reminder_days: Json | null
          reminder_days_before: number
          title: string
          updated_at: string
        }
        Insert: {
          category?: string
          color?: string
          created_at?: string
          created_by: string
          description?: string
          end_date?: string | null
          event_date?: string
          icon?: string
          id?: string
          is_recurring?: boolean
          recurrence_frequency?: string
          reminder_days?: Json | null
          reminder_days_before?: number
          title?: string
          updated_at?: string
        }
        Update: {
          category?: string
          color?: string
          created_at?: string
          created_by?: string
          description?: string
          end_date?: string | null
          event_date?: string
          icon?: string
          id?: string
          is_recurring?: boolean
          recurrence_frequency?: string
          reminder_days?: Json | null
          reminder_days_before?: number
          title?: string
          updated_at?: string
        }
        Relationships: []
      }
      admin_expenses: {
        Row: {
          amount: number
          category: string
          created_at: string
          created_by: string
          currency: string
          document_urls: Json
          frequency: string
          icon: string
          id: string
          is_paid: boolean
          is_recurring: boolean
          kaleid_confirmed: boolean
          kaleid_confirmed_at: string | null
          locked: boolean
          name: string
          next_payment_date: string
          notes: string
          updated_at: string
        }
        Insert: {
          amount?: number
          category?: string
          created_at?: string
          created_by: string
          currency?: string
          document_urls?: Json
          frequency?: string
          icon?: string
          id?: string
          is_paid?: boolean
          is_recurring?: boolean
          kaleid_confirmed?: boolean
          kaleid_confirmed_at?: string | null
          locked?: boolean
          name?: string
          next_payment_date?: string
          notes?: string
          updated_at?: string
        }
        Update: {
          amount?: number
          category?: string
          created_at?: string
          created_by?: string
          currency?: string
          document_urls?: Json
          frequency?: string
          icon?: string
          id?: string
          is_paid?: boolean
          is_recurring?: boolean
          kaleid_confirmed?: boolean
          kaleid_confirmed_at?: string | null
          locked?: boolean
          name?: string
          next_payment_date?: string
          notes?: string
          updated_at?: string
        }
        Relationships: []
      }
      admin_feature_rules: {
        Row: {
          created_at: string
          created_by: string
          feature_id: string
          id: string
          notes: string
          notify_days_before_deadline: number
          notify_days_before_start: number
          notify_on_overdue: boolean
          start_work_date: string | null
          target_complete_date: string | null
          updated_at: string
        }
        Insert: {
          created_at?: string
          created_by: string
          feature_id: string
          id?: string
          notes?: string
          notify_days_before_deadline?: number
          notify_days_before_start?: number
          notify_on_overdue?: boolean
          start_work_date?: string | null
          target_complete_date?: string | null
          updated_at?: string
        }
        Update: {
          created_at?: string
          created_by?: string
          feature_id?: string
          id?: string
          notes?: string
          notify_days_before_deadline?: number
          notify_days_before_start?: number
          notify_on_overdue?: boolean
          start_work_date?: string | null
          target_complete_date?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "admin_feature_rules_feature_id_fkey"
            columns: ["feature_id"]
            isOneToOne: false
            referencedRelation: "coming_soon_features"
            referencedColumns: ["id"]
          },
        ]
      }
      admin_future_purchase_categories: {
        Row: {
          created_at: string
          created_by: string
          icon: string
          id: string
          name: string
          sort_order: number
        }
        Insert: {
          created_at?: string
          created_by: string
          icon?: string
          id?: string
          name?: string
          sort_order?: number
        }
        Update: {
          created_at?: string
          created_by?: string
          icon?: string
          id?: string
          name?: string
          sort_order?: number
        }
        Relationships: []
      }
      admin_future_purchases: {
        Row: {
          amount: number
          category: string
          created_at: string
          created_by: string
          currency: string
          frequency: string
          icon: string
          id: string
          invoice_number: string
          is_recurring: boolean
          kaleid_confirmed: boolean
          kaleid_confirmed_at: string | null
          locked: boolean
          name: string
          notes: string
          priority: string
          purchase_date: string
          receipt_number: string
          receipt_url: string
          status: string
          synced_to_budget: boolean
          updated_at: string
        }
        Insert: {
          amount?: number
          category?: string
          created_at?: string
          created_by: string
          currency?: string
          frequency?: string
          icon?: string
          id?: string
          invoice_number?: string
          is_recurring?: boolean
          kaleid_confirmed?: boolean
          kaleid_confirmed_at?: string | null
          locked?: boolean
          name?: string
          notes?: string
          priority?: string
          purchase_date?: string
          receipt_number?: string
          receipt_url?: string
          status?: string
          synced_to_budget?: boolean
          updated_at?: string
        }
        Update: {
          amount?: number
          category?: string
          created_at?: string
          created_by?: string
          currency?: string
          frequency?: string
          icon?: string
          id?: string
          invoice_number?: string
          is_recurring?: boolean
          kaleid_confirmed?: boolean
          kaleid_confirmed_at?: string | null
          locked?: boolean
          name?: string
          notes?: string
          priority?: string
          purchase_date?: string
          receipt_number?: string
          receipt_url?: string
          status?: string
          synced_to_budget?: boolean
          updated_at?: string
        }
        Relationships: []
      }
      admin_income: {
        Row: {
          amount: number
          confirmed: boolean
          created_at: string
          created_by: string
          currency: string
          description: string
          id: string
          locked: boolean
          received_at: string
          source: string
        }
        Insert: {
          amount?: number
          confirmed?: boolean
          created_at?: string
          created_by: string
          currency?: string
          description?: string
          id?: string
          locked?: boolean
          received_at?: string
          source?: string
        }
        Update: {
          amount?: number
          confirmed?: boolean
          created_at?: string
          created_by?: string
          currency?: string
          description?: string
          id?: string
          locked?: boolean
          received_at?: string
          source?: string
        }
        Relationships: []
      }
      admin_manual_users: {
        Row: {
          added_by: string
          assigned_tier: string | null
          created_at: string
          email: string
          first_name: string
          id: string
          invited: boolean
          last_name: string
          phone: string
          reason: string
          trial_end_date: string | null
        }
        Insert: {
          added_by: string
          assigned_tier?: string | null
          created_at?: string
          email: string
          first_name?: string
          id?: string
          invited?: boolean
          last_name?: string
          phone?: string
          reason?: string
          trial_end_date?: string | null
        }
        Update: {
          added_by?: string
          assigned_tier?: string | null
          created_at?: string
          email?: string
          first_name?: string
          id?: string
          invited?: boolean
          last_name?: string
          phone?: string
          reason?: string
          trial_end_date?: string | null
        }
        Relationships: []
      }
      admin_marketing_categories: {
        Row: {
          created_at: string
          created_by: string
          icon: string
          id: string
          name: string
          sort_order: number
        }
        Insert: {
          created_at?: string
          created_by: string
          icon?: string
          id?: string
          name?: string
          sort_order?: number
        }
        Update: {
          created_at?: string
          created_by?: string
          icon?: string
          id?: string
          name?: string
          sort_order?: number
        }
        Relationships: []
      }
      admin_marketing_expenses: {
        Row: {
          amount: number
          category: string
          contact_campaign_id: string | null
          created_at: string
          created_by: string
          currency: string
          expense_date: string
          frequency: string
          icon: string
          id: string
          invoice_number: string
          is_recurring: boolean
          kaleid_confirmed: boolean
          kaleid_confirmed_at: string | null
          locked: boolean
          name: string
          notes: string
          receipt_number: string
          receipt_url: string
          updated_at: string
        }
        Insert: {
          amount?: number
          category?: string
          contact_campaign_id?: string | null
          created_at?: string
          created_by: string
          currency?: string
          expense_date?: string
          frequency?: string
          icon?: string
          id?: string
          invoice_number?: string
          is_recurring?: boolean
          kaleid_confirmed?: boolean
          kaleid_confirmed_at?: string | null
          locked?: boolean
          name?: string
          notes?: string
          receipt_number?: string
          receipt_url?: string
          updated_at?: string
        }
        Update: {
          amount?: number
          category?: string
          contact_campaign_id?: string | null
          created_at?: string
          created_by?: string
          currency?: string
          expense_date?: string
          frequency?: string
          icon?: string
          id?: string
          invoice_number?: string
          is_recurring?: boolean
          kaleid_confirmed?: boolean
          kaleid_confirmed_at?: string | null
          locked?: boolean
          name?: string
          notes?: string
          receipt_number?: string
          receipt_url?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "admin_marketing_expenses_contact_campaign_id_fkey"
            columns: ["contact_campaign_id"]
            isOneToOne: false
            referencedRelation: "marketing_contact_campaigns"
            referencedColumns: ["id"]
          },
        ]
      }
      admin_message_recipients: {
        Row: {
          created_at: string
          id: string
          is_read: boolean
          message_id: string
          read_at: string | null
          user_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          is_read?: boolean
          message_id: string
          read_at?: string | null
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          is_read?: boolean
          message_id?: string
          read_at?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "admin_message_recipients_message_id_fkey"
            columns: ["message_id"]
            isOneToOne: false
            referencedRelation: "admin_messages"
            referencedColumns: ["id"]
          },
        ]
      }
      admin_message_replies: {
        Row: {
          body: string
          created_at: string
          id: string
          is_admin: boolean
          message_id: string
          sender_id: string
        }
        Insert: {
          body?: string
          created_at?: string
          id?: string
          is_admin?: boolean
          message_id: string
          sender_id: string
        }
        Update: {
          body?: string
          created_at?: string
          id?: string
          is_admin?: boolean
          message_id?: string
          sender_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "admin_message_replies_message_id_fkey"
            columns: ["message_id"]
            isOneToOne: false
            referencedRelation: "admin_messages"
            referencedColumns: ["id"]
          },
        ]
      }
      admin_messages: {
        Row: {
          body: string
          created_at: string
          id: string
          is_bulk: boolean
          sender_id: string
          subject: string
        }
        Insert: {
          body?: string
          created_at?: string
          id?: string
          is_bulk?: boolean
          sender_id: string
          subject?: string
        }
        Update: {
          body?: string
          created_at?: string
          id?: string
          is_bulk?: boolean
          sender_id?: string
          subject?: string
        }
        Relationships: []
      }
      admin_payments: {
        Row: {
          amount: number
          confirmed: boolean
          created_at: string
          created_by: string
          currency: string
          description: string
          expense_id: string | null
          id: string
          invoice_number: string
          kaleid_confirmed: boolean
          kaleid_confirmed_at: string | null
          locked: boolean
          paid_at: string
          payment_type: string
          receipt_number: string
          receipt_url: string
        }
        Insert: {
          amount?: number
          confirmed?: boolean
          created_at?: string
          created_by: string
          currency?: string
          description?: string
          expense_id?: string | null
          id?: string
          invoice_number?: string
          kaleid_confirmed?: boolean
          kaleid_confirmed_at?: string | null
          locked?: boolean
          paid_at?: string
          payment_type?: string
          receipt_number?: string
          receipt_url?: string
        }
        Update: {
          amount?: number
          confirmed?: boolean
          created_at?: string
          created_by?: string
          currency?: string
          description?: string
          expense_id?: string | null
          id?: string
          invoice_number?: string
          kaleid_confirmed?: boolean
          kaleid_confirmed_at?: string | null
          locked?: boolean
          paid_at?: string
          payment_type?: string
          receipt_number?: string
          receipt_url?: string
        }
        Relationships: [
          {
            foreignKeyName: "admin_payments_expense_id_fkey"
            columns: ["expense_id"]
            isOneToOne: false
            referencedRelation: "admin_expenses"
            referencedColumns: ["id"]
          },
        ]
      }
      admin_paypal_balance: {
        Row: {
          balance: number
          created_at: string
          currency: string
          id: string
          updated_at: string
          updated_by: string
        }
        Insert: {
          balance?: number
          created_at?: string
          currency?: string
          id?: string
          updated_at?: string
          updated_by: string
        }
        Update: {
          balance?: number
          created_at?: string
          currency?: string
          id?: string
          updated_at?: string
          updated_by?: string
        }
        Relationships: []
      }
      admin_sla_rules: {
        Row: {
          category: string
          created_at: string
          created_by: string
          id: string
          notify_on_breach: boolean
          priority_boost_hours: number
          resolution_hours: number
          response_hours: number
          updated_at: string
        }
        Insert: {
          category: string
          created_at?: string
          created_by: string
          id?: string
          notify_on_breach?: boolean
          priority_boost_hours?: number
          resolution_hours?: number
          response_hours?: number
          updated_at?: string
        }
        Update: {
          category?: string
          created_at?: string
          created_by?: string
          id?: string
          notify_on_breach?: boolean
          priority_boost_hours?: number
          resolution_hours?: number
          response_hours?: number
          updated_at?: string
        }
        Relationships: []
      }
      admin_submission_replies: {
        Row: {
          created_at: string
          id: string
          is_admin: boolean
          message: string
          submission_id: string
          user_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          is_admin?: boolean
          message?: string
          submission_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          is_admin?: boolean
          message?: string
          submission_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "admin_submission_replies_submission_id_fkey"
            columns: ["submission_id"]
            isOneToOne: false
            referencedRelation: "contact_admin_submissions"
            referencedColumns: ["id"]
          },
        ]
      }
      admin_survey_questions: {
        Row: {
          created_at: string
          id: string
          options: Json
          question: string
          question_type: string
          required: boolean
          sort_order: number
          survey_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          options?: Json
          question?: string
          question_type?: string
          required?: boolean
          sort_order?: number
          survey_id: string
        }
        Update: {
          created_at?: string
          id?: string
          options?: Json
          question?: string
          question_type?: string
          required?: boolean
          sort_order?: number
          survey_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "admin_survey_questions_survey_id_fkey"
            columns: ["survey_id"]
            isOneToOne: false
            referencedRelation: "admin_surveys"
            referencedColumns: ["id"]
          },
        ]
      }
      admin_survey_responses: {
        Row: {
          answers: Json
          created_at: string
          id: string
          respondent_email: string
          respondent_user_id: string | null
          survey_id: string
        }
        Insert: {
          answers?: Json
          created_at?: string
          id?: string
          respondent_email?: string
          respondent_user_id?: string | null
          survey_id: string
        }
        Update: {
          answers?: Json
          created_at?: string
          id?: string
          respondent_email?: string
          respondent_user_id?: string | null
          survey_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "admin_survey_responses_survey_id_fkey"
            columns: ["survey_id"]
            isOneToOne: false
            referencedRelation: "admin_surveys"
            referencedColumns: ["id"]
          },
        ]
      }
      admin_surveys: {
        Row: {
          created_at: string
          created_by: string
          description: string
          id: string
          is_active: boolean
          locked: boolean
          sort_order: number
          title: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          created_by: string
          description?: string
          id?: string
          is_active?: boolean
          locked?: boolean
          sort_order?: number
          title?: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          created_by?: string
          description?: string
          id?: string
          is_active?: boolean
          locked?: boolean
          sort_order?: number
          title?: string
          updated_at?: string
        }
        Relationships: []
      }
      admin_task_automations: {
        Row: {
          category: string
          created_at: string
          created_by: string
          description: string
          frequency: string
          id: string
          is_active: boolean
          last_run_at: string | null
          name: string
          next_run_at: string | null
          prompt: string
          updated_at: string
        }
        Insert: {
          category?: string
          created_at?: string
          created_by: string
          description?: string
          frequency?: string
          id?: string
          is_active?: boolean
          last_run_at?: string | null
          name?: string
          next_run_at?: string | null
          prompt?: string
          updated_at?: string
        }
        Update: {
          category?: string
          created_at?: string
          created_by?: string
          description?: string
          frequency?: string
          id?: string
          is_active?: boolean
          last_run_at?: string | null
          name?: string
          next_run_at?: string | null
          prompt?: string
          updated_at?: string
        }
        Relationships: []
      }
      admin_tasks: {
        Row: {
          automation_prompt: string
          category: string
          completed_at: string | null
          created_at: string
          created_by: string
          description: string
          due_date: string | null
          id: string
          is_automated: boolean
          is_recurring: boolean
          parent_task_id: string | null
          priority: string
          recurrence_frequency: string
          recurrence_next_date: string | null
          sort_order: number
          status: string
          title: string
          updated_at: string
        }
        Insert: {
          automation_prompt?: string
          category?: string
          completed_at?: string | null
          created_at?: string
          created_by: string
          description?: string
          due_date?: string | null
          id?: string
          is_automated?: boolean
          is_recurring?: boolean
          parent_task_id?: string | null
          priority?: string
          recurrence_frequency?: string
          recurrence_next_date?: string | null
          sort_order?: number
          status?: string
          title?: string
          updated_at?: string
        }
        Update: {
          automation_prompt?: string
          category?: string
          completed_at?: string | null
          created_at?: string
          created_by?: string
          description?: string
          due_date?: string | null
          id?: string
          is_automated?: boolean
          is_recurring?: boolean
          parent_task_id?: string | null
          priority?: string
          recurrence_frequency?: string
          recurrence_next_date?: string | null
          sort_order?: number
          status?: string
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "admin_tasks_parent_task_id_fkey"
            columns: ["parent_task_id"]
            isOneToOne: false
            referencedRelation: "admin_tasks"
            referencedColumns: ["id"]
          },
        ]
      }
      admin_videos: {
        Row: {
          category: string
          created_at: string
          created_by: string
          description: string
          file_name: string
          file_path: string
          file_size: number
          id: string
          locked: boolean
          mime_type: string
          title: string
          updated_at: string
        }
        Insert: {
          category?: string
          created_at?: string
          created_by: string
          description?: string
          file_name?: string
          file_path?: string
          file_size?: number
          id?: string
          locked?: boolean
          mime_type?: string
          title?: string
          updated_at?: string
        }
        Update: {
          category?: string
          created_at?: string
          created_by?: string
          description?: string
          file_name?: string
          file_path?: string
          file_size?: number
          id?: string
          locked?: boolean
          mime_type?: string
          title?: string
          updated_at?: string
        }
        Relationships: []
      }
      admin_written_processes: {
        Row: {
          category: string
          content: string
          created_at: string
          created_by: string
          icon: string
          id: string
          locked: boolean
          sort_order: number
          title: string
          updated_at: string
        }
        Insert: {
          category?: string
          content?: string
          created_at?: string
          created_by: string
          icon?: string
          id?: string
          locked?: boolean
          sort_order?: number
          title?: string
          updated_at?: string
        }
        Update: {
          category?: string
          content?: string
          created_at?: string
          created_by?: string
          icon?: string
          id?: string
          locked?: boolean
          sort_order?: number
          title?: string
          updated_at?: string
        }
        Relationships: []
      }
      app_settings: {
        Row: {
          created_at: string
          id: string
          is_public: boolean
          key: string
          value: string
        }
        Insert: {
          created_at?: string
          id?: string
          is_public?: boolean
          key: string
          value: string
        }
        Update: {
          created_at?: string
          id?: string
          is_public?: boolean
          key?: string
          value?: string
        }
        Relationships: []
      }
      asset_records: {
        Row: {
          account_id: string | null
          asset_type: string
          created_at: string
          current_price: string
          current_value_dollar: number
          custom_type_name: string
          id: string
          percent_change: number
          purchase_currency: string
          purchase_date: string
          purchase_price: string
          quantity: string
          ticker: string
          token_value: string
          unit: string
          user_id: string
          value_date: string
        }
        Insert: {
          account_id?: string | null
          asset_type?: string
          created_at?: string
          current_price?: string
          current_value_dollar?: number
          custom_type_name?: string
          id?: string
          percent_change?: number
          purchase_currency?: string
          purchase_date?: string
          purchase_price?: string
          quantity?: string
          ticker?: string
          token_value?: string
          unit?: string
          user_id: string
          value_date?: string
        }
        Update: {
          account_id?: string | null
          asset_type?: string
          created_at?: string
          current_price?: string
          current_value_dollar?: number
          custom_type_name?: string
          id?: string
          percent_change?: number
          purchase_currency?: string
          purchase_date?: string
          purchase_price?: string
          quantity?: string
          ticker?: string
          token_value?: string
          unit?: string
          user_id?: string
          value_date?: string
        }
        Relationships: [
          {
            foreignKeyName: "asset_records_account_id_fkey"
            columns: ["account_id"]
            isOneToOne: false
            referencedRelation: "trading_accounts"
            referencedColumns: ["id"]
          },
        ]
      }
      budget_bank_accounts: {
        Row: {
          balance: number
          created_at: string
          currency: string
          icon: string
          id: string
          locked: boolean
          name: string
          person_id: string | null
          type: string
          user_id: string
        }
        Insert: {
          balance?: number
          created_at?: string
          currency?: string
          icon?: string
          id?: string
          locked?: boolean
          name?: string
          person_id?: string | null
          type?: string
          user_id: string
        }
        Update: {
          balance?: number
          created_at?: string
          currency?: string
          icon?: string
          id?: string
          locked?: boolean
          name?: string
          person_id?: string | null
          type?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "budget_bank_accounts_person_id_fkey"
            columns: ["person_id"]
            isOneToOne: false
            referencedRelation: "budget_people"
            referencedColumns: ["id"]
          },
        ]
      }
      budget_business_expense_categories: {
        Row: {
          created_at: string
          icon: string
          id: string
          name: string
          sort_order: number
          user_id: string
        }
        Insert: {
          created_at?: string
          icon?: string
          id?: string
          name?: string
          sort_order?: number
          user_id: string
        }
        Update: {
          created_at?: string
          icon?: string
          id?: string
          name?: string
          sort_order?: number
          user_id?: string
        }
        Relationships: []
      }
      budget_business_expenses: {
        Row: {
          account_id: string | null
          amount: number
          categories: string[]
          category: string
          created_at: string
          currency: string
          description: string
          expense_date: string
          icon: string
          id: string
          is_recurring: boolean
          locked: boolean
          name: string
          next_payment_date: string | null
          paused: boolean
          payment_frequency: string
          priority: string
          reminder_days: Json
          status: string
          user_id: string
        }
        Insert: {
          account_id?: string | null
          amount?: number
          categories?: string[]
          category?: string
          created_at?: string
          currency?: string
          description?: string
          expense_date?: string
          icon?: string
          id?: string
          is_recurring?: boolean
          locked?: boolean
          name?: string
          next_payment_date?: string | null
          paused?: boolean
          payment_frequency?: string
          priority?: string
          reminder_days?: Json
          status?: string
          user_id: string
        }
        Update: {
          account_id?: string | null
          amount?: number
          categories?: string[]
          category?: string
          created_at?: string
          currency?: string
          description?: string
          expense_date?: string
          icon?: string
          id?: string
          is_recurring?: boolean
          locked?: boolean
          name?: string
          next_payment_date?: string | null
          paused?: boolean
          payment_frequency?: string
          priority?: string
          reminder_days?: Json
          status?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "budget_business_expenses_account_id_fkey"
            columns: ["account_id"]
            isOneToOne: false
            referencedRelation: "budget_bank_accounts"
            referencedColumns: ["id"]
          },
        ]
      }
      budget_categories: {
        Row: {
          account_id: string | null
          budgeted: number
          category: string
          created_at: string
          currency: string
          due_date: number | null
          icon: string
          id: string
          is_recurring: boolean
          locked: boolean
          name: string
          next_payment_date: string | null
          paused: boolean
          payment_frequency: string
          person_id: string | null
          user_id: string
        }
        Insert: {
          account_id?: string | null
          budgeted?: number
          category?: string
          created_at?: string
          currency?: string
          due_date?: number | null
          icon?: string
          id?: string
          is_recurring?: boolean
          locked?: boolean
          name?: string
          next_payment_date?: string | null
          paused?: boolean
          payment_frequency?: string
          person_id?: string | null
          user_id: string
        }
        Update: {
          account_id?: string | null
          budgeted?: number
          category?: string
          created_at?: string
          currency?: string
          due_date?: number | null
          icon?: string
          id?: string
          is_recurring?: boolean
          locked?: boolean
          name?: string
          next_payment_date?: string | null
          paused?: boolean
          payment_frequency?: string
          person_id?: string | null
          user_id?: string
        }
        Relationships: []
      }
      budget_debts: {
        Row: {
          account_id: string | null
          balance: number
          created_at: string
          currency: string
          icon: string
          id: string
          interest_rate: number
          locked: boolean
          minimum_payment: number
          name: string
          next_payment_date: string | null
          paused: boolean
          payment_frequency: string
          person_id: string | null
          priority: string
          user_id: string
        }
        Insert: {
          account_id?: string | null
          balance?: number
          created_at?: string
          currency?: string
          icon?: string
          id?: string
          interest_rate?: number
          locked?: boolean
          minimum_payment?: number
          name?: string
          next_payment_date?: string | null
          paused?: boolean
          payment_frequency?: string
          person_id?: string | null
          priority?: string
          user_id: string
        }
        Update: {
          account_id?: string | null
          balance?: number
          created_at?: string
          currency?: string
          icon?: string
          id?: string
          interest_rate?: number
          locked?: boolean
          minimum_payment?: number
          name?: string
          next_payment_date?: string | null
          paused?: boolean
          payment_frequency?: string
          person_id?: string | null
          priority?: string
          user_id?: string
        }
        Relationships: []
      }
      budget_future_expense_categories: {
        Row: {
          created_at: string
          icon: string
          id: string
          name: string
          sort_order: number
          user_id: string
        }
        Insert: {
          created_at?: string
          icon?: string
          id?: string
          name?: string
          sort_order?: number
          user_id: string
        }
        Update: {
          created_at?: string
          icon?: string
          id?: string
          name?: string
          sort_order?: number
          user_id?: string
        }
        Relationships: []
      }
      budget_future_expenses: {
        Row: {
          account_id: string | null
          amount: number
          category: string
          created_at: string
          currency: string
          description: string
          expense_date: string
          icon: string
          id: string
          locked: boolean
          name: string
          priority: string
          reminder_days: Json
          status: string
          user_id: string
        }
        Insert: {
          account_id?: string | null
          amount?: number
          category?: string
          created_at?: string
          currency?: string
          description?: string
          expense_date?: string
          icon?: string
          id?: string
          locked?: boolean
          name?: string
          priority?: string
          reminder_days?: Json
          status?: string
          user_id: string
        }
        Update: {
          account_id?: string | null
          amount?: number
          category?: string
          created_at?: string
          currency?: string
          description?: string
          expense_date?: string
          icon?: string
          id?: string
          locked?: boolean
          name?: string
          priority?: string
          reminder_days?: Json
          status?: string
          user_id?: string
        }
        Relationships: []
      }
      budget_goals: {
        Row: {
          color: string
          created_at: string
          currency: string
          deadline: string | null
          icon: string
          id: string
          locked: boolean
          name: string
          saved_amount: number
          target_amount: number
          user_id: string
        }
        Insert: {
          color?: string
          created_at?: string
          currency?: string
          deadline?: string | null
          icon?: string
          id?: string
          locked?: boolean
          name?: string
          saved_amount?: number
          target_amount?: number
          user_id: string
        }
        Update: {
          color?: string
          created_at?: string
          currency?: string
          deadline?: string | null
          icon?: string
          id?: string
          locked?: boolean
          name?: string
          saved_amount?: number
          target_amount?: number
          user_id?: string
        }
        Relationships: []
      }
      budget_paid_debts: {
        Row: {
          created_at: string
          currency: string
          id: string
          name: string
          original_balance: number
          paid_off_date: string
          total_paid: number
          user_id: string
        }
        Insert: {
          created_at?: string
          currency?: string
          id?: string
          name?: string
          original_balance?: number
          paid_off_date?: string
          total_paid?: number
          user_id: string
        }
        Update: {
          created_at?: string
          currency?: string
          id?: string
          name?: string
          original_balance?: number
          paid_off_date?: string
          total_paid?: number
          user_id?: string
        }
        Relationships: []
      }
      budget_people: {
        Row: {
          created_at: string
          id: string
          name: string
          relationship: string
          user_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          name?: string
          relationship?: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          name?: string
          relationship?: string
          user_id?: string
        }
        Relationships: []
      }
      budget_recurring_incomes: {
        Row: {
          amount: number
          budget_account_id: string
          category: string
          created_at: string
          currency: string
          frequency: string
          icon: string
          id: string
          locked: boolean
          name: string
          next_pay_date: string
          person_id: string | null
          recurring: boolean
          user_id: string
        }
        Insert: {
          amount?: number
          budget_account_id?: string
          category?: string
          created_at?: string
          currency?: string
          frequency?: string
          icon?: string
          id?: string
          locked?: boolean
          name?: string
          next_pay_date?: string
          person_id?: string | null
          recurring?: boolean
          user_id: string
        }
        Update: {
          amount?: number
          budget_account_id?: string
          category?: string
          created_at?: string
          currency?: string
          frequency?: string
          icon?: string
          id?: string
          locked?: boolean
          name?: string
          next_pay_date?: string
          person_id?: string | null
          recurring?: boolean
          user_id?: string
        }
        Relationships: []
      }
      budget_subscriptions: {
        Row: {
          active: boolean
          amount: number
          billing_cycle: string
          budget_account_id: string | null
          category: string
          created_at: string
          currency: string
          icon: string
          id: string
          locked: boolean
          name: string
          next_billing_date: string
          person_id: string | null
          user_id: string
        }
        Insert: {
          active?: boolean
          amount?: number
          billing_cycle?: string
          budget_account_id?: string | null
          category?: string
          created_at?: string
          currency?: string
          icon?: string
          id?: string
          locked?: boolean
          name?: string
          next_billing_date?: string
          person_id?: string | null
          user_id: string
        }
        Update: {
          active?: boolean
          amount?: number
          billing_cycle?: string
          budget_account_id?: string | null
          category?: string
          created_at?: string
          currency?: string
          icon?: string
          id?: string
          locked?: boolean
          name?: string
          next_billing_date?: string
          person_id?: string | null
          user_id?: string
        }
        Relationships: []
      }
      budget_transactions: {
        Row: {
          amount: number
          budget_account_id: string | null
          category: string
          confirmed: boolean
          created_at: string
          currency: string
          date: string
          description: string
          id: string
          locked: boolean
          person_id: string | null
          type: string
          user_id: string
        }
        Insert: {
          amount?: number
          budget_account_id?: string | null
          category?: string
          confirmed?: boolean
          created_at?: string
          currency?: string
          date?: string
          description?: string
          id?: string
          locked?: boolean
          person_id?: string | null
          type?: string
          user_id: string
        }
        Update: {
          amount?: number
          budget_account_id?: string | null
          category?: string
          confirmed?: boolean
          created_at?: string
          currency?: string
          date?: string
          description?: string
          id?: string
          locked?: boolean
          person_id?: string | null
          type?: string
          user_id?: string
        }
        Relationships: []
      }
      budget_user_settings: {
        Row: {
          account_types: Json
          budget_tab_order: Json | null
          created_at: string
          extra_payment: number
          id: string
          income_categories: Json
          subscription_categories: Json
          user_id: string
        }
        Insert: {
          account_types?: Json
          budget_tab_order?: Json | null
          created_at?: string
          extra_payment?: number
          id?: string
          income_categories?: Json
          subscription_categories?: Json
          user_id: string
        }
        Update: {
          account_types?: Json
          budget_tab_order?: Json | null
          created_at?: string
          extra_payment?: number
          id?: string
          income_categories?: Json
          subscription_categories?: Json
          user_id?: string
        }
        Relationships: []
      }
      campaign_enrollments: {
        Row: {
          campaign_id: string
          completed: boolean
          created_at: string
          enrolled_at: string
          id: string
          last_email_sent_at: string | null
          last_step_sent: number
          user_id: string
        }
        Insert: {
          campaign_id: string
          completed?: boolean
          created_at?: string
          enrolled_at?: string
          id?: string
          last_email_sent_at?: string | null
          last_step_sent?: number
          user_id: string
        }
        Update: {
          campaign_id?: string
          completed?: boolean
          created_at?: string
          enrolled_at?: string
          id?: string
          last_email_sent_at?: string | null
          last_step_sent?: number
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "campaign_enrollments_campaign_id_fkey"
            columns: ["campaign_id"]
            isOneToOne: false
            referencedRelation: "admin_campaigns"
            referencedColumns: ["id"]
          },
        ]
      }
      capital_adjustments: {
        Row: {
          account_id: string | null
          amount: number
          created_at: string
          date: string
          id: string
          type: string
          user_id: string
        }
        Insert: {
          account_id?: string | null
          amount: number
          created_at?: string
          date?: string
          id?: string
          type: string
          user_id: string
        }
        Update: {
          account_id?: string | null
          amount?: number
          created_at?: string
          date?: string
          id?: string
          type?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "capital_adjustments_account_id_fkey"
            columns: ["account_id"]
            isOneToOne: false
            referencedRelation: "trading_accounts"
            referencedColumns: ["id"]
          },
        ]
      }
      capital_settings: {
        Row: {
          created_at: string
          id: string
          initial_capital: number
          is_locked: boolean
          updated_at: string
          user_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          initial_capital?: number
          is_locked?: boolean
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          initial_capital?: number
          is_locked?: boolean
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      category_tickers: {
        Row: {
          account_id: string | null
          category: string
          created_at: string
          id: string
          ticker: string
          user_id: string
        }
        Insert: {
          account_id?: string | null
          category: string
          created_at?: string
          id?: string
          ticker: string
          user_id: string
        }
        Update: {
          account_id?: string | null
          category?: string
          created_at?: string
          id?: string
          ticker?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "category_tickers_account_id_fkey"
            columns: ["account_id"]
            isOneToOne: false
            referencedRelation: "trading_accounts"
            referencedColumns: ["id"]
          },
        ]
      }
      coming_soon_features: {
        Row: {
          created_at: string
          description: string
          id: string
          is_active: boolean
          locked: boolean
          release_date: string | null
          sort_order: number
          status: string
          title: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          description?: string
          id?: string
          is_active?: boolean
          locked?: boolean
          release_date?: string | null
          sort_order?: number
          status?: string
          title?: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          description?: string
          id?: string
          is_active?: boolean
          locked?: boolean
          release_date?: string | null
          sort_order?: number
          status?: string
          title?: string
          updated_at?: string
        }
        Relationships: []
      }
      contact_admin_submissions: {
        Row: {
          attachment_urls: Json
          category: string
          company: string
          created_at: string
          email: string
          full_name: string
          id: string
          location_country: string
          location_state: string
          menu_section: string
          notes: string
          phone: string
          priority: string
          status: string
          subject: string
          user_id: string
          website: string
        }
        Insert: {
          attachment_urls?: Json
          category?: string
          company?: string
          created_at?: string
          email?: string
          full_name?: string
          id?: string
          location_country?: string
          location_state?: string
          menu_section?: string
          notes?: string
          phone?: string
          priority?: string
          status?: string
          subject?: string
          user_id: string
          website?: string
        }
        Update: {
          attachment_urls?: Json
          category?: string
          company?: string
          created_at?: string
          email?: string
          full_name?: string
          id?: string
          location_country?: string
          location_state?: string
          menu_section?: string
          notes?: string
          phone?: string
          priority?: string
          status?: string
          subject?: string
          user_id?: string
          website?: string
        }
        Relationships: []
      }
      dca_settings: {
        Row: {
          alert_days_before: number
          alert_on_day: boolean
          contribution_amount: number
          created_at: string
          frequency: string
          id: string
          initial_balance: number
          is_locked: boolean
          start_date: string
          updated_at: string
          user_id: string
        }
        Insert: {
          alert_days_before?: number
          alert_on_day?: boolean
          contribution_amount?: number
          created_at?: string
          frequency?: string
          id?: string
          initial_balance?: number
          is_locked?: boolean
          start_date?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          alert_days_before?: number
          alert_on_day?: boolean
          contribution_amount?: number
          created_at?: string
          frequency?: string
          id?: string
          initial_balance?: number
          is_locked?: boolean
          start_date?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      drip_messages: {
        Row: {
          confirmed: boolean
          created_at: string
          day_number: number
          id: string
          is_active: boolean
          locked: boolean
          message: string
          title: string
          updated_at: string
        }
        Insert: {
          confirmed?: boolean
          created_at?: string
          day_number: number
          id?: string
          is_active?: boolean
          locked?: boolean
          message?: string
          title?: string
          updated_at?: string
        }
        Update: {
          confirmed?: boolean
          created_at?: string
          day_number?: number
          id?: string
          is_active?: boolean
          locked?: boolean
          message?: string
          title?: string
          updated_at?: string
        }
        Relationships: []
      }
      email_send_log: {
        Row: {
          created_at: string
          error_message: string | null
          id: string
          message_id: string | null
          metadata: Json | null
          recipient_email: string
          status: string
          template_name: string
        }
        Insert: {
          created_at?: string
          error_message?: string | null
          id?: string
          message_id?: string | null
          metadata?: Json | null
          recipient_email: string
          status: string
          template_name: string
        }
        Update: {
          created_at?: string
          error_message?: string | null
          id?: string
          message_id?: string | null
          metadata?: Json | null
          recipient_email?: string
          status?: string
          template_name?: string
        }
        Relationships: []
      }
      email_send_logs: {
        Row: {
          created_at: string
          email_body: string | null
          email_category: string
          error_message: string
          id: string
          metadata: Json
          recipient_email: string
          resend_id: string
          sender_type: string
          status: string
          subject: string
        }
        Insert: {
          created_at?: string
          email_body?: string | null
          email_category?: string
          error_message?: string
          id?: string
          metadata?: Json
          recipient_email?: string
          resend_id?: string
          sender_type?: string
          status?: string
          subject?: string
        }
        Update: {
          created_at?: string
          email_body?: string | null
          email_category?: string
          error_message?: string
          id?: string
          metadata?: Json
          recipient_email?: string
          resend_id?: string
          sender_type?: string
          status?: string
          subject?: string
        }
        Relationships: []
      }
      email_send_rules: {
        Row: {
          campaign_id: string
          cooldown_hours: number
          created_at: string
          created_by: string
          fixed_timezone: string
          id: string
          locked: boolean
          send_first_immediately: boolean
          send_time: string
          timezone_mode: string
          timing_mode: string
          updated_at: string
        }
        Insert: {
          campaign_id: string
          cooldown_hours?: number
          created_at?: string
          created_by: string
          fixed_timezone?: string
          id?: string
          locked?: boolean
          send_first_immediately?: boolean
          send_time?: string
          timezone_mode?: string
          timing_mode?: string
          updated_at?: string
        }
        Update: {
          campaign_id?: string
          cooldown_hours?: number
          created_at?: string
          created_by?: string
          fixed_timezone?: string
          id?: string
          locked?: boolean
          send_first_immediately?: boolean
          send_time?: string
          timezone_mode?: string
          timing_mode?: string
          updated_at?: string
        }
        Relationships: []
      }
      email_send_state: {
        Row: {
          auth_email_ttl_minutes: number
          batch_size: number
          id: number
          retry_after_until: string | null
          send_delay_ms: number
          transactional_email_ttl_minutes: number
          updated_at: string
        }
        Insert: {
          auth_email_ttl_minutes?: number
          batch_size?: number
          id?: number
          retry_after_until?: string | null
          send_delay_ms?: number
          transactional_email_ttl_minutes?: number
          updated_at?: string
        }
        Update: {
          auth_email_ttl_minutes?: number
          batch_size?: number
          id?: number
          retry_after_until?: string | null
          send_delay_ms?: number
          transactional_email_ttl_minutes?: number
          updated_at?: string
        }
        Relationships: []
      }
      email_unsubscribe_tokens: {
        Row: {
          created_at: string
          email: string
          id: string
          token: string
          used_at: string | null
        }
        Insert: {
          created_at?: string
          email: string
          id?: string
          token: string
          used_at?: string | null
        }
        Update: {
          created_at?: string
          email?: string
          id?: string
          token?: string
          used_at?: string | null
        }
        Relationships: []
      }
      faqs: {
        Row: {
          answer: string
          category: string
          created_at: string
          id: string
          is_active: boolean
          locked: boolean
          question: string
          sort_order: number
          updated_at: string
        }
        Insert: {
          answer?: string
          category?: string
          created_at?: string
          id?: string
          is_active?: boolean
          locked?: boolean
          question?: string
          sort_order?: number
          updated_at?: string
        }
        Update: {
          answer?: string
          category?: string
          created_at?: string
          id?: string
          is_active?: boolean
          locked?: boolean
          question?: string
          sort_order?: number
          updated_at?: string
        }
        Relationships: []
      }
      funnel_events: {
        Row: {
          created_at: string
          event_type: string
          id: string
          metadata: Json
          page_url: string
          referrer: string
          session_id: string
          trial_signup_id: string | null
          user_id: string | null
          utm_campaign: string
          utm_content: string
          utm_medium: string
          utm_source: string
          utm_term: string
          visitor_id: string
        }
        Insert: {
          created_at?: string
          event_type?: string
          id?: string
          metadata?: Json
          page_url?: string
          referrer?: string
          session_id?: string
          trial_signup_id?: string | null
          user_id?: string | null
          utm_campaign?: string
          utm_content?: string
          utm_medium?: string
          utm_source?: string
          utm_term?: string
          visitor_id?: string
        }
        Update: {
          created_at?: string
          event_type?: string
          id?: string
          metadata?: Json
          page_url?: string
          referrer?: string
          session_id?: string
          trial_signup_id?: string | null
          user_id?: string | null
          utm_campaign?: string
          utm_content?: string
          utm_medium?: string
          utm_source?: string
          utm_term?: string
          visitor_id?: string
        }
        Relationships: []
      }
      funnel_flow_edges: {
        Row: {
          created_at: string
          edge_type: string
          funnel_id: string
          id: string
          source_node_id: string
          target_node_id: string
        }
        Insert: {
          created_at?: string
          edge_type?: string
          funnel_id: string
          id?: string
          source_node_id: string
          target_node_id: string
        }
        Update: {
          created_at?: string
          edge_type?: string
          funnel_id?: string
          id?: string
          source_node_id?: string
          target_node_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "funnel_flow_edges_funnel_id_fkey"
            columns: ["funnel_id"]
            isOneToOne: false
            referencedRelation: "funnels"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "funnel_flow_edges_source_node_id_fkey"
            columns: ["source_node_id"]
            isOneToOne: false
            referencedRelation: "funnel_flow_nodes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "funnel_flow_edges_target_node_id_fkey"
            columns: ["target_node_id"]
            isOneToOne: false
            referencedRelation: "funnel_flow_nodes"
            referencedColumns: ["id"]
          },
        ]
      }
      funnel_flow_nodes: {
        Row: {
          config: Json
          created_at: string
          funnel_id: string
          icon: string
          id: string
          locked: boolean
          node_type: string
          position_x: number
          position_y: number
          product_id: string | null
          sort_order: number
          title: string
          updated_at: string
        }
        Insert: {
          config?: Json
          created_at?: string
          funnel_id: string
          icon?: string
          id?: string
          locked?: boolean
          node_type?: string
          position_x?: number
          position_y?: number
          product_id?: string | null
          sort_order?: number
          title?: string
          updated_at?: string
        }
        Update: {
          config?: Json
          created_at?: string
          funnel_id?: string
          icon?: string
          id?: string
          locked?: boolean
          node_type?: string
          position_x?: number
          position_y?: number
          product_id?: string | null
          sort_order?: number
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "funnel_flow_nodes_funnel_id_fkey"
            columns: ["funnel_id"]
            isOneToOne: false
            referencedRelation: "funnels"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "funnel_flow_nodes_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "funnel_products"
            referencedColumns: ["id"]
          },
        ]
      }
      funnel_orders: {
        Row: {
          created_at: string
          currency: string
          customer_email: string
          funnel_id: string
          id: string
          items: Json
          paypal_payer_id: string
          status: string
          total_amount: number
          updated_at: string
        }
        Insert: {
          created_at?: string
          currency?: string
          customer_email?: string
          funnel_id: string
          id?: string
          items?: Json
          paypal_payer_id?: string
          status?: string
          total_amount?: number
          updated_at?: string
        }
        Update: {
          created_at?: string
          currency?: string
          customer_email?: string
          funnel_id?: string
          id?: string
          items?: Json
          paypal_payer_id?: string
          status?: string
          total_amount?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "funnel_orders_funnel_id_fkey"
            columns: ["funnel_id"]
            isOneToOne: false
            referencedRelation: "funnels"
            referencedColumns: ["id"]
          },
        ]
      }
      funnel_pages: {
        Row: {
          created_at: string
          created_by: string
          deleted_at: string | null
          funnel_id: string
          id: string
          is_published: boolean
          locked: boolean
          page_content: Json
          slug: string
          sort_order: number
          template: string
          title: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          created_by: string
          deleted_at?: string | null
          funnel_id: string
          id?: string
          is_published?: boolean
          locked?: boolean
          page_content?: Json
          slug?: string
          sort_order?: number
          template?: string
          title?: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          created_by?: string
          deleted_at?: string | null
          funnel_id?: string
          id?: string
          is_published?: boolean
          locked?: boolean
          page_content?: Json
          slug?: string
          sort_order?: number
          template?: string
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "funnel_pages_funnel_id_fkey"
            columns: ["funnel_id"]
            isOneToOne: false
            referencedRelation: "funnels"
            referencedColumns: ["id"]
          },
        ]
      }
      funnel_products: {
        Row: {
          created_at: string
          created_by: string
          currency: string
          description: string
          icon: string
          id: string
          image_urls: Json
          locked: boolean | null
          name: string
          price: number
          price_monthly: number | null
          price_quarterly: number | null
          price_yearly: number | null
          product_type: string
          status: string | null
          updated_at: string
          video_url: string
        }
        Insert: {
          created_at?: string
          created_by: string
          currency?: string
          description?: string
          icon?: string
          id?: string
          image_urls?: Json
          locked?: boolean | null
          name?: string
          price?: number
          price_monthly?: number | null
          price_quarterly?: number | null
          price_yearly?: number | null
          product_type?: string
          status?: string | null
          updated_at?: string
          video_url?: string
        }
        Update: {
          created_at?: string
          created_by?: string
          currency?: string
          description?: string
          icon?: string
          id?: string
          image_urls?: Json
          locked?: boolean | null
          name?: string
          price?: number
          price_monthly?: number | null
          price_quarterly?: number | null
          price_yearly?: number | null
          product_type?: string
          status?: string | null
          updated_at?: string
          video_url?: string
        }
        Relationships: []
      }
      funnels: {
        Row: {
          created_at: string
          created_by: string
          description: string
          generation_context: Json
          icon: string
          id: string
          locked: boolean
          name: string
          status: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          created_by: string
          description?: string
          generation_context?: Json
          icon?: string
          id?: string
          locked?: boolean
          name?: string
          status?: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          created_by?: string
          description?: string
          generation_context?: Json
          icon?: string
          id?: string
          locked?: boolean
          name?: string
          status?: string
          updated_at?: string
        }
        Relationships: []
      }
      goal_areas: {
        Row: {
          color: string
          created_at: string
          icon: string
          id: string
          name: string
          sort_order: number
          start_date: string | null
          user_id: string
        }
        Insert: {
          color?: string
          created_at?: string
          icon?: string
          id?: string
          name?: string
          sort_order?: number
          start_date?: string | null
          user_id: string
        }
        Update: {
          color?: string
          created_at?: string
          icon?: string
          id?: string
          name?: string
          sort_order?: number
          start_date?: string | null
          user_id?: string
        }
        Relationships: []
      }
      goal_completion_history: {
        Row: {
          area_id: string | null
          completed_date: string
          created_at: string
          goal_id: string
          id: string
          period_type: string
          user_id: string
        }
        Insert: {
          area_id?: string | null
          completed_date?: string
          created_at?: string
          goal_id: string
          id?: string
          period_type?: string
          user_id: string
        }
        Update: {
          area_id?: string | null
          completed_date?: string
          created_at?: string
          goal_id?: string
          id?: string
          period_type?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "goal_completion_history_area_id_fkey"
            columns: ["area_id"]
            isOneToOne: false
            referencedRelation: "goal_areas"
            referencedColumns: ["id"]
          },
        ]
      }
      goal_plan_items: {
        Row: {
          area_id: string | null
          completed: boolean
          completed_at: string | null
          created_at: string
          id: string
          locked: boolean
          month_number: number | null
          period_type: string
          plan_years: number
          quarter_number: number | null
          recurrence_days: Json | null
          recurrence_interval: number | null
          recurrence_start_date: string | null
          recurrence_type: string
          target_date: string | null
          title: string
          updated_at: string
          user_id: string
          year_number: number
        }
        Insert: {
          area_id?: string | null
          completed?: boolean
          completed_at?: string | null
          created_at?: string
          id?: string
          locked?: boolean
          month_number?: number | null
          period_type?: string
          plan_years?: number
          quarter_number?: number | null
          recurrence_days?: Json | null
          recurrence_interval?: number | null
          recurrence_start_date?: string | null
          recurrence_type?: string
          target_date?: string | null
          title?: string
          updated_at?: string
          user_id: string
          year_number?: number
        }
        Update: {
          area_id?: string | null
          completed?: boolean
          completed_at?: string | null
          created_at?: string
          id?: string
          locked?: boolean
          month_number?: number | null
          period_type?: string
          plan_years?: number
          quarter_number?: number | null
          recurrence_days?: Json | null
          recurrence_interval?: number | null
          recurrence_start_date?: string | null
          recurrence_type?: string
          target_date?: string | null
          title?: string
          updated_at?: string
          user_id?: string
          year_number?: number
        }
        Relationships: [
          {
            foreignKeyName: "goal_plan_items_area_id_fkey"
            columns: ["area_id"]
            isOneToOne: false
            referencedRelation: "goal_areas"
            referencedColumns: ["id"]
          },
        ]
      }
      goal_reminders: {
        Row: {
          created_at: string
          id: string
          is_recurring: boolean
          is_sent: boolean
          message: string
          recurrence_interval_days: number | null
          recurrence_interval_hours: number | null
          remind_at: string
          reminder_type: string
          source_id: string | null
          user_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          is_recurring?: boolean
          is_sent?: boolean
          message: string
          recurrence_interval_days?: number | null
          recurrence_interval_hours?: number | null
          remind_at: string
          reminder_type: string
          source_id?: string | null
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          is_recurring?: boolean
          is_sent?: boolean
          message?: string
          recurrence_interval_days?: number | null
          recurrence_interval_hours?: number | null
          remind_at?: string
          reminder_type?: string
          source_id?: string | null
          user_id?: string
        }
        Relationships: []
      }
      goal_settings: {
        Row: {
          created_at: string
          currency: string
          id: string
          is_locked: boolean
          monthly_income: string
          plan_start_date: string | null
          reminder_frequency_hours: number
          target_date: string | null
          updated_at: string
          user_id: string
          yearly_income: string
        }
        Insert: {
          created_at?: string
          currency?: string
          id?: string
          is_locked?: boolean
          monthly_income?: string
          plan_start_date?: string | null
          reminder_frequency_hours?: number
          target_date?: string | null
          updated_at?: string
          user_id: string
          yearly_income?: string
        }
        Update: {
          created_at?: string
          currency?: string
          id?: string
          is_locked?: boolean
          monthly_income?: string
          plan_start_date?: string | null
          reminder_frequency_hours?: number
          target_date?: string | null
          updated_at?: string
          user_id?: string
          yearly_income?: string
        }
        Relationships: []
      }
      goal_thoughts: {
        Row: {
          added_at: string
          created_at: string
          id: string
          locked: boolean
          text: string
          user_id: string
        }
        Insert: {
          added_at?: string
          created_at?: string
          id?: string
          locked?: boolean
          text: string
          user_id: string
        }
        Update: {
          added_at?: string
          created_at?: string
          id?: string
          locked?: boolean
          text?: string
          user_id?: string
        }
        Relationships: []
      }
      health_medications: {
        Row: {
          alarm_days: Json
          alarm_enabled: boolean
          alarm_time: string
          brand: string
          cost: number
          cost_currency: string
          created_at: string
          dose: string
          dose_tracking_enabled: boolean
          dose_unit: string
          frequency: string
          id: string
          in_stock: number
          is_active: boolean
          locked: boolean
          name: string
          notes: string
          product_size: string
          quantity: string
          serves_per_day: number | null
          serves_per_product: number | null
          started_date: string | null
          time_of_day: string
          updated_at: string
          user_id: string
          website: string
        }
        Insert: {
          alarm_days?: Json
          alarm_enabled?: boolean
          alarm_time?: string
          brand?: string
          cost?: number
          cost_currency?: string
          created_at?: string
          dose?: string
          dose_tracking_enabled?: boolean
          dose_unit?: string
          frequency?: string
          id?: string
          in_stock?: number
          is_active?: boolean
          locked?: boolean
          name?: string
          notes?: string
          product_size?: string
          quantity?: string
          serves_per_day?: number | null
          serves_per_product?: number | null
          started_date?: string | null
          time_of_day?: string
          updated_at?: string
          user_id: string
          website?: string
        }
        Update: {
          alarm_days?: Json
          alarm_enabled?: boolean
          alarm_time?: string
          brand?: string
          cost?: number
          cost_currency?: string
          created_at?: string
          dose?: string
          dose_tracking_enabled?: boolean
          dose_unit?: string
          frequency?: string
          id?: string
          in_stock?: number
          is_active?: boolean
          locked?: boolean
          name?: string
          notes?: string
          product_size?: string
          quantity?: string
          serves_per_day?: number | null
          serves_per_product?: number | null
          started_date?: string | null
          time_of_day?: string
          updated_at?: string
          user_id?: string
          website?: string
        }
        Relationships: []
      }
      health_supplements: {
        Row: {
          alarm_days: Json
          alarm_enabled: boolean
          alarm_time: string
          brand: string
          cost: number
          cost_currency: string
          created_at: string
          dose: string
          dose_tracking_enabled: boolean
          dose_unit: string
          frequency: string
          id: string
          in_stock: number
          is_active: boolean
          locked: boolean
          name: string
          notes: string
          product_size: string
          quantity: string
          serves_per_day: number | null
          serves_per_product: number | null
          started_date: string | null
          time_of_day: string
          updated_at: string
          user_id: string
          website: string
        }
        Insert: {
          alarm_days?: Json
          alarm_enabled?: boolean
          alarm_time?: string
          brand?: string
          cost?: number
          cost_currency?: string
          created_at?: string
          dose?: string
          dose_tracking_enabled?: boolean
          dose_unit?: string
          frequency?: string
          id?: string
          in_stock?: number
          is_active?: boolean
          locked?: boolean
          name?: string
          notes?: string
          product_size?: string
          quantity?: string
          serves_per_day?: number | null
          serves_per_product?: number | null
          started_date?: string | null
          time_of_day?: string
          updated_at?: string
          user_id: string
          website?: string
        }
        Update: {
          alarm_days?: Json
          alarm_enabled?: boolean
          alarm_time?: string
          brand?: string
          cost?: number
          cost_currency?: string
          created_at?: string
          dose?: string
          dose_tracking_enabled?: boolean
          dose_unit?: string
          frequency?: string
          id?: string
          in_stock?: number
          is_active?: boolean
          locked?: boolean
          name?: string
          notes?: string
          product_size?: string
          quantity?: string
          serves_per_day?: number | null
          serves_per_product?: number | null
          started_date?: string | null
          time_of_day?: string
          updated_at?: string
          user_id?: string
          website?: string
        }
        Relationships: []
      }
      marketing_contact_campaigns: {
        Row: {
          base_url: string
          campaign_name: string
          contact_id: string
          cost: number
          cost_currency: string
          created_at: string
          created_by: string
          date_paid: string | null
          end_date: string | null
          id: string
          notes: string
          start_date: string | null
          status: string
          utm_campaign: string
          utm_content: string
          utm_medium: string
          utm_source: string
          utm_term: string
        }
        Insert: {
          base_url?: string
          campaign_name?: string
          contact_id: string
          cost?: number
          cost_currency?: string
          created_at?: string
          created_by: string
          date_paid?: string | null
          end_date?: string | null
          id?: string
          notes?: string
          start_date?: string | null
          status?: string
          utm_campaign?: string
          utm_content?: string
          utm_medium?: string
          utm_source?: string
          utm_term?: string
        }
        Update: {
          base_url?: string
          campaign_name?: string
          contact_id?: string
          cost?: number
          cost_currency?: string
          created_at?: string
          created_by?: string
          date_paid?: string | null
          end_date?: string | null
          id?: string
          notes?: string
          start_date?: string | null
          status?: string
          utm_campaign?: string
          utm_content?: string
          utm_medium?: string
          utm_source?: string
          utm_term?: string
        }
        Relationships: [
          {
            foreignKeyName: "marketing_contact_campaigns_contact_id_fkey"
            columns: ["contact_id"]
            isOneToOne: false
            referencedRelation: "marketing_contacts"
            referencedColumns: ["id"]
          },
        ]
      }
      marketing_contact_results: {
        Row: {
          clicks: number
          contact_id: string
          created_at: string
          created_by: string
          id: string
          notes: string
          result_date: string
          revenue: number
          signups: number
          subscriptions: number
        }
        Insert: {
          clicks?: number
          contact_id: string
          created_at?: string
          created_by: string
          id?: string
          notes?: string
          result_date?: string
          revenue?: number
          signups?: number
          subscriptions?: number
        }
        Update: {
          clicks?: number
          contact_id?: string
          created_at?: string
          created_by?: string
          id?: string
          notes?: string
          result_date?: string
          revenue?: number
          signups?: number
          subscriptions?: number
        }
        Relationships: [
          {
            foreignKeyName: "marketing_contact_results_contact_id_fkey"
            columns: ["contact_id"]
            isOneToOne: false
            referencedRelation: "marketing_contacts"
            referencedColumns: ["id"]
          },
        ]
      }
      marketing_contacts: {
        Row: {
          base_url: string
          campaign_end_date: string | null
          campaign_start_date: string | null
          company: string
          created_at: string
          created_by: string
          email: string
          full_name: string
          id: string
          location_country: string
          location_state: string
          locked: boolean
          notes: string
          phone: string
          status: string
          updated_at: string
          utm_campaign: string
          utm_content: string
          utm_medium: string
          utm_source: string
          utm_term: string
          website: string
        }
        Insert: {
          base_url?: string
          campaign_end_date?: string | null
          campaign_start_date?: string | null
          company?: string
          created_at?: string
          created_by: string
          email?: string
          full_name?: string
          id?: string
          location_country?: string
          location_state?: string
          locked?: boolean
          notes?: string
          phone?: string
          status?: string
          updated_at?: string
          utm_campaign?: string
          utm_content?: string
          utm_medium?: string
          utm_source?: string
          utm_term?: string
          website?: string
        }
        Update: {
          base_url?: string
          campaign_end_date?: string | null
          campaign_start_date?: string | null
          company?: string
          created_at?: string
          created_by?: string
          email?: string
          full_name?: string
          id?: string
          location_country?: string
          location_state?: string
          locked?: boolean
          notes?: string
          phone?: string
          status?: string
          updated_at?: string
          utm_campaign?: string
          utm_content?: string
          utm_medium?: string
          utm_source?: string
          utm_term?: string
          website?: string
        }
        Relationships: []
      }
      medication_dose_logs: {
        Row: {
          created_at: string
          date: string
          dose_number: number
          id: string
          medication_id: string
          user_id: string
        }
        Insert: {
          created_at?: string
          date?: string
          dose_number?: number
          id?: string
          medication_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          date?: string
          dose_number?: number
          id?: string
          medication_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "medication_dose_logs_medication_id_fkey"
            columns: ["medication_id"]
            isOneToOne: false
            referencedRelation: "health_medications"
            referencedColumns: ["id"]
          },
        ]
      }
      newsletter_rate_limits: {
        Row: {
          attempted_at: string
          id: string
          ip_hash: string
        }
        Insert: {
          attempted_at?: string
          id?: string
          ip_hash: string
        }
        Update: {
          attempted_at?: string
          id?: string
          ip_hash?: string
        }
        Relationships: []
      }
      newsletter_subscribers: {
        Row: {
          email: string
          full_name: string
          id: string
          is_active: boolean
          source: string
          subscribed_at: string
        }
        Insert: {
          email: string
          full_name?: string
          id?: string
          is_active?: boolean
          source?: string
          subscribed_at?: string
        }
        Update: {
          email?: string
          full_name?: string
          id?: string
          is_active?: boolean
          source?: string
          subscribed_at?: string
        }
        Relationships: []
      }
      notifications: {
        Row: {
          account_id: string | null
          created_at: string
          id: string
          is_read: boolean
          message: string
          title: string
          user_id: string
        }
        Insert: {
          account_id?: string | null
          created_at?: string
          id?: string
          is_read?: boolean
          message: string
          title: string
          user_id: string
        }
        Update: {
          account_id?: string | null
          created_at?: string
          id?: string
          is_read?: boolean
          message?: string
          title?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "notifications_account_id_fkey"
            columns: ["account_id"]
            isOneToOne: false
            referencedRelation: "trading_accounts"
            referencedColumns: ["id"]
          },
        ]
      }
      option_strategies: {
        Row: {
          account_id: string | null
          created_at: string
          id: string
          name: string
          user_id: string
        }
        Insert: {
          account_id?: string | null
          created_at?: string
          id?: string
          name: string
          user_id: string
        }
        Update: {
          account_id?: string | null
          created_at?: string
          id?: string
          name?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "option_strategies_account_id_fkey"
            columns: ["account_id"]
            isOneToOne: false
            referencedRelation: "trading_accounts"
            referencedColumns: ["id"]
          },
        ]
      }
      paypal_pending_orders: {
        Row: {
          amount: number
          billing_cycle: string
          created_at: string
          id: string
          paypal_order_id: string
          tier: string
          user_id: string
        }
        Insert: {
          amount: number
          billing_cycle: string
          created_at?: string
          id?: string
          paypal_order_id: string
          tier: string
          user_id: string
        }
        Update: {
          amount?: number
          billing_cycle?: string
          created_at?: string
          id?: string
          paypal_order_id?: string
          tier?: string
          user_id?: string
        }
        Relationships: []
      }
      profiles: {
        Row: {
          avatar_url: string
          billing_cycle: string
          category_expires_at: string | null
          created_at: string
          date_of_birth: string | null
          default_currency: string
          default_risk_percent: number
          display_name: string
          email_drip_campaign: boolean
          email_reminders: boolean
          email_support_replies: boolean
          email_weekly_summary: boolean
          email_welcome: boolean
          gender: string
          id: string
          is_premium: boolean
          last_password_changed_at: string
          notifications_enabled: boolean
          preferred_assets: string[]
          referral_code_used: string
          subscription_expires_at: string | null
          subscription_started_at: string | null
          subscription_tier: string
          timezone: string
          user_category: string
          user_id: string
        }
        Insert: {
          avatar_url?: string
          billing_cycle?: string
          category_expires_at?: string | null
          created_at?: string
          date_of_birth?: string | null
          default_currency?: string
          default_risk_percent?: number
          display_name?: string
          email_drip_campaign?: boolean
          email_reminders?: boolean
          email_support_replies?: boolean
          email_weekly_summary?: boolean
          email_welcome?: boolean
          gender?: string
          id?: string
          is_premium?: boolean
          last_password_changed_at?: string
          notifications_enabled?: boolean
          preferred_assets?: string[]
          referral_code_used?: string
          subscription_expires_at?: string | null
          subscription_started_at?: string | null
          subscription_tier?: string
          timezone?: string
          user_category?: string
          user_id: string
        }
        Update: {
          avatar_url?: string
          billing_cycle?: string
          category_expires_at?: string | null
          created_at?: string
          date_of_birth?: string | null
          default_currency?: string
          default_risk_percent?: number
          display_name?: string
          email_drip_campaign?: boolean
          email_reminders?: boolean
          email_support_replies?: boolean
          email_weekly_summary?: boolean
          email_welcome?: boolean
          gender?: string
          id?: string
          is_premium?: boolean
          last_password_changed_at?: string
          notifications_enabled?: boolean
          preferred_assets?: string[]
          referral_code_used?: string
          subscription_expires_at?: string | null
          subscription_started_at?: string | null
          subscription_tier?: string
          timezone?: string
          user_category?: string
          user_id?: string
        }
        Relationships: []
      }
      push_subscriptions: {
        Row: {
          auth: string
          created_at: string
          endpoint: string
          id: string
          p256dh: string
          user_id: string
        }
        Insert: {
          auth: string
          created_at?: string
          endpoint: string
          id?: string
          p256dh: string
          user_id: string
        }
        Update: {
          auth?: string
          created_at?: string
          endpoint?: string
          id?: string
          p256dh?: string
          user_id?: string
        }
        Relationships: []
      }
      quote_catalogue: {
        Row: {
          color: string
          created_at: string
          id: string
          is_active: boolean
          locked: boolean
          quote: string
          user_id: string
        }
        Insert: {
          color?: string
          created_at?: string
          id?: string
          is_active?: boolean
          locked?: boolean
          quote?: string
          user_id: string
        }
        Update: {
          color?: string
          created_at?: string
          id?: string
          is_active?: boolean
          locked?: boolean
          quote?: string
          user_id?: string
        }
        Relationships: []
      }
      referral_codes: {
        Row: {
          code: string
          company: string
          created_at: string
          created_by: string
          discount_duration_months: number
          expires_at: string | null
          how_found_me: string
          id: string
          is_active: boolean
          location_country: string
          location_state: string
          max_uses: number | null
          notes: string
          phone: string
          referrer_email: string
          referrer_id: string | null
          referrer_name: string
          reward_type: string
          reward_value: number
          starts_at: string | null
          website: string
        }
        Insert: {
          code: string
          company?: string
          created_at?: string
          created_by: string
          discount_duration_months?: number
          expires_at?: string | null
          how_found_me?: string
          id?: string
          is_active?: boolean
          location_country?: string
          location_state?: string
          max_uses?: number | null
          notes?: string
          phone?: string
          referrer_email?: string
          referrer_id?: string | null
          referrer_name?: string
          reward_type?: string
          reward_value?: number
          starts_at?: string | null
          website?: string
        }
        Update: {
          code?: string
          company?: string
          created_at?: string
          created_by?: string
          discount_duration_months?: number
          expires_at?: string | null
          how_found_me?: string
          id?: string
          is_active?: boolean
          location_country?: string
          location_state?: string
          max_uses?: number | null
          notes?: string
          phone?: string
          referrer_email?: string
          referrer_id?: string | null
          referrer_name?: string
          reward_type?: string
          reward_value?: number
          starts_at?: string | null
          website?: string
        }
        Relationships: [
          {
            foreignKeyName: "referral_codes_referrer_id_fkey"
            columns: ["referrer_id"]
            isOneToOne: false
            referencedRelation: "referrers"
            referencedColumns: ["id"]
          },
        ]
      }
      referral_discovery_sources: {
        Row: {
          created_at: string
          created_by: string
          id: string
          label: string
        }
        Insert: {
          created_at?: string
          created_by: string
          id?: string
          label: string
        }
        Update: {
          created_at?: string
          created_by?: string
          id?: string
          label?: string
        }
        Relationships: []
      }
      referral_notes: {
        Row: {
          created_at: string
          created_by: string
          id: string
          note: string
          referral_code_id: string
        }
        Insert: {
          created_at?: string
          created_by: string
          id?: string
          note: string
          referral_code_id: string
        }
        Update: {
          created_at?: string
          created_by?: string
          id?: string
          note?: string
          referral_code_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "referral_notes_referral_code_id_fkey"
            columns: ["referral_code_id"]
            isOneToOne: false
            referencedRelation: "referral_codes"
            referencedColumns: ["id"]
          },
        ]
      }
      referral_signups: {
        Row: {
          discount_applied: boolean
          id: string
          referral_code_id: string
          referred_email: string
          referred_user_id: string
          referrer_earnings: number
          signed_up_at: string
          subscription_tier: string
          total_revenue_generated: number
        }
        Insert: {
          discount_applied?: boolean
          id?: string
          referral_code_id: string
          referred_email?: string
          referred_user_id: string
          referrer_earnings?: number
          signed_up_at?: string
          subscription_tier?: string
          total_revenue_generated?: number
        }
        Update: {
          discount_applied?: boolean
          id?: string
          referral_code_id?: string
          referred_email?: string
          referred_user_id?: string
          referrer_earnings?: number
          signed_up_at?: string
          subscription_tier?: string
          total_revenue_generated?: number
        }
        Relationships: [
          {
            foreignKeyName: "referral_signups_referral_code_id_fkey"
            columns: ["referral_code_id"]
            isOneToOne: false
            referencedRelation: "referral_codes"
            referencedColumns: ["id"]
          },
        ]
      }
      referrer_notes: {
        Row: {
          created_at: string
          created_by: string | null
          id: string
          note: string
          referrer_id: string
        }
        Insert: {
          created_at?: string
          created_by?: string | null
          id?: string
          note?: string
          referrer_id: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          id?: string
          note?: string
          referrer_id?: string
        }
        Relationships: []
      }
      referrers: {
        Row: {
          company: string
          created_at: string
          created_by: string
          email: string
          how_found_me: string
          id: string
          location_country: string
          location_state: string
          locked: boolean
          name: string
          notes: string
          phone: string
          pipeline_stage: string
          updated_at: string
          website: string
        }
        Insert: {
          company?: string
          created_at?: string
          created_by: string
          email?: string
          how_found_me?: string
          id?: string
          location_country?: string
          location_state?: string
          locked?: boolean
          name?: string
          notes?: string
          phone?: string
          pipeline_stage?: string
          updated_at?: string
          website?: string
        }
        Update: {
          company?: string
          created_at?: string
          created_by?: string
          email?: string
          how_found_me?: string
          id?: string
          location_country?: string
          location_state?: string
          locked?: boolean
          name?: string
          notes?: string
          phone?: string
          pipeline_stage?: string
          updated_at?: string
          website?: string
        }
        Relationships: []
      }
      static_pages: {
        Row: {
          created_at: string
          description: string
          id: string
          is_active: boolean
          locked: boolean
          page_content: Json
          slug: string
          title: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          description?: string
          id?: string
          is_active?: boolean
          locked?: boolean
          page_content?: Json
          slug: string
          title?: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          description?: string
          id?: string
          is_active?: boolean
          locked?: boolean
          page_content?: Json
          slug?: string
          title?: string
          updated_at?: string
        }
        Relationships: []
      }
      strategies: {
        Row: {
          account_id: string | null
          created_at: string
          id: string
          is_locked: boolean
          name: string
          notes: string
          updated_at: string
          user_id: string
        }
        Insert: {
          account_id?: string | null
          created_at?: string
          id?: string
          is_locked?: boolean
          name: string
          notes?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          account_id?: string | null
          created_at?: string
          id?: string
          is_locked?: boolean
          name?: string
          notes?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "strategies_account_id_fkey"
            columns: ["account_id"]
            isOneToOne: false
            referencedRelation: "trading_accounts"
            referencedColumns: ["id"]
          },
        ]
      }
      strategy_checklist_items: {
        Row: {
          created_at: string
          id: string
          label: string
          notes: string
          step_number: number
          strategy_id: string
          user_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          label: string
          notes?: string
          step_number: number
          strategy_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          label?: string
          notes?: string
          step_number?: number
          strategy_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "strategy_checklist_items_strategy_id_fkey"
            columns: ["strategy_id"]
            isOneToOne: false
            referencedRelation: "strategies"
            referencedColumns: ["id"]
          },
        ]
      }
      supplement_dose_logs: {
        Row: {
          created_at: string
          date: string
          dose_number: number
          id: string
          supplement_id: string
          taken_at: string
          user_id: string
        }
        Insert: {
          created_at?: string
          date?: string
          dose_number?: number
          id?: string
          supplement_id: string
          taken_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          date?: string
          dose_number?: number
          id?: string
          supplement_id?: string
          taken_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "supplement_dose_logs_supplement_id_fkey"
            columns: ["supplement_id"]
            isOneToOne: false
            referencedRelation: "health_supplements"
            referencedColumns: ["id"]
          },
        ]
      }
      suppressed_emails: {
        Row: {
          created_at: string
          email: string
          id: string
          metadata: Json | null
          reason: string
        }
        Insert: {
          created_at?: string
          email: string
          id?: string
          metadata?: Json | null
          reason: string
        }
        Update: {
          created_at?: string
          email?: string
          id?: string
          metadata?: Json | null
          reason?: string
        }
        Relationships: []
      }
      tier_change_events: {
        Row: {
          change_type: string
          created_at: string
          days_remaining_in_cycle: number
          effective_date: string
          id: string
          new_billing_cycle: string
          new_monthly_revenue: number
          new_tier: string
          notes: string
          previous_billing_cycle: string
          previous_monthly_revenue: number
          previous_tier: string
          prorated_charge: number
          prorated_credit: number
          revenue_delta: number
          user_email: string
          user_id: string
        }
        Insert: {
          change_type?: string
          created_at?: string
          days_remaining_in_cycle?: number
          effective_date?: string
          id?: string
          new_billing_cycle?: string
          new_monthly_revenue?: number
          new_tier?: string
          notes?: string
          previous_billing_cycle?: string
          previous_monthly_revenue?: number
          previous_tier?: string
          prorated_charge?: number
          prorated_credit?: number
          revenue_delta?: number
          user_email?: string
          user_id: string
        }
        Update: {
          change_type?: string
          created_at?: string
          days_remaining_in_cycle?: number
          effective_date?: string
          id?: string
          new_billing_cycle?: string
          new_monthly_revenue?: number
          new_tier?: string
          notes?: string
          previous_billing_cycle?: string
          previous_monthly_revenue?: number
          previous_tier?: string
          prorated_charge?: number
          prorated_credit?: number
          revenue_delta?: number
          user_email?: string
          user_id?: string
        }
        Relationships: []
      }
      trade_take_profits: {
        Row: {
          capital_amount: string
          capital_type: string
          created_at: string
          exit_price: string
          id: string
          status: string
          target_type: string
          target_value: string
          tp_number: number
          trade_id: string
          user_id: string
        }
        Insert: {
          capital_amount?: string
          capital_type?: string
          created_at?: string
          exit_price?: string
          id?: string
          status?: string
          target_type?: string
          target_value?: string
          tp_number?: number
          trade_id: string
          user_id: string
        }
        Update: {
          capital_amount?: string
          capital_type?: string
          created_at?: string
          exit_price?: string
          id?: string
          status?: string
          target_type?: string
          target_value?: string
          tp_number?: number
          trade_id?: string
          user_id?: string
        }
        Relationships: []
      }
      trades: {
        Row: {
          account_id: string | null
          call_put: string
          category: string
          commission: string
          commission_type: string
          created_at: string
          direction: string
          emotional_state: string
          entry_price: string
          exit_price: string
          expiry_date: string | null
          id: string
          is_option: boolean
          is_staking: boolean
          max_loss: string
          max_profit: string
          notes: string
          option_strategy: string
          pair: string
          pnl: string
          self_reflection: string
          staking_amount: string
          staking_apr: string
          staking_date: string | null
          staking_returns: string
          staking_returns_type: string
          staking_type: string
          stop_loss: string
          strike_1: string
          strike_2: string
          trade_date: string
          trade_status: string
          trade_time: string
          trade_type: string
          user_id: string
        }
        Insert: {
          account_id?: string | null
          call_put?: string
          category?: string
          commission?: string
          commission_type?: string
          created_at?: string
          direction: string
          emotional_state?: string
          entry_price: string
          exit_price?: string
          expiry_date?: string | null
          id?: string
          is_option?: boolean
          is_staking?: boolean
          max_loss?: string
          max_profit?: string
          notes?: string
          option_strategy?: string
          pair: string
          pnl?: string
          self_reflection?: string
          staking_amount?: string
          staking_apr?: string
          staking_date?: string | null
          staking_returns?: string
          staking_returns_type?: string
          staking_type?: string
          stop_loss?: string
          strike_1?: string
          strike_2?: string
          trade_date?: string
          trade_status?: string
          trade_time?: string
          trade_type?: string
          user_id: string
        }
        Update: {
          account_id?: string | null
          call_put?: string
          category?: string
          commission?: string
          commission_type?: string
          created_at?: string
          direction?: string
          emotional_state?: string
          entry_price?: string
          exit_price?: string
          expiry_date?: string | null
          id?: string
          is_option?: boolean
          is_staking?: boolean
          max_loss?: string
          max_profit?: string
          notes?: string
          option_strategy?: string
          pair?: string
          pnl?: string
          self_reflection?: string
          staking_amount?: string
          staking_apr?: string
          staking_date?: string | null
          staking_returns?: string
          staking_returns_type?: string
          staking_type?: string
          stop_loss?: string
          strike_1?: string
          strike_2?: string
          trade_date?: string
          trade_status?: string
          trade_time?: string
          trade_type?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "trades_account_id_fkey"
            columns: ["account_id"]
            isOneToOne: false
            referencedRelation: "trading_accounts"
            referencedColumns: ["id"]
          },
        ]
      }
      trading_accounts: {
        Row: {
          account_purpose: string
          bubble_color: string
          created_at: string
          currency: string
          id: string
          initial_capital: number
          is_locked: boolean
          name: string
          trading_platform: string
          updated_at: string
          user_id: string
        }
        Insert: {
          account_purpose?: string
          bubble_color?: string
          created_at?: string
          currency?: string
          id?: string
          initial_capital?: number
          is_locked?: boolean
          name: string
          trading_platform?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          account_purpose?: string
          bubble_color?: string
          created_at?: string
          currency?: string
          id?: string
          initial_capital?: number
          is_locked?: boolean
          name?: string
          trading_platform?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      trial_signups: {
        Row: {
          country_code: string
          created_at: string
          email: string
          full_name: string
          id: string
          is_converted: boolean
          last_drip_day: number
          last_email_sent_at: string | null
          phone: string
          trial_end: string
          trial_start: string
          user_id: string
          utm_campaign: string
          utm_content: string
          utm_medium: string
          utm_source: string
          utm_term: string
        }
        Insert: {
          country_code?: string
          created_at?: string
          email?: string
          full_name?: string
          id?: string
          is_converted?: boolean
          last_drip_day?: number
          last_email_sent_at?: string | null
          phone?: string
          trial_end?: string
          trial_start?: string
          user_id: string
          utm_campaign?: string
          utm_content?: string
          utm_medium?: string
          utm_source?: string
          utm_term?: string
        }
        Update: {
          country_code?: string
          created_at?: string
          email?: string
          full_name?: string
          id?: string
          is_converted?: boolean
          last_drip_day?: number
          last_email_sent_at?: string | null
          phone?: string
          trial_end?: string
          trial_start?: string
          user_id?: string
          utm_campaign?: string
          utm_content?: string
          utm_medium?: string
          utm_source?: string
          utm_term?: string
        }
        Relationships: []
      }
      user_activity_events: {
        Row: {
          created_at: string
          element: string
          event_type: string
          id: string
          metadata: Json
          page_url: string
          section: string
          user_id: string
        }
        Insert: {
          created_at?: string
          element?: string
          event_type?: string
          id?: string
          metadata?: Json
          page_url?: string
          section?: string
          user_id: string
        }
        Update: {
          created_at?: string
          element?: string
          event_type?: string
          id?: string
          metadata?: Json
          page_url?: string
          section?: string
          user_id?: string
        }
        Relationships: []
      }
      user_campaign_assignments: {
        Row: {
          assigned_by: string
          campaign_id: string
          created_at: string
          id: string
          source: string
          user_id: string
        }
        Insert: {
          assigned_by: string
          campaign_id: string
          created_at?: string
          id?: string
          source?: string
          user_id: string
        }
        Update: {
          assigned_by?: string
          campaign_id?: string
          created_at?: string
          id?: string
          source?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_campaign_assignments_campaign_id_fkey"
            columns: ["campaign_id"]
            isOneToOne: false
            referencedRelation: "admin_campaigns"
            referencedColumns: ["id"]
          },
        ]
      }
      user_quotes: {
        Row: {
          color: string
          created_at: string
          display_mode: string
          display_pages: Json
          id: string
          quote: string
          updated_at: string
          use_custom_quote: boolean
          user_id: string
        }
        Insert: {
          color?: string
          created_at?: string
          display_mode?: string
          display_pages?: Json
          id?: string
          quote?: string
          updated_at?: string
          use_custom_quote?: boolean
          user_id: string
        }
        Update: {
          color?: string
          created_at?: string
          display_mode?: string
          display_pages?: Json
          id?: string
          quote?: string
          updated_at?: string
          use_custom_quote?: boolean
          user_id?: string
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
        Insert: {
          created_at?: string
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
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
      user_suspensions: {
        Row: {
          created_at: string
          id: string
          is_active: boolean
          lifted_at: string | null
          reason: string
          suspended_by: string
          suspension_type: string
          user_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          is_active?: boolean
          lifted_at?: string | null
          reason?: string
          suspended_by: string
          suspension_type?: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          is_active?: boolean
          lifted_at?: string | null
          reason?: string
          suspended_by?: string
          suspension_type?: string
          user_id?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      admin_lookup_admin_by_email: {
        Args: { lookup_email: string }
        Returns: string
      }
      create_shared_account_notification: {
        Args: {
          p_account_id: string
          p_message: string
          p_title: string
          p_user_id: string
        }
        Returns: undefined
      }
      delete_email: {
        Args: { message_id: number; queue_name: string }
        Returns: boolean
      }
      enqueue_email: {
        Args: { payload: Json; queue_name: string }
        Returns: number
      }
      find_user_by_email: { Args: { lookup_email: string }; Returns: string }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      move_to_dlq: {
        Args: {
          dlq_name: string
          message_id: number
          payload: Json
          source_queue: string
        }
        Returns: number
      }
      read_email_batch: {
        Args: { batch_size: number; queue_name: string; vt: number }
        Returns: {
          message: Json
          msg_id: number
          read_ct: number
        }[]
      }
    }
    Enums: {
      app_role: "admin" | "moderator" | "user"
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never,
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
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
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never,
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
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never,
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
      app_role: ["admin", "moderator", "user"],
    },
  },
} as const
