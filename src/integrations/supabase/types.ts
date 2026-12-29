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
      audit_logs: {
        Row: {
          action: string
          admin_id: string | null
          created_at: string
          id: string
        }
        ComputedFields: never
        Insert: {
          action: string
          admin_id?: string | null
          created_at?: string
          id?: string
        }
        Update: {
          action?: string
          admin_id?: string | null
          created_at?: string
          id?: string
        }
        Relationships: []
      }
      blog_posts: {
        Row: {
          body: string | null
          categories: string[] | null
          created_at: string
          excerpt: string | null
          featured_image_alt: string | null
          featured_image_url: string | null
          id: string
          meta_description: string | null
          published_at: string | null
          slug: string
          status: string
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          body?: string | null
          categories?: string[] | null
          created_at?: string
          excerpt?: string | null
          featured_image_alt?: string | null
          featured_image_url?: string | null
          id?: string
          meta_description?: string | null
          published_at?: string | null
          slug: string
          status?: string
          title: string
          updated_at?: string
        }
        Update: {
          body?: string | null
          categories?: string[] | null
          created_at?: string
          excerpt?: string | null
          featured_image_alt?: string | null
          featured_image_url?: string | null
          id?: string
          meta_description?: string | null
          published_at?: string | null
          slug?: string
          status?: string
          title?: string
          updated_at?: string
        }
        Relationships: []
      }
      contact_submissions: {
        Row: {
          company_name: string
          created_at: string
          email: string
          first_name: string
          id: string
          interested_in: string[] | null
          last_name: string | null
          position: string | null
          preferred_timeline: string | null
          questions: string
          role: string | null
        }
        ComputedFields: never
        Insert: {
          company_name: string
          created_at?: string
          email: string
          first_name: string
          id?: string
          interested_in?: string[] | null
          last_name?: string | null
          position?: string | null
          preferred_timeline?: string | null
          questions: string
          role?: string | null
        }
        Update: {
          company_name?: string
          created_at?: string
          email?: string
          first_name?: string
          id?: string
          interested_in?: string[] | null
          last_name?: string | null
          position?: string | null
          preferred_timeline?: string | null
          questions?: string
          role?: string | null
        }
        Relationships: []
      }
      cron_abuse_alerts: {
        Row: {
          alert_window_end: string
          alert_window_start: string
          created_at: string
          details: Json | null
          failure_count: number
          id: number
        }
        ComputedFields: never
        Insert: {
          alert_window_end: string
          alert_window_start: string
          created_at?: string
          details?: Json | null
          failure_count: number
          id?: number
        }
        Update: {
          alert_window_end?: string
          alert_window_start?: string
          created_at?: string
          details?: Json | null
          failure_count?: number
          id?: number
        }
        Relationships: []
      }
      cron_auth_failures: {
        Row: {
          created_at: string
          function_name: string
          id: number
          ip_address: string | null
          user_agent: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          function_name: string
          id?: number
          ip_address?: string | null
          user_agent?: string | null
        }
        Update: {
          created_at?: string
          function_name?: string
          id?: number
          ip_address?: string | null
          user_agent?: string | null
        }
        Relationships: []
      }
      discount_codes: {
        Row: {
          applies_to: string
          code: string
          created_at: string
          discount_type: string
          discount_value: number
          expiry_date: string | null
          id: string
          is_active: boolean
          max_uses: number | null
          percent_off: number
          product_id: string | null
          uses_count: number
          uses_remaining: number | null
        }
        ComputedFields: never
        Insert: {
          applies_to?: string
          code: string
          created_at?: string
          discount_type?: string
          discount_value?: number
          expiry_date?: string | null
          id?: string
          is_active?: boolean
          max_uses?: number | null
          percent_off?: number
          product_id?: string | null
          uses_count?: number
          uses_remaining?: number | null
        }
        Update: {
          applies_to?: string
          code?: string
          created_at?: string
          discount_type?: string
          discount_value?: number
          expiry_date?: string | null
          id?: string
          is_active?: boolean
          max_uses?: number | null
          percent_off?: number
          product_id?: string | null
          uses_count?: number
          uses_remaining?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "discount_codes_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
        ]
      }
      download_count_ledger: {
        Row: {
          counted_hour: string
          resource_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          counted_hour: string
          resource_id: string
          user_id: string
        }
        Update: {
          counted_hour?: string
          resource_id?: string
          user_id?: string
        }
        Relationships: []
      }
      email_campaigns: {
        Row: {
          audience: string
          body: string | null
          created_at: string
          id: string
          recipient_count: number | null
          sent_at: string | null
          subject: string
        }
        ComputedFields: never
        Insert: {
          audience?: string
          body?: string | null
          created_at?: string
          id?: string
          recipient_count?: number | null
          sent_at?: string | null
          subject: string
        }
        Update: {
          audience?: string
          body?: string | null
          created_at?: string
          id?: string
          recipient_count?: number | null
          sent_at?: string | null
          subject?: string
        }
        Relationships: []
      }
      email_rate_limits: {
        Row: {
          bucket: string
          created_at: string
          id: number
          key_hash: string
        }
        ComputedFields: never
        Insert: {
          bucket: string
          created_at?: string
          id?: number
          key_hash: string
        }
        Update: {
          bucket?: string
          created_at?: string
          id?: number
          key_hash?: string
        }
        Relationships: []
      }
      email_send_log: {
        Row: {
          clicked_at: string | null
          created_at: string
          error_message: string | null
          id: string
          message_id: string | null
          metadata: Json | null
          opened_at: string | null
          recipient_email: string
          status: string
          template_name: string
        }
        ComputedFields: never
        Insert: {
          clicked_at?: string | null
          created_at?: string
          error_message?: string | null
          id?: string
          message_id?: string | null
          metadata?: Json | null
          opened_at?: string | null
          recipient_email: string
          status: string
          template_name: string
        }
        Update: {
          clicked_at?: string | null
          created_at?: string
          error_message?: string | null
          id?: string
          message_id?: string | null
          metadata?: Json | null
          opened_at?: string | null
          recipient_email?: string
          status?: string
          template_name?: string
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
        ComputedFields: never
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
        ComputedFields: never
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
      emailoctopus_synced_users: {
        Row: {
          synced_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          synced_at?: string
          user_id: string
        }
        Update: {
          synced_at?: string
          user_id?: string
        }
        Relationships: []
      }
      founder_claims: {
        Row: {
          additional_notes: string | null
          founder_slot_number: number | null
          fulfilled_at: string | null
          id: string
          inscription_note: string | null
          inscription_to: string
          merch_size: string | null
          recipient_name: string
          shipping_city: string
          shipping_country: string
          shipping_phone: string | null
          shipping_postal_code: string
          shipping_region: string
          shipping_street: string
          shipping_street2: string | null
          status: string
          submitted_at: string
          updated_at: string
          waitlist_id: string
        }
        ComputedFields: never
        Insert: {
          additional_notes?: string | null
          founder_slot_number?: number | null
          fulfilled_at?: string | null
          id?: string
          inscription_note?: string | null
          inscription_to: string
          merch_size?: string | null
          recipient_name: string
          shipping_city: string
          shipping_country: string
          shipping_phone?: string | null
          shipping_postal_code: string
          shipping_region: string
          shipping_street: string
          shipping_street2?: string | null
          status?: string
          submitted_at?: string
          updated_at?: string
          waitlist_id: string
        }
        Update: {
          additional_notes?: string | null
          founder_slot_number?: number | null
          fulfilled_at?: string | null
          id?: string
          inscription_note?: string | null
          inscription_to?: string
          merch_size?: string | null
          recipient_name?: string
          shipping_city?: string
          shipping_country?: string
          shipping_phone?: string | null
          shipping_postal_code?: string
          shipping_region?: string
          shipping_street?: string
          shipping_street2?: string | null
          status?: string
          submitted_at?: string
          updated_at?: string
          waitlist_id?: string
        }
        Relationships: []
      }
      gelato_products: {
        Row: {
          created_at: string
          description: string | null
          gelato_updated_at: string | null
          handle: string | null
          id: string
          image_url: string | null
          is_ready_to_publish: boolean
          last_synced_at: string
          published_at: string | null
          removed_at: string | null
          shop_product_id: string | null
          status: string | null
          store_id: string
          tags: string[]
          thumbnail_url: string | null
          title: string
          variant_options: NonNullable<Json>
          variants: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          description?: string | null
          gelato_updated_at?: string | null
          handle?: string | null
          id: string
          image_url?: string | null
          is_ready_to_publish?: boolean
          last_synced_at?: string
          published_at?: string | null
          removed_at?: string | null
          shop_product_id?: string | null
          status?: string | null
          store_id: string
          tags?: string[]
          thumbnail_url?: string | null
          title: string
          variant_options?: NonNullable<Json>
          variants?: NonNullable<Json>
        }
        Update: {
          created_at?: string
          description?: string | null
          gelato_updated_at?: string | null
          handle?: string | null
          id?: string
          image_url?: string | null
          is_ready_to_publish?: boolean
          last_synced_at?: string
          published_at?: string | null
          removed_at?: string | null
          shop_product_id?: string | null
          status?: string | null
          store_id?: string
          tags?: string[]
          thumbnail_url?: string | null
          title?: string
          variant_options?: NonNullable<Json>
          variants?: NonNullable<Json>
        }
        Relationships: []
      }
      gelato_sync_runs: {
        Row: {
          error_category: string | null
          finished_at: string | null
          id: string
          product_count: number | null
          removed_count: number | null
          started_at: string
          status: string
          trigger_source: string
        }
        ComputedFields: never
        Insert: {
          error_category?: string | null
          finished_at?: string | null
          id?: string
          product_count?: number | null
          removed_count?: number | null
          started_at?: string
          status?: string
          trigger_source: string
        }
        Update: {
          error_category?: string | null
          finished_at?: string | null
          id?: string
          product_count?: number | null
          removed_count?: number | null
          started_at?: string
          status?: string
          trigger_source?: string
        }
        Relationships: []
      }
      lead_captures: {
        Row: {
          created_at: string
          email: string
          id: string
          name: string
          organization_name: string | null
          role: string | null
          source: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          email: string
          id?: string
          name: string
          organization_name?: string | null
          role?: string | null
          source?: string | null
        }
        Update: {
          created_at?: string
          email?: string
          id?: string
          name?: string
          organization_name?: string | null
          role?: string | null
          source?: string | null
        }
        Relationships: []
      }
      merch_orders: {
        Row: {
          approved_at: string | null
          approved_by: string | null
          created_at: string
          currency: string | null
          customer_email: string | null
          customer_name: string | null
          failure_category: string | null
          financial_status: string | null
          gelato_checked_at: string | null
          gelato_order_id: string | null
          gelato_order_type: string | null
          gelato_status: string | null
          id: string
          items: NonNullable<Json>
          order_name: string | null
          ordered_at: string | null
          paid_at: string | null
          region: string | null
          shipment_method_uid: string | null
          shipping_address: Json | null
          shipping_amount: number | null
          shopify_order_id: string | null
          source: string
          status: string
          stripe_payment_intent_id: string | null
          stripe_session_id: string | null
          subtotal_amount: number | null
          total_amount: number | null
          total_price: number | null
          tracking: NonNullable<Json>
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          approved_at?: string | null
          approved_by?: string | null
          created_at?: string
          currency?: string | null
          customer_email?: string | null
          customer_name?: string | null
          failure_category?: string | null
          financial_status?: string | null
          gelato_checked_at?: string | null
          gelato_order_id?: string | null
          gelato_order_type?: string | null
          gelato_status?: string | null
          id?: string
          items?: NonNullable<Json>
          order_name?: string | null
          ordered_at?: string | null
          paid_at?: string | null
          region?: string | null
          shipment_method_uid?: string | null
          shipping_address?: Json | null
          shipping_amount?: number | null
          shopify_order_id?: string | null
          source?: string
          status?: string
          stripe_payment_intent_id?: string | null
          stripe_session_id?: string | null
          subtotal_amount?: number | null
          total_amount?: number | null
          total_price?: number | null
          tracking?: NonNullable<Json>
          updated_at?: string
        }
        Update: {
          approved_at?: string | null
          approved_by?: string | null
          created_at?: string
          currency?: string | null
          customer_email?: string | null
          customer_name?: string | null
          failure_category?: string | null
          financial_status?: string | null
          gelato_checked_at?: string | null
          gelato_order_id?: string | null
          gelato_order_type?: string | null
          gelato_status?: string | null
          id?: string
          items?: NonNullable<Json>
          order_name?: string | null
          ordered_at?: string | null
          paid_at?: string | null
          region?: string | null
          shipment_method_uid?: string | null
          shipping_address?: Json | null
          shipping_amount?: number | null
          shopify_order_id?: string | null
          source?: string
          status?: string
          stripe_payment_intent_id?: string | null
          stripe_session_id?: string | null
          subtotal_amount?: number | null
          total_amount?: number | null
          total_price?: number | null
          tracking?: NonNullable<Json>
          updated_at?: string
        }
        Relationships: []
      }
      merch_products: {
        Row: {
          created_at: string
          description: string | null
          handle: string
          id: string
          images: NonNullable<Json>
          is_active: boolean
          kind: string
          options: NonNullable<Json>
          sort_order: number
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          description?: string | null
          handle: string
          id: string
          images?: NonNullable<Json>
          is_active?: boolean
          kind?: string
          options?: NonNullable<Json>
          sort_order?: number
          title: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          description?: string | null
          handle?: string
          id?: string
          images?: NonNullable<Json>
          is_active?: boolean
          kind?: string
          options?: NonNullable<Json>
          sort_order?: number
          title?: string
          updated_at?: string
        }
        Relationships: []
      }
      merch_variant_files: {
        Row: {
          confirmed_at: string | null
          confirmed_by: string | null
          design_id: string | null
          files: NonNullable<Json>
          page_count: number | null
          paused_at: string | null
          product_uid: string | null
          proof_reference: string | null
          updated_at: string
          variant_id: string
        }
        ComputedFields: never
        Insert: {
          confirmed_at?: string | null
          confirmed_by?: string | null
          design_id?: string | null
          files: NonNullable<Json>
          page_count?: number | null
          paused_at?: string | null
          product_uid?: string | null
          proof_reference?: string | null
          updated_at?: string
          variant_id: string
        }
        Update: {
          confirmed_at?: string | null
          confirmed_by?: string | null
          design_id?: string | null
          files?: NonNullable<Json>
          page_count?: number | null
          paused_at?: string | null
          product_uid?: string | null
          proof_reference?: string | null
          updated_at?: string
          variant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "merch_variant_files_variant_id_fkey"
            columns: ["variant_id"]
            isOneToOne: true
            referencedRelation: "merch_variants"
            referencedColumns: ["id"]
          },
        ]
      }
      merch_variants: {
        Row: {
          created_at: string
          id: string
          images: NonNullable<Json>
          is_active: boolean
          legacy_shop_variant_id: string | null
          prices: NonNullable<Json>
          print_ready: boolean
          product_id: string
          product_uid: string
          selected_options: NonNullable<Json>
          sort_order: number
          title: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id: string
          images?: NonNullable<Json>
          is_active?: boolean
          legacy_shop_variant_id?: string | null
          prices?: NonNullable<Json>
          print_ready?: boolean
          product_id: string
          product_uid: string
          selected_options?: NonNullable<Json>
          sort_order?: number
          title: string
        }
        Update: {
          created_at?: string
          id?: string
          images?: NonNullable<Json>
          is_active?: boolean
          legacy_shop_variant_id?: string | null
          prices?: NonNullable<Json>
          print_ready?: boolean
          product_id?: string
          product_uid?: string
          selected_options?: NonNullable<Json>
          sort_order?: number
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "merch_variants_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "merch_products"
            referencedColumns: ["id"]
          },
        ]
      }
      newsletter_consents: {
        Row: {
          checkbox_text: string
          consented: boolean
          created_at: string
          email: string
          helper_text: string | null
          id: string
          source: string
          user_id: string | null
          waitlist_id: string | null
          wording_version: string
        }
        ComputedFields: never
        Insert: {
          checkbox_text: string
          consented: boolean
          created_at?: string
          email: string
          helper_text?: string | null
          id?: string
          source: string
          user_id?: string | null
          waitlist_id?: string | null
          wording_version: string
        }
        Update: {
          checkbox_text?: string
          consented?: boolean
          created_at?: string
          email?: string
          helper_text?: string | null
          id?: string
          source?: string
          user_id?: string | null
          waitlist_id?: string | null
          wording_version?: string
        }
        Relationships: [
          {
            foreignKeyName: "newsletter_consents_waitlist_id_fkey"
            columns: ["waitlist_id"]
            isOneToOne: false
            referencedRelation: "storybuilders_waitlist"
            referencedColumns: ["id"]
          },
        ]
      }
      newsletter_welcome_delivery: {
        Row: {
          attempts: number
          claimed_at: string
          email: string
          state: string
        }
        ComputedFields: never
        Insert: {
          attempts?: number
          claimed_at?: string
          email: string
          state: string
        }
        Update: {
          attempts?: number
          claimed_at?: string
          email?: string
          state?: string
        }
        Relationships: []
      }
      orders: {
        Row: {
          amount: number | null
          created_at: string
          customer_name: string | null
          email: string | null
          id: string
          product: string | null
          status: string
        }
        ComputedFields: never
        Insert: {
          amount?: number | null
          created_at?: string
          customer_name?: string | null
          email?: string | null
          id?: string
          product?: string | null
          status?: string
        }
        Update: {
          amount?: number | null
          created_at?: string
          customer_name?: string | null
          email?: string | null
          id?: string
          product?: string | null
          status?: string
        }
        Relationships: []
      }
      print_orders: {
        Row: {
          artwork: Json | null
          callback_key_hash: string | null
          copies: number | null
          created_at: string
          created_by: string | null
          delivery_address: Json | null
          failure_category: string | null
          id: string
          mode: string
          product_label: string
          provider_checked_at: string | null
          provider_issues: Json | null
          provider_order_id: string | null
          provider_order_number: string | null
          provider_status: string | null
          provider_status_reason: string | null
          reviewed_by: string | null
          source_order_id: string
          source_system: string
          status: string
          sub_product_id: number
          submitted_at: string | null
          tracking: Json | null
          universal_key: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          artwork?: Json | null
          callback_key_hash?: string | null
          copies?: number | null
          created_at?: string
          created_by?: string | null
          delivery_address?: Json | null
          failure_category?: string | null
          id?: string
          mode?: string
          product_label: string
          provider_checked_at?: string | null
          provider_issues?: Json | null
          provider_order_id?: string | null
          provider_order_number?: string | null
          provider_status?: string | null
          provider_status_reason?: string | null
          reviewed_by?: string | null
          source_order_id: string
          source_system: string
          status?: string
          sub_product_id?: number
          submitted_at?: string | null
          tracking?: Json | null
          universal_key?: string | null
          updated_at?: string
        }
        Update: {
          artwork?: Json | null
          callback_key_hash?: string | null
          copies?: number | null
          created_at?: string
          created_by?: string | null
          delivery_address?: Json | null
          failure_category?: string | null
          id?: string
          mode?: string
          product_label?: string
          provider_checked_at?: string | null
          provider_issues?: Json | null
          provider_order_id?: string | null
          provider_order_number?: string | null
          provider_status?: string | null
          provider_status_reason?: string | null
          reviewed_by?: string | null
          source_order_id?: string
          source_system?: string
          status?: string
          sub_product_id?: number
          submitted_at?: string | null
          tracking?: Json | null
          universal_key?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      products: {
        Row: {
          created_at: string
          currency: string
          id: string
          is_active: boolean
          price: number
          resource_id: string
          stripe_price_id: string | null
          tax_rate: number | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          currency?: string
          id?: string
          is_active?: boolean
          price?: number
          resource_id: string
          stripe_price_id?: string | null
          tax_rate?: number | null
        }
        Update: {
          created_at?: string
          currency?: string
          id?: string
          is_active?: boolean
          price?: number
          resource_id?: string
          stripe_price_id?: string | null
          tax_rate?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "products_resource_id_fkey"
            columns: ["resource_id"]
            isOneToOne: true
            referencedRelation: "resources"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          age_range: Database["public"]["Enums"]["age_range"] | null
          country: string | null
          created_at: string
          first_name: string
          id: string
          interests: string[] | null
          job_title: string | null
          last_name: string | null
          organization_name: string | null
          referred_by: string | null
          resource_wish: string | null
          role: Database["public"]["Enums"]["user_role"]
          updated_at: string
          welcome_dismissed: boolean
        }
        ComputedFields: never
        Insert: {
          age_range?: Database["public"]["Enums"]["age_range"] | null
          country?: string | null
          created_at?: string
          first_name: string
          id: string
          interests?: string[] | null
          job_title?: string | null
          last_name?: string | null
          organization_name?: string | null
          referred_by?: string | null
          resource_wish?: string | null
          role?: Database["public"]["Enums"]["user_role"]
          updated_at?: string
          welcome_dismissed?: boolean
        }
        Update: {
          age_range?: Database["public"]["Enums"]["age_range"] | null
          country?: string | null
          created_at?: string
          first_name?: string
          id?: string
          interests?: string[] | null
          job_title?: string | null
          last_name?: string | null
          organization_name?: string | null
          referred_by?: string | null
          resource_wish?: string | null
          role?: Database["public"]["Enums"]["user_role"]
          updated_at?: string
          welcome_dismissed?: boolean
        }
        Relationships: []
      }
      purchases: {
        Row: {
          access_change_reason: string | null
          access_changed_at: string | null
          access_status: string
          access_token_version: number
          amount_paid: number
          amount_refunded: number
          confirmation_email_attempts: number
          confirmation_email_claimed_at: string | null
          confirmation_email_last_error: string | null
          confirmation_email_sent_at: string | null
          confirmation_email_status: string
          currency: string
          customer_email: string | null
          id: string
          product_id: string
          purchased_at: string
          refunded_at: string | null
          resource_id: string
          status: string
          stripe_checkout_session_id: string | null
          stripe_payment_intent_id: string | null
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          access_change_reason?: string | null
          access_changed_at?: string | null
          access_status?: string
          access_token_version?: number
          amount_paid?: number
          amount_refunded?: number
          confirmation_email_attempts?: number
          confirmation_email_claimed_at?: string | null
          confirmation_email_last_error?: string | null
          confirmation_email_sent_at?: string | null
          confirmation_email_status?: string
          currency?: string
          customer_email?: string | null
          id?: string
          product_id: string
          purchased_at?: string
          refunded_at?: string | null
          resource_id: string
          status?: string
          stripe_checkout_session_id?: string | null
          stripe_payment_intent_id?: string | null
          user_id?: string | null
        }
        Update: {
          access_change_reason?: string | null
          access_changed_at?: string | null
          access_status?: string
          access_token_version?: number
          amount_paid?: number
          amount_refunded?: number
          confirmation_email_attempts?: number
          confirmation_email_claimed_at?: string | null
          confirmation_email_last_error?: string | null
          confirmation_email_sent_at?: string | null
          confirmation_email_status?: string
          currency?: string
          customer_email?: string | null
          id?: string
          product_id?: string
          purchased_at?: string
          refunded_at?: string | null
          resource_id?: string
          status?: string
          stripe_checkout_session_id?: string | null
          stripe_payment_intent_id?: string | null
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "purchases_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "purchases_resource_id_fkey"
            columns: ["resource_id"]
            isOneToOne: false
            referencedRelation: "resources"
            referencedColumns: ["id"]
          },
        ]
      }
      referral_awards: {
        Row: {
          created_at: string
          points_awarded: number | null
          professional_bonus_awarded_at: string | null
          professional_bonus_multiplier: number | null
          professional_bonus_points: number | null
          referred_id: string
          referrer_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          points_awarded?: number | null
          professional_bonus_awarded_at?: string | null
          professional_bonus_multiplier?: number | null
          professional_bonus_points?: number | null
          referred_id: string
          referrer_id?: string | null
        }
        Update: {
          created_at?: string
          points_awarded?: number | null
          professional_bonus_awarded_at?: string | null
          professional_bonus_multiplier?: number | null
          professional_bonus_points?: number | null
          referred_id?: string
          referrer_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "referral_awards_referred_id_fkey"
            columns: ["referred_id"]
            isOneToOne: true
            referencedRelation: "storybuilders_waitlist"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "referral_awards_referrer_id_fkey"
            columns: ["referrer_id"]
            isOneToOne: false
            referencedRelation: "storybuilders_waitlist"
            referencedColumns: ["id"]
          },
        ]
      }
      referral_clicks: {
        Row: {
          click_date: string
          created_at: string
          id: string
          ip_address: string
          referral_code: string
        }
        ComputedFields: never
        Insert: {
          click_date?: string
          created_at?: string
          id?: string
          ip_address: string
          referral_code: string
        }
        Update: {
          click_date?: string
          created_at?: string
          id?: string
          ip_address?: string
          referral_code?: string
        }
        Relationships: []
      }
      resource_private_files: {
        Row: {
          created_at: string
          resource_id: string
          storage_path: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          resource_id: string
          storage_path: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          resource_id?: string
          storage_path?: string
          updated_at?: string
        }
        Relationships: []
      }
      resource_requests: {
        Row: {
          audience: string
          context: string | null
          created_at: string
          id: string
          status: string
          topic: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          audience: string
          context?: string | null
          created_at?: string
          id?: string
          status?: string
          topic: string
          user_id: string
        }
        Update: {
          audience?: string
          context?: string | null
          created_at?: string
          id?: string
          status?: string
          topic?: string
          user_id?: string
        }
        Relationships: []
      }
      resources: {
        Row: {
          age_ranges: string[] | null
          created_at: string
          description: string | null
          download_count: number | null
          file_format: string | null
          file_url: string | null
          great_for: string[] | null
          id: string
          is_private: boolean
          is_published: boolean
          languages: string[] | null
          long_description: string | null
          page_count: number | null
          resource_type: Database["public"]["Enums"]["resource_type"]
          roles: string[] | null
          sample_images: string[] | null
          settings: string[] | null
          thumbnail_url: string | null
          title: string
          translation_group_id: string | null
        }
        ComputedFields: never
        Insert: {
          age_ranges?: string[] | null
          created_at?: string
          description?: string | null
          download_count?: number | null
          file_format?: string | null
          file_url?: string | null
          great_for?: string[] | null
          id?: string
          is_private?: boolean
          is_published?: boolean
          languages?: string[] | null
          long_description?: string | null
          page_count?: number | null
          resource_type: Database["public"]["Enums"]["resource_type"]
          roles?: string[] | null
          sample_images?: string[] | null
          settings?: string[] | null
          thumbnail_url?: string | null
          title: string
          translation_group_id?: string | null
        }
        Update: {
          age_ranges?: string[] | null
          created_at?: string
          description?: string | null
          download_count?: number | null
          file_format?: string | null
          file_url?: string | null
          great_for?: string[] | null
          id?: string
          is_private?: boolean
          is_published?: boolean
          languages?: string[] | null
          long_description?: string | null
          page_count?: number | null
          resource_type?: Database["public"]["Enums"]["resource_type"]
          roles?: string[] | null
          sample_images?: string[] | null
          settings?: string[] | null
          thumbnail_url?: string | null
          title?: string
          translation_group_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "resources_translation_group_id_fkey"
            columns: ["translation_group_id"]
            isOneToOne: false
            referencedRelation: "resources"
            referencedColumns: ["id"]
          },
        ]
      }
      saved_resources: {
        Row: {
          id: string
          resource_id: string
          saved_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          resource_id: string
          saved_at?: string
          user_id: string
        }
        Update: {
          id?: string
          resource_id?: string
          saved_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "saved_resources_resource_id_fkey"
            columns: ["resource_id"]
            isOneToOne: false
            referencedRelation: "resources"
            referencedColumns: ["id"]
          },
        ]
      }
      share_events: {
        Row: {
          id: string
          resource_id: string
          shared_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          resource_id: string
          shared_at?: string
          user_id: string
        }
        Update: {
          id?: string
          resource_id?: string
          shared_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "share_events_resource_id_fkey"
            columns: ["resource_id"]
            isOneToOne: false
            referencedRelation: "resources"
            referencedColumns: ["id"]
          },
        ]
      }
      storybuilders_waitlist: {
        Row: {
          automated_email_hold_at: string | null
          child_age: number | null
          click_count: number
          clicks_today: number
          created_at: string
          deleted_at: string | null
          deleted_by: string | null
          deleted_reason: string | null
          email: string
          email_verified: boolean
          email2_sent_at: string | null
          email3_sent_at: string | null
          email4_sent_at: string | null
          email5_sent_at: string | null
          email6_sent_at: string | null
          email7_sent_at: string | null
          first_referral_bonus_awarded: boolean
          first_share_bonus_awarded: boolean
          founder_scarcity_sent_at: string | null
          founder_slot_number: number | null
          hear_about: string | null
          hopes: string[] | null
          hopes_other: string | null
          id: string
          inactivity_email_sent_at: string | null
          invite_count: number
          is_speech_professional: boolean
          last_click_date: string | null
          last_points_earned_at: string | null
          last_share_at: string | null
          last_share_date: string | null
          name: string
          nudge_sent_for_tier: number | null
          points: number
          profile_completed_at: string | null
          referral_code: string
          referred_by_code: string | null
          rewards_claimed: NonNullable<Json>
          role: string | null
          role_other: string | null
          share_count: number
          shares_today: number
          social_claims: NonNullable<Json>
          speech_professional_claimed_at: string | null
          speech_professional_rejected: boolean
          speech_professional_verified: boolean
          verification_reminder_1_sent_at: string | null
          verification_reminder_2_sent_at: string | null
          verification_sent_at: string | null
          verification_token: string | null
          verified_at: string | null
          welcome_sent_at: string | null
        }
        ComputedFields: never
        Insert: {
          automated_email_hold_at?: string | null
          child_age?: number | null
          click_count?: number
          clicks_today?: number
          created_at?: string
          deleted_at?: string | null
          deleted_by?: string | null
          deleted_reason?: string | null
          email: string
          email_verified?: boolean
          email2_sent_at?: string | null
          email3_sent_at?: string | null
          email4_sent_at?: string | null
          email5_sent_at?: string | null
          email6_sent_at?: string | null
          email7_sent_at?: string | null
          first_referral_bonus_awarded?: boolean
          first_share_bonus_awarded?: boolean
          founder_scarcity_sent_at?: string | null
          founder_slot_number?: number | null
          hear_about?: string | null
          hopes?: string[] | null
          hopes_other?: string | null
          id?: string
          inactivity_email_sent_at?: string | null
          invite_count?: number
          is_speech_professional?: boolean
          last_click_date?: string | null
          last_points_earned_at?: string | null
          last_share_at?: string | null
          last_share_date?: string | null
          name: string
          nudge_sent_for_tier?: number | null
          points?: number
          profile_completed_at?: string | null
          referral_code: string
          referred_by_code?: string | null
          rewards_claimed?: NonNullable<Json>
          role?: string | null
          role_other?: string | null
          share_count?: number
          shares_today?: number
          social_claims?: NonNullable<Json>
          speech_professional_claimed_at?: string | null
          speech_professional_rejected?: boolean
          speech_professional_verified?: boolean
          verification_reminder_1_sent_at?: string | null
          verification_reminder_2_sent_at?: string | null
          verification_sent_at?: string | null
          verification_token?: string | null
          verified_at?: string | null
          welcome_sent_at?: string | null
        }
        Update: {
          automated_email_hold_at?: string | null
          child_age?: number | null
          click_count?: number
          clicks_today?: number
          created_at?: string
          deleted_at?: string | null
          deleted_by?: string | null
          deleted_reason?: string | null
          email?: string
          email_verified?: boolean
          email2_sent_at?: string | null
          email3_sent_at?: string | null
          email4_sent_at?: string | null
          email5_sent_at?: string | null
          email6_sent_at?: string | null
          email7_sent_at?: string | null
          first_referral_bonus_awarded?: boolean
          first_share_bonus_awarded?: boolean
          founder_scarcity_sent_at?: string | null
          founder_slot_number?: number | null
          hear_about?: string | null
          hopes?: string[] | null
          hopes_other?: string | null
          id?: string
          inactivity_email_sent_at?: string | null
          invite_count?: number
          is_speech_professional?: boolean
          last_click_date?: string | null
          last_points_earned_at?: string | null
          last_share_at?: string | null
          last_share_date?: string | null
          name?: string
          nudge_sent_for_tier?: number | null
          points?: number
          profile_completed_at?: string | null
          referral_code?: string
          referred_by_code?: string | null
          rewards_claimed?: NonNullable<Json>
          role?: string | null
          role_other?: string | null
          share_count?: number
          shares_today?: number
          social_claims?: NonNullable<Json>
          speech_professional_claimed_at?: string | null
          speech_professional_rejected?: boolean
          speech_professional_verified?: boolean
          verification_reminder_1_sent_at?: string | null
          verification_reminder_2_sent_at?: string | null
          verification_sent_at?: string | null
          verification_token?: string | null
          verified_at?: string | null
          welcome_sent_at?: string | null
        }
        Relationships: []
      }
      storypros_campaign_control: {
        Row: {
          closed_at: string | null
          created_at: string
          id: boolean
          registration_closed_at: string | null
          verification_grace_ends_at: string | null
        }
        ComputedFields: never
        Insert: {
          closed_at?: string | null
          created_at?: string
          id?: boolean
          registration_closed_at?: string | null
          verification_grace_ends_at?: string | null
        }
        Update: {
          closed_at?: string | null
          created_at?: string
          id?: boolean
          registration_closed_at?: string | null
          verification_grace_ends_at?: string | null
        }
        Relationships: []
      }
      storypros_launch_notifications: {
        Row: {
          consent_text_version: string
          email: string
          id: string
          name: string
          requested_at: string
          source: string
        }
        ComputedFields: never
        Insert: {
          consent_text_version?: string
          email: string
          id?: string
          name: string
          requested_at?: string
          source?: string
        }
        Update: {
          consent_text_version?: string
          email?: string
          id?: string
          name?: string
          requested_at?: string
          source?: string
        }
        Relationships: []
      }
      streaming_link_clicks: {
        Row: {
          created_at: string
          id: string
          source: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          source: string
        }
        Update: {
          created_at?: string
          id?: string
          source?: string
        }
        Relationships: []
      }
      suppressed_emails: {
        Row: {
          created_at: string
          email: string
          id: string
          reason: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          email: string
          id?: string
          reason?: string
        }
        Update: {
          created_at?: string
          email?: string
          id?: string
          reason?: string
        }
        Relationships: []
      }
      user_downloads: {
        Row: {
          downloaded_at: string
          id: string
          resource_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          downloaded_at?: string
          id?: string
          resource_id: string
          user_id: string
        }
        Update: {
          downloaded_at?: string
          id?: string
          resource_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_downloads_resource_id_fkey"
            columns: ["resource_id"]
            isOneToOne: false
            referencedRelation: "resources"
            referencedColumns: ["id"]
          },
        ]
      }
      user_notes: {
        Row: {
          created_at: string
          created_by: string | null
          id: string
          note: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          id?: string
          note: string
          user_id: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          id?: string
          note?: string
          user_id?: string
        }
        Relationships: []
      }
      user_resource_views: {
        Row: {
          id: string
          resource_id: string
          user_id: string
          viewed_at: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          resource_id: string
          user_id: string
          viewed_at?: string
        }
        Update: {
          id?: string
          resource_id?: string
          user_id?: string
          viewed_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_resource_views_resource_id_fkey"
            columns: ["resource_id"]
            isOneToOne: false
            referencedRelation: "resources"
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
      waitlist: {
        Row: {
          created_at: string
          email: string
          id: string
          name: string
          notes: string | null
          role: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          email: string
          id?: string
          name: string
          notes?: string | null
          role?: string | null
        }
        Update: {
          created_at?: string
          email?: string
          id?: string
          name?: string
          notes?: string | null
          role?: string | null
        }
        Relationships: []
      }
      waitlist_healthcheck_runs: {
        Row: {
          alert_send_error: string | null
          alert_sent: boolean
          checks_tripped: NonNullable<Json>
          id: string
          ran_at: string
        }
        ComputedFields: never
        Insert: {
          alert_send_error?: string | null
          alert_sent?: boolean
          checks_tripped?: NonNullable<Json>
          id?: string
          ran_at?: string
        }
        Update: {
          alert_send_error?: string | null
          alert_sent?: boolean
          checks_tripped?: NonNullable<Json>
          id?: string
          ran_at?: string
        }
        Relationships: []
      }
      waitlist_healthcheck_state: {
        Row: {
          check1_last_alert_at: string | null
          check2_last_alert_at: string | null
          check3_last_alert_at: string | null
          check4_last_alert_at: string | null
          id: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          check1_last_alert_at?: string | null
          check2_last_alert_at?: string | null
          check3_last_alert_at?: string | null
          check4_last_alert_at?: string | null
          id?: number
          updated_at?: string
        }
        Update: {
          check1_last_alert_at?: string | null
          check2_last_alert_at?: string | null
          check3_last_alert_at?: string | null
          check4_last_alert_at?: string | null
          id?: number
          updated_at?: string
        }
        Relationships: []
      }
      waitlist_recovery_attempts: {
        Row: {
          attempted_at: string
          id: string
          ip_address: string
        }
        ComputedFields: never
        Insert: {
          attempted_at?: string
          id?: string
          ip_address: string
        }
        Update: {
          attempted_at?: string
          id?: string
          ip_address?: string
        }
        Relationships: []
      }
      waitlist_suggestion_votes: {
        Row: {
          created_at: string
          id: string
          suggestion_id: string
          waitlist_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          suggestion_id: string
          waitlist_id: string
        }
        Update: {
          created_at?: string
          id?: string
          suggestion_id?: string
          waitlist_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "waitlist_suggestion_votes_suggestion_id_fkey"
            columns: ["suggestion_id"]
            isOneToOne: false
            referencedRelation: "waitlist_suggestions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "waitlist_suggestion_votes_waitlist_id_fkey"
            columns: ["waitlist_id"]
            isOneToOne: false
            referencedRelation: "storybuilders_waitlist"
            referencedColumns: ["id"]
          },
        ]
      }
      waitlist_suggestions: {
        Row: {
          category: string
          created_at: string
          description: string
          id: string
          status: string
          title: string
          vote_count: number
          waitlist_id: string
        }
        ComputedFields: never
        Insert: {
          category?: string
          created_at?: string
          description: string
          id?: string
          status?: string
          title: string
          vote_count?: number
          waitlist_id: string
        }
        Update: {
          category?: string
          created_at?: string
          description?: string
          id?: string
          status?: string
          title?: string
          vote_count?: number
          waitlist_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "waitlist_suggestions_waitlist_id_fkey"
            columns: ["waitlist_id"]
            isOneToOne: false
            referencedRelation: "storybuilders_waitlist"
            referencedColumns: ["id"]
          },
        ]
      }
      waitlist_verification_tokens: {
        Row: {
          created_at: string
          id: string
          token: string
          used_at: string | null
          waitlist_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          token: string
          used_at?: string | null
          waitlist_id: string
        }
        Update: {
          created_at?: string
          id?: string
          token?: string
          used_at?: string | null
          waitlist_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "waitlist_verification_tokens_waitlist_id_fkey"
            columns: ["waitlist_id"]
            isOneToOne: false
            referencedRelation: "storybuilders_waitlist"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      admin_restore_waitlist_entry: {
        Args: { p_id: string }
        Returns: undefined
      }
      admin_soft_delete_waitlist_entry: {
        Args: { p_id: string; p_reason?: string }
        Returns: undefined
      }
      apply_tier_multiplier: {
        Args: { p_base_award: number; p_current_points: number }
        Returns: number
      }
      assign_founder_slot: {
        Args: { p_cap?: number; p_user_id: string }
        Returns: {
          already_had: boolean
          cap_reached: boolean
          slot_number: number
        }[]
      }
      award_referral: {
        Args: {
          p_first_bonus: number
          p_referral_points: number
          p_referrer_code: string
        }
        Returns: {
          first_bonus_awarded: boolean
          new_invite_count: number
          new_points: number
          success: boolean
        }[]
      }
      award_referral_for_member: {
        Args: { p_member_id: string }
        Returns: {
          awarded: boolean
          member_name: string
          referrer_email: string
          referrer_name: string
          referrer_new_points: number
        }[]
      }
      award_slp_referral_bonus: {
        Args: { p_bonus: number; p_referrer_code: string }
        Returns: {
          new_points: number
          success: boolean
        }[]
      }
      claim_newsletter_welcome: { Args: { p_email: string }; Returns: boolean }
      claim_public_email_limits: { Args: { p_limits: Json }; Returns: boolean }
      claim_social_follow: {
        Args: { p_platform: string; p_points: number; p_referral_code: string }
        Returns: {
          already_claimed: boolean
          message: string
          new_points: number
          success: boolean
        }[]
      }
      claim_waitlist_reward: {
        Args: { p_referral_code: string; p_reward_id: string }
        Returns: {
          already_claimed: boolean
          claimed_at: string
          message: string
          success: boolean
        }[]
      }
      close_storypros_founding_campaign: {
        Args: Record<PropertyKey, never>
        Returns: {
          already_closed: boolean
          closed_at: string
          verification_grace_ends_at: string
        }[]
      }
      complete_storypros_waitlist_profile: {
        Args: { p_waitlist_id: string }
        Returns: {
          completed: boolean
          completed_at: string
          new_points: number
          points_awarded: number
        }[]
      }
      delete_email: {
        Args: { message_id: number; queue_name: string }
        Returns: boolean
      }
      email_queue_dispatch: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      enqueue_email: {
        Args: { payload: Json; queue_name: string }
        Returns: number
      }
      get_early_supporters_count: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      get_early_supporters_names: {
        Args: Record<PropertyKey, never>
        Returns: string[]
      }
      get_resource_price: { Args: { p_resource_id: string }; Returns: number }
      get_storybuilders_waitlist_count: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      get_storypros_campaign_status: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      get_user_voted_suggestions: {
        Args: { p_referral_code: string }
        Returns: {
          suggestion_id: string
        }[]
      }
      get_waitlist_by_referral: {
        Args: { p_code: string }
        Returns: {
          created_at: string
          email: string
          id: string
          invite_count: number
          name: string
          referral_code: string
        }[]
      }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      increment_download_count: {
        Args: { resource_id: string }
        Returns: undefined
      }
      increment_waitlist_invites: {
        Args: { p_code: string }
        Returns: undefined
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
      pause_merch_artwork: {
        Args: { p_admin_id: string; p_variant_id: string }
        Returns: boolean
      }
      read_email_batch: {
        Args: { batch_size: number; queue_name: string; vt: number }
        Returns: {
          message: Json
          msg_id: number
          read_ct: number
        }[]
      }
      record_referral_click: {
        Args: {
          p_daily_cap: number
          p_ip_address: string
          p_points: number
          p_referral_code: string
        }
        Returns: {
          awarded: boolean
          reason: string
          success: boolean
        }[]
      }
      record_share: {
        Args: {
          p_daily_cap: number
          p_first_share_bonus: number
          p_platform: string
          p_points_per_share: number
          p_referral_code: string
        }
        Returns: {
          capped: boolean
          new_points: number
          points_awarded: number
          success: boolean
        }[]
      }
      register_merch_artwork: {
        Args: {
          p_admin_id: string
          p_files: Json
          p_page_count: number
          p_product_uid: string
          p_proof_reference: string
          p_variant_id: string
        }
        Returns: boolean
      }
      register_merch_design: {
        Args: {
          p_admin_id: string
          p_design_id: string
          p_page_count: number
          p_product_uid: string
          p_proof_reference: string
          p_variant_id: string
        }
        Returns: boolean
      }
      reject_speech_professional: {
        Args: { p_waitlist_id: string }
        Returns: {
          message: string
          success: boolean
        }[]
      }
      repair_open_storypros_verification: {
        Args: { p_waitlist_id: string }
        Returns: Json
      }
      reset_speech_professional_rejection: {
        Args: { p_waitlist_id: string }
        Returns: {
          message: string
          success: boolean
        }[]
      }
      submit_waitlist_suggestion: {
        Args: {
          p_category: string
          p_points: number
          p_referral_code: string
          p_text: string
        }
        Returns: {
          message: string
          new_points: number
          success: boolean
          suggestion_id: string
        }[]
      }
      verify_speech_professional: {
        Args: { p_bonus: number; p_waitlist_id: string }
        Returns: {
          message: string
          new_points: number
          success: boolean
        }[]
      }
      verify_waitlist_and_award: {
        Args: { p_bonus?: number; p_waitlist_id: string }
        Returns: {
          out_already_verified: boolean
          out_email: string
          out_name: string
          out_new_points: number
          out_referral_code: string
          out_verified_now: boolean
          out_welcome_sent_at: string
        }[]
      }
      verify_waitlist_email: {
        Args: { p_token: string }
        Returns: {
          already_verified: boolean
          email: string
          success: boolean
        }[]
      }
      vote_waitlist_suggestion: {
        Args: { p_referral_code: string; p_suggestion_id: string }
        Returns: {
          message: string
          success: boolean
        }[]
      }
    }
    Enums: {
      age_range: "0-4" | "5-7" | "8-10" | "11-13" | "14+" | "not_applicable"
      app_role: "admin" | "moderator" | "user"
      resource_type:
        | "poster"
        | "guide"
        | "checklist"
        | "handout"
        | "activity"
        | "bundle"
        | "infographic"
      user_role: "parent" | "slp" | "educator" | "school_leader" | "other"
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
      age_range: ["0-4", "5-7", "8-10", "11-13", "14+", "not_applicable"],
      app_role: ["admin", "moderator", "user"],
      resource_type: [
        "poster",
        "guide",
        "checklist",
        "handout",
        "activity",
        "bundle",
        "infographic",
      ],
      user_role: ["parent", "slp", "educator", "school_leader", "other"],
    },
  },
} as const
