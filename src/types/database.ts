export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

export interface Database {
  public: {
    Tables: {
      profiles: {
        Row: {
          id: string;
          email: string;
          name: string | null;
          role: string;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id: string;
          email: string;
          name?: string | null;
          role?: string;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          email?: string;
          name?: string | null;
          role?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      clients: {
        Row: {
          id: string;
          name: string;
          slug: string;
          logo: string | null;
          primary_color: string | null;
          secondary_color: string | null;
          title_font: string | null;
          body_font: string | null;
          title_font_url: string | null;
          body_font_url: string | null;
          created_at: string;
          updated_at: string;
          created_by_id: string;
        };
        Insert: {
          id?: string;
          name: string;
          slug: string;
          logo?: string | null;
          primary_color?: string | null;
          secondary_color?: string | null;
          title_font?: string | null;
          body_font?: string | null;
          title_font_url?: string | null;
          body_font_url?: string | null;
          created_by_id: string;
        };
        Update: {
          name?: string;
          slug?: string;
          logo?: string | null;
          primary_color?: string | null;
          secondary_color?: string | null;
          title_font?: string | null;
          body_font?: string | null;
          title_font_url?: string | null;
          body_font_url?: string | null;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "clients_created_by_id_fkey";
            columns: ["created_by_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      collections: {
        Row: {
          id: string;
          name: string;
          description: string | null;
          client_id: string;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          name: string;
          description?: string | null;
          client_id: string;
        };
        Update: {
          name?: string;
          description?: string | null;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "collections_client_id_fkey";
            columns: ["client_id"];
            isOneToOne: false;
            referencedRelation: "clients";
            referencedColumns: ["id"];
          },
        ];
      };
      blocks: {
        Row: {
          id: string;
          title: string | null;
          block_type: string;
          bg_color: string | null;
          position: number;
          client_id: string;
          created_by_id: string;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          title?: string | null;
          block_type?: string;
          bg_color?: string | null;
          position: number;
          client_id: string;
          created_by_id: string;
        };
        Update: {
          title?: string | null;
          block_type?: string;
          bg_color?: string | null;
          position?: number;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "blocks_client_id_fkey";
            columns: ["client_id"];
            isOneToOne: false;
            referencedRelation: "clients";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "blocks_created_by_id_fkey";
            columns: ["created_by_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      block_items: {
        Row: {
          id: string;
          block_id: string;
          item_type: string;
          side: string;
          position: number;
          content: string | null;
          filename: string | null;
          mime_type: string | null;
          size: number | null;
          storage_path: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          block_id: string;
          item_type: string;
          side?: string;
          position: number;
          content?: string | null;
          filename?: string | null;
          mime_type?: string | null;
          size?: number | null;
          storage_path?: string | null;
        };
        Update: {
          item_type?: string;
          side?: string;
          position?: number;
          content?: string | null;
          filename?: string | null;
          mime_type?: string | null;
          size?: number | null;
          storage_path?: string | null;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "block_items_block_id_fkey";
            columns: ["block_id"];
            isOneToOne: false;
            referencedRelation: "blocks";
            referencedColumns: ["id"];
          },
        ];
      };
      assets: {
        Row: {
          id: string;
          name: string;
          filename: string;
          mime_type: string;
          size: number;
          storage_path: string;
          thumbnail_path: string | null;
          tags: Json;
          metadata: Json;
          client_id: string;
          collection_id: string | null;
          uploaded_by_id: string;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          name: string;
          filename: string;
          mime_type: string;
          size: number;
          storage_path: string;
          thumbnail_path?: string | null;
          tags?: Json;
          metadata?: Json;
          client_id: string;
          collection_id?: string | null;
          uploaded_by_id: string;
        };
        Update: {
          name?: string;
          filename?: string;
          storage_path?: string;
          thumbnail_path?: string | null;
          tags?: Json;
          metadata?: Json;
          collection_id?: string | null;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "assets_client_id_fkey";
            columns: ["client_id"];
            isOneToOne: false;
            referencedRelation: "clients";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "assets_collection_id_fkey";
            columns: ["collection_id"];
            isOneToOne: false;
            referencedRelation: "collections";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "assets_uploaded_by_id_fkey";
            columns: ["uploaded_by_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
    };
    Views: Record<string, never>;
    Functions: Record<string, never>;
    Enums: Record<string, never>;
    CompositeTypes: Record<string, never>;
  };
}
