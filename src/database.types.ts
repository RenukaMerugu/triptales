import type { MapData } from './mapData'

export type Database = {
  public: {
    Tables: {
      trips: {
        Row: {
          id: string
          user_id: string
          title: string
          destination: string
          description: string
          start_date: string | null
          end_date: string | null
          created_at: string
          is_public: boolean
        }
        Insert: {
          id?: string
          user_id?: string
          title: string
          destination: string
          description?: string
          start_date?: string | null
          end_date?: string | null
          created_at?: string
          is_public?: boolean
        }
        Update: {
          title?: string
          destination?: string
          description?: string
          start_date?: string | null
          end_date?: string | null
          is_public?: boolean
        }
        Relationships: []
      }
      memories: {
        Row: {
          id: string
          trip_id: string
          image_path: string
          caption: string
          location: string
          taken_on: string | null
          created_at: string
        }
        Insert: {
          id?: string
          trip_id: string
          image_path: string
          caption?: string
          location?: string
          taken_on?: string | null
          created_at?: string
        }
        Update: {
          caption?: string
          location?: string
          taken_on?: string | null
        }
        Relationships: []
      }
      trip_maps: {
        Row: {
          trip_id: string
          data: MapData
          version: number
        }
        Insert: {
          trip_id: string
          data: MapData
          version?: number
        }
        Update: {
          data?: MapData
          version?: number
        }
        Relationships: []
      }
    }
    Views: Record<string, never>
    Functions: Record<string, never>
    Enums: Record<string, never>
    CompositeTypes: Record<string, never>
  }
}

export type Trip = Database['public']['Tables']['trips']['Row']
export type TripInput = Pick<Trip, 'title' | 'destination' | 'description' | 'start_date' | 'end_date'>
export type Memory = Database['public']['Tables']['memories']['Row']
export type MemoryInput = Pick<Memory, 'caption' | 'location' | 'taken_on'>
