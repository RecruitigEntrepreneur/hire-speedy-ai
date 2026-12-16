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
    PostgrestVersion: "13.0.5"
  }
  public: {
    Tables: {
      academy_alumni_antworten: {
        Row: {
          autor_id: string
          created_at: string
          fall_id: string
          id: string
          text: string
        }
        ComputedFields: never
        Insert: {
          autor_id: string
          created_at?: string
          fall_id: string
          id?: string
          text: string
        }
        Update: {
          autor_id?: string
          created_at?: string
          fall_id?: string
          id?: string
          text?: string
        }
        Relationships: [
          {
            foreignKeyName: "academy_alumni_antworten_fall_id_fkey"
            columns: ["fall_id"]
            isOneToOne: false
            referencedRelation: "academy_alumni_faelle"
            referencedColumns: ["id"]
          },
        ]
      }
      academy_alumni_faelle: {
        Row: {
          autor_id: string
          created_at: string
          id: string
          text: string
          titel: string
        }
        ComputedFields: never
        Insert: {
          autor_id: string
          created_at?: string
          id?: string
          text: string
          titel: string
        }
        Update: {
          autor_id?: string
          created_at?: string
          id?: string
          text?: string
          titel?: string
        }
        Relationships: []
      }
      academy_alumni_gruppen: {
        Row: {
          created_at: string
          id: string
          name: string
          schluessel: string
          sort_order: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          name: string
          schluessel: string
          sort_order?: number
        }
        Update: {
          created_at?: string
          id?: string
          name?: string
          schluessel?: string
          sort_order?: number
        }
        Relationships: []
      }
      academy_alumni_mitglieder: {
        Row: {
          beigetreten_at: string
          gruppe_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          beigetreten_at?: string
          gruppe_id: string
          user_id: string
        }
        Update: {
          beigetreten_at?: string
          gruppe_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "academy_alumni_mitglieder_gruppe_id_fkey"
            columns: ["gruppe_id"]
            isOneToOne: false
            referencedRelation: "academy_alumni_gruppen"
            referencedColumns: ["id"]
          },
        ]
      }
      academy_applications: {
        Row: {
          angaben: NonNullable<Json>
          angenommen_at: string | null
          aufgaben: NonNullable<Json>
          begruendung: string | null
          created_at: string
          entschieden_at: string | null
          entschieden_von: string | null
          group_id: string | null
          id: string
          slot_id: string | null
          status: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          angaben?: NonNullable<Json>
          angenommen_at?: string | null
          aufgaben?: NonNullable<Json>
          begruendung?: string | null
          created_at?: string
          entschieden_at?: string | null
          entschieden_von?: string | null
          group_id?: string | null
          id?: string
          slot_id?: string | null
          status?: string
          updated_at?: string
          user_id?: string
        }
        Update: {
          angaben?: NonNullable<Json>
          angenommen_at?: string | null
          aufgaben?: NonNullable<Json>
          begruendung?: string | null
          created_at?: string
          entschieden_at?: string | null
          entschieden_von?: string | null
          group_id?: string | null
          id?: string
          slot_id?: string | null
          status?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "academy_applications_group_id_fkey"
            columns: ["group_id"]
            isOneToOne: false
            referencedRelation: "academy_groups"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "academy_applications_slot_id_fkey"
            columns: ["slot_id"]
            isOneToOne: false
            referencedRelation: "academy_interview_slots"
            referencedColumns: ["id"]
          },
        ]
      }
      academy_bestellungen: {
        Row: {
          bestellt_at: string
          gutschein_id: string | null
          id: string
          name: string
          ort: string
          paket: string
          plz: string
          preis_cent: number
          rueckzahlung_gelesen_at: string | null
          strasse: string
          user_id: string
          zahlung: string
        }
        ComputedFields: never
        Insert: {
          bestellt_at?: string
          gutschein_id?: string | null
          id?: string
          name: string
          ort: string
          paket: string
          plz: string
          preis_cent: number
          rueckzahlung_gelesen_at?: string | null
          strasse: string
          user_id: string
          zahlung?: string
        }
        Update: {
          bestellt_at?: string
          gutschein_id?: string | null
          id?: string
          name?: string
          ort?: string
          paket?: string
          plz?: string
          preis_cent?: number
          rueckzahlung_gelesen_at?: string | null
          strasse?: string
          user_id?: string
          zahlung?: string
        }
        Relationships: [
          {
            foreignKeyName: "academy_bestellungen_gutschein_id_fkey"
            columns: ["gutschein_id"]
            isOneToOne: false
            referencedRelation: "academy_gutscheine"
            referencedColumns: ["id"]
          },
        ]
      }
      academy_calibration: {
        Row: {
          created_at: string
          hinweis: string
          id: string
          inhalt: NonNullable<Json>
          nr: number
          punkte: NonNullable<Json>
          referenz: NonNullable<Json>
          stueck: number
          titel: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          hinweis: string
          id?: string
          inhalt: NonNullable<Json>
          nr: number
          punkte: NonNullable<Json>
          referenz: NonNullable<Json>
          stueck: number
          titel: string
        }
        Update: {
          created_at?: string
          hinweis?: string
          id?: string
          inhalt?: NonNullable<Json>
          nr?: number
          punkte?: NonNullable<Json>
          referenz?: NonNullable<Json>
          stueck?: number
          titel?: string
        }
        Relationships: []
      }
      academy_calibration_answers: {
        Row: {
          antworten: NonNullable<Json>
          created_at: string
          gesamt: number
          treffer: number
          user_id: string
        }
        ComputedFields: never
        Insert: {
          antworten: NonNullable<Json>
          created_at?: string
          gesamt: number
          treffer: number
          user_id: string
        }
        Update: {
          antworten?: NonNullable<Json>
          created_at?: string
          gesamt?: number
          treffer?: number
          user_id?: string
        }
        Relationships: []
      }
      academy_courses: {
        Row: {
          cover_image_url: string | null
          created_at: string
          description: string
          id: string
          is_premium: boolean
          level: string
          published: boolean
          slug: string
          sort_order: number
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          cover_image_url?: string | null
          created_at?: string
          description?: string
          id?: string
          is_premium?: boolean
          level?: string
          published?: boolean
          slug: string
          sort_order?: number
          title: string
          updated_at?: string
        }
        Update: {
          cover_image_url?: string | null
          created_at?: string
          description?: string
          id?: string
          is_premium?: boolean
          level?: string
          published?: boolean
          slug?: string
          sort_order?: number
          title?: string
          updated_at?: string
        }
        Relationships: []
      }
      academy_credentials: {
        Row: {
          ausgestellt_at: string
          created_at: string
          decision_id: string
          id: string
          name: string
          nummer: string
          oeffentlich: boolean
          oeffentlich_seit: string | null
          status: string
          user_id: string
          valid_until: string
          wartung_bestanden_at: string | null
          wartung_faellig_ab: string
          academy__nw_json: Json | null
          academy__nw_status: string | null
        }
        ComputedFields: "academy__nw_json" | "academy__nw_status"
        Insert: {
          ausgestellt_at?: string
          created_at?: string
          decision_id: string
          id?: string
          name: string
          nummer: string
          oeffentlich?: boolean
          oeffentlich_seit?: string | null
          status?: string
          user_id: string
          valid_until: string
          wartung_bestanden_at?: string | null
          wartung_faellig_ab: string
        }
        Update: {
          ausgestellt_at?: string
          created_at?: string
          decision_id?: string
          id?: string
          name?: string
          nummer?: string
          oeffentlich?: boolean
          oeffentlich_seit?: string | null
          status?: string
          user_id?: string
          valid_until?: string
          wartung_bestanden_at?: string | null
          wartung_faellig_ab?: string
        }
        Relationships: [
          {
            foreignKeyName: "academy_credentials_decision_id_fkey"
            columns: ["decision_id"]
            isOneToOne: true
            referencedRelation: "academy_exam_decisions"
            referencedColumns: ["id"]
          },
        ]
      }
      academy_direktnachrichten: {
        Row: {
          an: string
          created_at: string
          gelesen_at: string | null
          group_id: string
          id: string
          text: string
          von: string
        }
        ComputedFields: never
        Insert: {
          an: string
          created_at?: string
          gelesen_at?: string | null
          group_id: string
          id?: string
          text: string
          von: string
        }
        Update: {
          an?: string
          created_at?: string
          gelesen_at?: string | null
          group_id?: string
          id?: string
          text?: string
          von?: string
        }
        Relationships: [
          {
            foreignKeyName: "academy_direktnachrichten_group_id_fkey"
            columns: ["group_id"]
            isOneToOne: false
            referencedRelation: "academy_groups"
            referencedColumns: ["id"]
          },
        ]
      }
      academy_enrollments: {
        Row: {
          completed_at: string | null
          course_id: string
          created_at: string
          id: string
          progress_pct: number
          started_at: string
          status: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          completed_at?: string | null
          course_id: string
          created_at?: string
          id?: string
          progress_pct?: number
          started_at?: string
          status?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          completed_at?: string | null
          course_id?: string
          created_at?: string
          id?: string
          progress_pct?: number
          started_at?: string
          status?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "academy_enrollments_course_id_fkey"
            columns: ["course_id"]
            isOneToOne: false
            referencedRelation: "academy_courses"
            referencedColumns: ["id"]
          },
        ]
      }
      academy_exam_attempts: {
        Row: {
          abgegeben_at: string | null
          case_id: string
          created_at: string
          due_at: string
          id: string
          ki_nutzung: string | null
          pruefnummer: string | null
          started_at: string
          teile: NonNullable<Json>
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          abgegeben_at?: string | null
          case_id: string
          created_at?: string
          due_at: string
          id?: string
          ki_nutzung?: string | null
          pruefnummer?: string | null
          started_at?: string
          teile?: NonNullable<Json>
          updated_at?: string
          user_id: string
        }
        Update: {
          abgegeben_at?: string | null
          case_id?: string
          created_at?: string
          due_at?: string
          id?: string
          ki_nutzung?: string | null
          pruefnummer?: string | null
          started_at?: string
          teile?: NonNullable<Json>
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "academy_exam_attempts_case_id_fkey"
            columns: ["case_id"]
            isOneToOne: false
            referencedRelation: "academy_exam_cases"
            referencedColumns: ["id"]
          },
        ]
      }
      academy_exam_bookings: {
        Row: {
          attempt_id: string
          gebucht_at: string
          id: string
          slot_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          attempt_id: string
          gebucht_at?: string
          id?: string
          slot_id: string
          user_id: string
        }
        Update: {
          attempt_id?: string
          gebucht_at?: string
          id?: string
          slot_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "academy_exam_bookings_attempt_id_fkey"
            columns: ["attempt_id"]
            isOneToOne: true
            referencedRelation: "academy_exam_attempts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "academy_exam_bookings_slot_id_fkey"
            columns: ["slot_id"]
            isOneToOne: true
            referencedRelation: "academy_exam_slots"
            referencedColumns: ["id"]
          },
        ]
      }
      academy_exam_cases: {
        Row: {
          aktiv: boolean
          briefing: NonNullable<Json>
          created_at: string
          id: string
          kunde: string
          profile: NonNullable<Json>
          schluessel: string
          titel: string
        }
        ComputedFields: never
        Insert: {
          aktiv?: boolean
          briefing: NonNullable<Json>
          created_at?: string
          id?: string
          kunde: string
          profile: NonNullable<Json>
          schluessel: string
          titel: string
        }
        Update: {
          aktiv?: boolean
          briefing?: NonNullable<Json>
          created_at?: string
          id?: string
          kunde?: string
          profile?: NonNullable<Json>
          schluessel?: string
          titel?: string
        }
        Relationships: []
      }
      academy_exam_decisions: {
        Row: {
          attempt_id: string
          entschieden_at: string
          ergebnis: string
          id: string
          neue_probe_ab: string | null
          pruefer: string[]
          stationen: NonNullable<Json>
          user_id: string
        }
        ComputedFields: never
        Insert: {
          attempt_id: string
          entschieden_at?: string
          ergebnis: string
          id?: string
          neue_probe_ab?: string | null
          pruefer: string[]
          stationen: NonNullable<Json>
          user_id: string
        }
        Update: {
          attempt_id?: string
          entschieden_at?: string
          ergebnis?: string
          id?: string
          neue_probe_ab?: string | null
          pruefer?: string[]
          stationen?: NonNullable<Json>
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "academy_exam_decisions_attempt_id_fkey"
            columns: ["attempt_id"]
            isOneToOne: true
            referencedRelation: "academy_exam_attempts"
            referencedColumns: ["id"]
          },
        ]
      }
      academy_exam_ratings: {
        Row: {
          abgegeben_at: string | null
          attempt_id: string
          created_at: string
          id: string
          pruefer_id: string
          stationen: NonNullable<Json>
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          abgegeben_at?: string | null
          attempt_id: string
          created_at?: string
          id?: string
          pruefer_id: string
          stationen?: NonNullable<Json>
          updated_at?: string
        }
        Update: {
          abgegeben_at?: string | null
          attempt_id?: string
          created_at?: string
          id?: string
          pruefer_id?: string
          stationen?: NonNullable<Json>
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "academy_exam_ratings_attempt_id_fkey"
            columns: ["attempt_id"]
            isOneToOne: false
            referencedRelation: "academy_exam_attempts"
            referencedColumns: ["id"]
          },
        ]
      }
      academy_exam_receipts: {
        Row: {
          attempt_id: string
          created_at: string
          eingegangen_at: string
          ergebnis_bis: string
          fall_titel: string
          id: string
          inhalt_sha256: string
          pruefnummer: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          attempt_id: string
          created_at?: string
          eingegangen_at: string
          ergebnis_bis: string
          fall_titel: string
          id?: string
          inhalt_sha256: string
          pruefnummer: string
          user_id: string
        }
        Update: {
          attempt_id?: string
          created_at?: string
          eingegangen_at?: string
          ergebnis_bis?: string
          fall_titel?: string
          id?: string
          inhalt_sha256?: string
          pruefnummer?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "academy_exam_receipts_attempt_id_fkey"
            columns: ["attempt_id"]
            isOneToOne: true
            referencedRelation: "academy_exam_attempts"
            referencedColumns: ["id"]
          },
        ]
      }
      academy_exam_slots: {
        Row: {
          created_at: string
          dauer_min: number
          id: string
          raum_url: string | null
          starts_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          dauer_min?: number
          id?: string
          raum_url?: string | null
          starts_at: string
        }
        Update: {
          created_at?: string
          dauer_min?: number
          id?: string
          raum_url?: string | null
          starts_at?: string
        }
        Relationships: []
      }
      academy_examples: {
        Row: {
          aktiv: boolean
          art: string
          created_at: string
          etappe: number | null
          freigabe: string | null
          herkunft: string
          id: string
          inhalt: NonNullable<Json>
          notiz: string | null
          sort_order: number
          titel: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          aktiv?: boolean
          art: string
          created_at?: string
          etappe?: number | null
          freigabe?: string | null
          herkunft: string
          id?: string
          inhalt?: NonNullable<Json>
          notiz?: string | null
          sort_order?: number
          titel: string
          updated_at?: string
        }
        Update: {
          aktiv?: boolean
          art?: string
          created_at?: string
          etappe?: number | null
          freigabe?: string | null
          herkunft?: string
          id?: string
          inhalt?: NonNullable<Json>
          notiz?: string | null
          sort_order?: number
          titel?: string
          updated_at?: string
        }
        Relationships: []
      }
      academy_frag_feedback: {
        Row: {
          absatz_ids: number[]
          created_at: string
          frage: string
          hilfreich: boolean
          id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          absatz_ids?: number[]
          created_at?: string
          frage: string
          hilfreich: boolean
          id?: string
          user_id?: string
        }
        Update: {
          absatz_ids?: number[]
          created_at?: string
          frage?: string
          hilfreich?: boolean
          id?: string
          user_id?: string
        }
        Relationships: []
      }
      academy_funnel: {
        Row: {
          created_at: string
          paket: string | null
          rueckzahlung_gelesen_at: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          paket?: string | null
          rueckzahlung_gelesen_at?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          paket?: string | null
          rueckzahlung_gelesen_at?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      academy_group_events: {
        Row: {
          ablauf: string | null
          created_at: string
          ends_at: string
          folien_url: string | null
          group_id: string
          id: string
          join_url: string | null
          nacharbeit: string | null
          nacharbeit_bis: string | null
          nr: number
          recording_min: number | null
          recording_url: string | null
          starts_at: string
          titel: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          ablauf?: string | null
          created_at?: string
          ends_at: string
          folien_url?: string | null
          group_id: string
          id?: string
          join_url?: string | null
          nacharbeit?: string | null
          nacharbeit_bis?: string | null
          nr: number
          recording_min?: number | null
          recording_url?: string | null
          starts_at: string
          titel: string
          updated_at?: string
        }
        Update: {
          ablauf?: string | null
          created_at?: string
          ends_at?: string
          folien_url?: string | null
          group_id?: string
          id?: string
          join_url?: string | null
          nacharbeit?: string | null
          nacharbeit_bis?: string | null
          nr?: number
          recording_min?: number | null
          recording_url?: string | null
          starts_at?: string
          titel?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "academy_group_events_group_id_fkey"
            columns: ["group_id"]
            isOneToOne: false
            referencedRelation: "academy_groups"
            referencedColumns: ["id"]
          },
        ]
      }
      academy_group_members: {
        Row: {
          group_id: string
          joined_at: string
          partner_user_id: string | null
          rolle: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          group_id: string
          joined_at?: string
          partner_user_id?: string | null
          rolle?: string
          user_id: string
        }
        Update: {
          group_id?: string
          joined_at?: string
          partner_user_id?: string | null
          rolle?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "academy_group_members_group_id_fkey"
            columns: ["group_id"]
            isOneToOne: false
            referencedRelation: "academy_groups"
            referencedColumns: ["id"]
          },
        ]
      }
      academy_groups: {
        Row: {
          created_at: string
          ends_on: string | null
          id: string
          join_url: string | null
          live_time: string | null
          live_weekday: number | null
          max_size: number
          min_size: number
          name: string
          starts_on: string | null
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          ends_on?: string | null
          id?: string
          join_url?: string | null
          live_time?: string | null
          live_weekday?: number | null
          max_size?: number
          min_size?: number
          name: string
          starts_on?: string | null
          status?: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          ends_on?: string | null
          id?: string
          join_url?: string | null
          live_time?: string | null
          live_weekday?: number | null
          max_size?: number
          min_size?: number
          name?: string
          starts_on?: string | null
          status?: string
          updated_at?: string
        }
        Relationships: []
      }
      academy_gutschein_einloesungen: {
        Row: {
          eingeloest_at: string
          gutschein_id: string
          id: string
          paket: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          eingeloest_at?: string
          gutschein_id: string
          id?: string
          paket: string
          user_id: string
        }
        Update: {
          eingeloest_at?: string
          gutschein_id?: string
          id?: string
          paket?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "academy_gutschein_einloesungen_gutschein_id_fkey"
            columns: ["gutschein_id"]
            isOneToOne: false
            referencedRelation: "academy_gutscheine"
            referencedColumns: ["id"]
          },
        ]
      }
      academy_gutscheine: {
        Row: {
          code: string
          created_at: string
          created_by: string
          gesperrt: boolean
          gueltig_bis: string | null
          id: string
          max_einloesungen: number
          notiz: string | null
          paket: string | null
        }
        ComputedFields: never
        Insert: {
          code: string
          created_at?: string
          created_by: string
          gesperrt?: boolean
          gueltig_bis?: string | null
          id?: string
          max_einloesungen?: number
          notiz?: string | null
          paket?: string | null
        }
        Update: {
          code?: string
          created_at?: string
          created_by?: string
          gesperrt?: boolean
          gueltig_bis?: string | null
          id?: string
          max_einloesungen?: number
          notiz?: string | null
          paket?: string | null
        }
        Relationships: []
      }
      academy_interview_slots: {
        Row: {
          created_at: string
          dauer_min: number
          gebucht_von: string | null
          id: string
          starts_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          dauer_min?: number
          gebucht_von?: string | null
          id?: string
          starts_at: string
        }
        Update: {
          created_at?: string
          dauer_min?: number
          gebucht_von?: string | null
          id?: string
          starts_at?: string
        }
        Relationships: []
      }
      academy_lesson_absaetze: {
        Row: {
          abschnitt: string | null
          art: string
          id: number
          lesson_id: string
          pos: number
          text: string
          tsv: unknown
        }
        ComputedFields: never
        Insert: {
          abschnitt?: string | null
          art: string
          id?: never
          lesson_id: string
          pos: number
          text: string
          tsv?: never
        }
        Update: {
          abschnitt?: string | null
          art?: string
          id?: never
          lesson_id?: string
          pos?: number
          text?: string
          tsv?: never
        }
        Relationships: [
          {
            foreignKeyName: "academy_lesson_absaetze_lesson_id_fkey"
            columns: ["lesson_id"]
            isOneToOne: false
            referencedRelation: "academy_lessons"
            referencedColumns: ["id"]
          },
        ]
      }
      academy_lesson_progress: {
        Row: {
          completed_at: string | null
          created_at: string
          id: string
          lesson_id: string
          status: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          completed_at?: string | null
          created_at?: string
          id?: string
          lesson_id: string
          status?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          completed_at?: string | null
          created_at?: string
          id?: string
          lesson_id?: string
          status?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "academy_lesson_progress_lesson_id_fkey"
            columns: ["lesson_id"]
            isOneToOne: false
            referencedRelation: "academy_lessons"
            referencedColumns: ["id"]
          },
        ]
      }
      academy_lessons: {
        Row: {
          body: string
          content_type: string
          created_at: string
          duration_min: number | null
          id: string
          is_premium: boolean
          learning_goal: string
          module_id: string
          quiz_question_count: number
          sort_order: number
          title: string
          updated_at: string
          video_captions_url: string | null
          video_chapters: Json | null
          video_transcript: Json | null
          video_url: string | null
          vorlage_body: string | null
          vorlage_title: string | null
        }
        ComputedFields: never
        Insert: {
          body?: string
          content_type?: string
          created_at?: string
          duration_min?: number | null
          id?: string
          is_premium?: boolean
          learning_goal?: string
          module_id: string
          quiz_question_count?: number
          sort_order?: number
          title: string
          updated_at?: string
          video_captions_url?: string | null
          video_chapters?: Json | null
          video_transcript?: Json | null
          video_url?: string | null
          vorlage_body?: string | null
          vorlage_title?: string | null
        }
        Update: {
          body?: string
          content_type?: string
          created_at?: string
          duration_min?: number | null
          id?: string
          is_premium?: boolean
          learning_goal?: string
          module_id?: string
          quiz_question_count?: number
          sort_order?: number
          title?: string
          updated_at?: string
          video_captions_url?: string | null
          video_chapters?: Json | null
          video_transcript?: Json | null
          video_url?: string | null
          vorlage_body?: string | null
          vorlage_title?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "academy_lessons_module_id_fkey"
            columns: ["module_id"]
            isOneToOne: false
            referencedRelation: "academy_modules"
            referencedColumns: ["id"]
          },
        ]
      }
      academy_modules: {
        Row: {
          course_id: string
          created_at: string
          description: string
          id: string
          sort_order: number
          test_pass_pct: number
          test_question_count: number
          test_retry_minutes: number
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          course_id: string
          created_at?: string
          description?: string
          id?: string
          sort_order?: number
          test_pass_pct?: number
          test_question_count?: number
          test_retry_minutes?: number
          title: string
          updated_at?: string
        }
        Update: {
          course_id?: string
          created_at?: string
          description?: string
          id?: string
          sort_order?: number
          test_pass_pct?: number
          test_question_count?: number
          test_retry_minutes?: number
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "academy_modules_course_id_fkey"
            columns: ["course_id"]
            isOneToOne: false
            referencedRelation: "academy_courses"
            referencedColumns: ["id"]
          },
        ]
      }
      academy_notes: {
        Row: {
          body: string
          created_at: string
          id: string
          lesson_id: string
          quote: string | null
          sekunde: number | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          body?: string
          created_at?: string
          id?: string
          lesson_id: string
          quote?: string | null
          sekunde?: number | null
          updated_at?: string
          user_id?: string
        }
        Update: {
          body?: string
          created_at?: string
          id?: string
          lesson_id?: string
          quote?: string | null
          sekunde?: number | null
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "academy_notes_lesson_id_fkey"
            columns: ["lesson_id"]
            isOneToOne: false
            referencedRelation: "academy_lessons"
            referencedColumns: ["id"]
          },
        ]
      }
      academy_notification_prefs: {
        Row: {
          abgabe_vortag: boolean
          live_runde: boolean
          updated_at: string
          user_id: string
          wiederholen: boolean
          wochenrueckblick: boolean
        }
        ComputedFields: never
        Insert: {
          abgabe_vortag?: boolean
          live_runde?: boolean
          updated_at?: string
          user_id?: string
          wiederholen?: boolean
          wochenrueckblick?: boolean
        }
        Update: {
          abgabe_vortag?: boolean
          live_runde?: boolean
          updated_at?: string
          user_id?: string
          wiederholen?: boolean
          wochenrueckblick?: boolean
        }
        Relationships: []
      }
      academy_objections: {
        Row: {
          antwort: string | null
          beantwortet_at: string | null
          decision_id: string
          eingereicht_at: string
          id: string
          status: string
          text: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          antwort?: string | null
          beantwortet_at?: string | null
          decision_id: string
          eingereicht_at?: string
          id?: string
          status?: string
          text: string
          user_id: string
        }
        Update: {
          antwort?: string | null
          beantwortet_at?: string | null
          decision_id?: string
          eingereicht_at?: string
          id?: string
          status?: string
          text?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "academy_objections_decision_id_fkey"
            columns: ["decision_id"]
            isOneToOne: true
            referencedRelation: "academy_exam_decisions"
            referencedColumns: ["id"]
          },
        ]
      }
      academy_partner_absprachen: {
        Row: {
          group_id: string
          text: string
          updated_at: string
          updated_by: string | null
          user_a: string
          user_b: string
        }
        ComputedFields: never
        Insert: {
          group_id: string
          text?: string
          updated_at?: string
          updated_by?: string | null
          user_a: string
          user_b: string
        }
        Update: {
          group_id?: string
          text?: string
          updated_at?: string
          updated_by?: string | null
          user_a?: string
          user_b?: string
        }
        Relationships: [
          {
            foreignKeyName: "academy_partner_absprachen_group_id_fkey"
            columns: ["group_id"]
            isOneToOne: false
            referencedRelation: "academy_groups"
            referencedColumns: ["id"]
          },
        ]
      }
      academy_peer_reviews: {
        Row: {
          aenderung: string
          created_at: string
          id: string
          reviewer_id: string
          rubrik: NonNullable<Json>
          staerke: string
          submission_id: string
          version: number
        }
        ComputedFields: never
        Insert: {
          aenderung: string
          created_at?: string
          id?: string
          reviewer_id: string
          rubrik: NonNullable<Json>
          staerke: string
          submission_id: string
          version: number
        }
        Update: {
          aenderung?: string
          created_at?: string
          id?: string
          reviewer_id?: string
          rubrik?: NonNullable<Json>
          staerke?: string
          submission_id?: string
          version?: number
        }
        Relationships: [
          {
            foreignKeyName: "academy_peer_reviews_submission_id_fkey"
            columns: ["submission_id"]
            isOneToOne: false
            referencedRelation: "academy_submissions"
            referencedColumns: ["id"]
          },
        ]
      }
      academy_plans: {
        Row: {
          bereich: string | null
          bloecke: NonNullable<Json>
          netzwerk: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          bereich?: string | null
          bloecke?: NonNullable<Json>
          netzwerk?: string
          updated_at?: string
          user_id?: string
        }
        Update: {
          bereich?: string | null
          bloecke?: NonNullable<Json>
          netzwerk?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      academy_posts: {
        Row: {
          autor_id: string
          created_at: string
          group_id: string
          id: string
          kanal: string
          parent_id: string | null
          text: string
        }
        ComputedFields: never
        Insert: {
          autor_id: string
          created_at?: string
          group_id: string
          id?: string
          kanal: string
          parent_id?: string | null
          text: string
        }
        Update: {
          autor_id?: string
          created_at?: string
          group_id?: string
          id?: string
          kanal?: string
          parent_id?: string | null
          text?: string
        }
        Relationships: [
          {
            foreignKeyName: "academy_posts_group_id_fkey"
            columns: ["group_id"]
            isOneToOne: false
            referencedRelation: "academy_groups"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "academy_posts_parent_id_fkey"
            columns: ["parent_id"]
            isOneToOne: false
            referencedRelation: "academy_posts"
            referencedColumns: ["id"]
          },
        ]
      }
      academy_profiles: {
        Row: {
          created_at: string
          display_name: string
          experience_years: number | null
          id: string
          plan: string
          specialization: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          display_name?: string
          experience_years?: number | null
          id?: string
          plan?: string
          specialization?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          display_name?: string
          experience_years?: number | null
          id?: string
          plan?: string
          specialization?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      academy_prompt_answers: {
        Row: {
          created_at: string
          prompt_id: string
          text: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          prompt_id: string
          text: string
          user_id: string
        }
        Update: {
          created_at?: string
          prompt_id?: string
          text?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "academy_prompt_answers_prompt_id_fkey"
            columns: ["prompt_id"]
            isOneToOne: false
            referencedRelation: "academy_prompts"
            referencedColumns: ["id"]
          },
        ]
      }
      academy_prompt_assignments: {
        Row: {
          created_at: string
          prompt_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          prompt_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          prompt_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "academy_prompt_assignments_prompt_id_fkey"
            columns: ["prompt_id"]
            isOneToOne: false
            referencedRelation: "academy_prompts"
            referencedColumns: ["id"]
          },
        ]
      }
      academy_prompts: {
        Row: {
          created_at: string
          created_by: string
          einordnung: string | null
          einordnung_at: string | null
          frage: string
          group_id: string
          id: string
          lesson_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by: string
          einordnung?: string | null
          einordnung_at?: string | null
          frage: string
          group_id: string
          id?: string
          lesson_id: string
        }
        Update: {
          created_at?: string
          created_by?: string
          einordnung?: string | null
          einordnung_at?: string | null
          frage?: string
          group_id?: string
          id?: string
          lesson_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "academy_prompts_group_id_fkey"
            columns: ["group_id"]
            isOneToOne: false
            referencedRelation: "academy_groups"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "academy_prompts_lesson_id_fkey"
            columns: ["lesson_id"]
            isOneToOne: false
            referencedRelation: "academy_lessons"
            referencedColumns: ["id"]
          },
        ]
      }
      academy_pruefer: {
        Row: {
          notiz: string | null
          seit: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          notiz?: string | null
          seit?: string
          user_id: string
        }
        Update: {
          notiz?: string | null
          seit?: string
          user_id?: string
        }
        Relationships: []
      }
      academy_question_keys: {
        Row: {
          correct: NonNullable<Json>
          explanation: string
          question_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          correct: NonNullable<Json>
          explanation?: string
          question_id: string
          updated_at?: string
        }
        Update: {
          correct?: NonNullable<Json>
          explanation?: string
          question_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "academy_question_keys_question_id_fkey"
            columns: ["question_id"]
            isOneToOne: true
            referencedRelation: "academy_questions"
            referencedColumns: ["id"]
          },
        ]
      }
      academy_questions: {
        Row: {
          active: boolean
          case_text: string | null
          created_at: string
          id: string
          lesson_id: string
          options: NonNullable<Json>
          prompt: string
          sort_order: number
          type: string
          updated_at: string
          academy__public_question: Json | null
        }
        ComputedFields: "academy__public_question"
        Insert: {
          active?: boolean
          case_text?: string | null
          created_at?: string
          id?: string
          lesson_id: string
          options: NonNullable<Json>
          prompt: string
          sort_order?: number
          type: string
          updated_at?: string
        }
        Update: {
          active?: boolean
          case_text?: string | null
          created_at?: string
          id?: string
          lesson_id?: string
          options?: NonNullable<Json>
          prompt?: string
          sort_order?: number
          type?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "academy_questions_lesson_id_fkey"
            columns: ["lesson_id"]
            isOneToOne: false
            referencedRelation: "academy_lessons"
            referencedColumns: ["id"]
          },
        ]
      }
      academy_quiz_attempts: {
        Row: {
          answers: NonNullable<Json>
          finished_at: string | null
          id: string
          kind: string
          lesson_id: string | null
          module_id: string | null
          pass_pct: number
          passed: boolean | null
          question_ids: string[]
          results: NonNullable<Json>
          score: number | null
          started_at: string
          total: number
          user_id: string
        }
        ComputedFields: never
        Insert: {
          answers?: NonNullable<Json>
          finished_at?: string | null
          id?: string
          kind: string
          lesson_id?: string | null
          module_id?: string | null
          pass_pct: number
          passed?: boolean | null
          question_ids: string[]
          results?: NonNullable<Json>
          score?: number | null
          started_at?: string
          total: number
          user_id: string
        }
        Update: {
          answers?: NonNullable<Json>
          finished_at?: string | null
          id?: string
          kind?: string
          lesson_id?: string | null
          module_id?: string | null
          pass_pct?: number
          passed?: boolean | null
          question_ids?: string[]
          results?: NonNullable<Json>
          score?: number | null
          started_at?: string
          total?: number
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "academy_quiz_attempts_lesson_id_fkey"
            columns: ["lesson_id"]
            isOneToOne: false
            referencedRelation: "academy_lessons"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "academy_quiz_attempts_module_id_fkey"
            columns: ["module_id"]
            isOneToOne: false
            referencedRelation: "academy_modules"
            referencedColumns: ["id"]
          },
        ]
      }
      academy_reactions: {
        Row: {
          answer_id: string
          art: string
          created_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          answer_id: string
          art?: string
          created_at?: string
          user_id: string
        }
        Update: {
          answer_id?: string
          art?: string
          created_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "academy_reactions_answer_id_fkey"
            columns: ["answer_id"]
            isOneToOne: false
            referencedRelation: "academy_reflection_answers"
            referencedColumns: ["id"]
          },
        ]
      }
      academy_reflection_answers: {
        Row: {
          created_at: string
          id: string
          reflection_id: string
          text: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          reflection_id: string
          text: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          reflection_id?: string
          text?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "academy_reflection_answers_reflection_id_fkey"
            columns: ["reflection_id"]
            isOneToOne: false
            referencedRelation: "academy_reflections"
            referencedColumns: ["id"]
          },
        ]
      }
      academy_reflections: {
        Row: {
          created_at: string
          frage: string
          group_id: string
          id: string
          woche: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          frage: string
          group_id: string
          id?: string
          woche: number
        }
        Update: {
          created_at?: string
          frage?: string
          group_id?: string
          id?: string
          woche?: number
        }
        Relationships: [
          {
            foreignKeyName: "academy_reflections_group_id_fkey"
            columns: ["group_id"]
            isOneToOne: false
            referencedRelation: "academy_groups"
            referencedColumns: ["id"]
          },
        ]
      }
      academy_review_items: {
        Row: {
          created_at: string
          due_at: string | null
          last_answered_at: string | null
          last_correct: boolean | null
          question_id: string
          step: number
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          due_at?: string | null
          last_answered_at?: string | null
          last_correct?: boolean | null
          question_id: string
          step?: number
          user_id: string
        }
        Update: {
          created_at?: string
          due_at?: string | null
          last_answered_at?: string | null
          last_correct?: boolean | null
          question_id?: string
          step?: number
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "academy_review_items_question_id_fkey"
            columns: ["question_id"]
            isOneToOne: false
            referencedRelation: "academy_questions"
            referencedColumns: ["id"]
          },
        ]
      }
      academy_selbsttests: {
        Row: {
          antworten: NonNullable<Json>
          created_at: string
          id: string
          saetze: string[]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          antworten: NonNullable<Json>
          created_at?: string
          id?: string
          saetze: string[]
          user_id?: string
        }
        Update: {
          antworten?: NonNullable<Json>
          created_at?: string
          id?: string
          saetze?: string[]
          user_id?: string
        }
        Relationships: []
      }
      academy_skill_confirmations: {
        Row: {
          beleg_art: string
          beleg_id: string
          bestaetigt_at: string
          bestaetigt_von: string
          faehigkeit: number
          id: string
          notiz: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          beleg_art: string
          beleg_id: string
          bestaetigt_at?: string
          bestaetigt_von: string
          faehigkeit: number
          id?: string
          notiz?: string | null
          user_id: string
        }
        Update: {
          beleg_art?: string
          beleg_id?: string
          bestaetigt_at?: string
          bestaetigt_von?: string
          faehigkeit?: number
          id?: string
          notiz?: string | null
          user_id?: string
        }
        Relationships: []
      }
      academy_submission_comments: {
        Row: {
          autor_id: string
          created_at: string
          id: string
          rolle: string
          submission_id: string
          text: string
        }
        ComputedFields: never
        Insert: {
          autor_id?: string
          created_at?: string
          id?: string
          rolle: string
          submission_id: string
          text: string
        }
        Update: {
          autor_id?: string
          created_at?: string
          id?: string
          rolle?: string
          submission_id?: string
          text?: string
        }
        Relationships: [
          {
            foreignKeyName: "academy_submission_comments_submission_id_fkey"
            columns: ["submission_id"]
            isOneToOne: false
            referencedRelation: "academy_submissions"
            referencedColumns: ["id"]
          },
        ]
      }
      academy_submissions: {
        Row: {
          created_at: string
          eingereicht_at: string | null
          id: string
          inhalt: NonNullable<Json>
          sichtbarkeit: string
          status: string
          stueck: number
          updated_at: string
          user_id: string
          version: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          eingereicht_at?: string | null
          id?: string
          inhalt?: NonNullable<Json>
          sichtbarkeit?: string
          status?: string
          stueck: number
          updated_at?: string
          user_id?: string
          version?: number
        }
        Update: {
          created_at?: string
          eingereicht_at?: string | null
          id?: string
          inhalt?: NonNullable<Json>
          sichtbarkeit?: string
          status?: string
          stueck?: number
          updated_at?: string
          user_id?: string
          version?: number
        }
        Relationships: []
      }
      academy_suchwort_synonyme: {
        Row: {
          synonyme: string[]
          wort: string
        }
        ComputedFields: never
        Insert: {
          synonyme: string[]
          wort: string
        }
        Update: {
          synonyme?: string[]
          wort?: string
        }
        Relationships: []
      }
      academy_training_sessions: {
        Row: {
          abgeschlossen_at: string | null
          created_at: string
          geteilt: boolean
          id: string
          pflichtpunkte: NonNullable<Json>
          stufe: number
          training_key: string
          user_id: string
          verlauf: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          abgeschlossen_at?: string | null
          created_at?: string
          geteilt?: boolean
          id?: string
          pflichtpunkte?: NonNullable<Json>
          stufe?: number
          training_key: string
          user_id?: string
          verlauf?: NonNullable<Json>
        }
        Update: {
          abgeschlossen_at?: string | null
          created_at?: string
          geteilt?: boolean
          id?: string
          pflichtpunkte?: NonNullable<Json>
          stufe?: number
          training_key?: string
          user_id?: string
          verlauf?: NonNullable<Json>
        }
        Relationships: []
      }
      academy_video_progress: {
        Row: {
          lesson_id: string
          max_sekunden: number
          sekunden: number
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          lesson_id: string
          max_sekunden?: number
          sekunden?: number
          updated_at?: string
          user_id?: string
        }
        Update: {
          lesson_id?: string
          max_sekunden?: number
          sekunden?: number
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "academy_video_progress_lesson_id_fkey"
            columns: ["lesson_id"]
            isOneToOne: false
            referencedRelation: "academy_lessons"
            referencedColumns: ["id"]
          },
        ]
      }
      academy_wartung_versuche: {
        Row: {
          answers: NonNullable<Json>
          credential_id: string
          finished_at: string | null
          id: string
          pass_pct: number
          passed: boolean | null
          question_ids: string[]
          results: NonNullable<Json>
          score: number | null
          started_at: string
          total: number
          user_id: string
          zyklus: number
        }
        ComputedFields: never
        Insert: {
          answers?: NonNullable<Json>
          credential_id: string
          finished_at?: string | null
          id?: string
          pass_pct?: number
          passed?: boolean | null
          question_ids: string[]
          results?: NonNullable<Json>
          score?: number | null
          started_at?: string
          total: number
          user_id: string
          zyklus: number
        }
        Update: {
          answers?: NonNullable<Json>
          credential_id?: string
          finished_at?: string | null
          id?: string
          pass_pct?: number
          passed?: boolean | null
          question_ids?: string[]
          results?: NonNullable<Json>
          score?: number | null
          started_at?: string
          total?: number
          user_id?: string
          zyklus?: number
        }
        Relationships: [
          {
            foreignKeyName: "academy_wartung_versuche_credential_id_fkey"
            columns: ["credential_id"]
            isOneToOne: false
            referencedRelation: "academy_credentials"
            referencedColumns: ["id"]
          },
        ]
      }
      accounting_periods: {
        Row: {
          locked_at: string
          locked_by: string | null
          period: string
        }
        ComputedFields: never
        Insert: {
          locked_at?: string
          locked_by?: string | null
          period: string
        }
        Update: {
          locked_at?: string
          locked_by?: string | null
          period?: string
        }
        Relationships: []
      }
      activity_logs: {
        Row: {
          action: string
          created_at: string
          details: Json | null
          entity_id: string | null
          entity_type: string | null
          id: string
          organization_id: string | null
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          action: string
          created_at?: string
          details?: Json | null
          entity_id?: string | null
          entity_type?: string | null
          id?: string
          organization_id?: string | null
          user_id?: string | null
        }
        Update: {
          action?: string
          created_at?: string
          details?: Json | null
          entity_id?: string | null
          entity_type?: string | null
          id?: string
          organization_id?: string | null
          user_id?: string | null
        }
        Relationships: []
      }
      admin_kunden_notizen: {
        Row: {
          angelegt_von: string | null
          created_at: string
          id: string
          kunde_id: string
          text: string
        }
        ComputedFields: never
        Insert: {
          angelegt_von?: string | null
          created_at?: string
          id?: string
          kunde_id: string
          text: string
        }
        Update: {
          angelegt_von?: string | null
          created_at?: string
          id?: string
          kunde_id?: string
          text?: string
        }
        Relationships: []
      }
      app_einwilligungen: {
        Row: {
          aktualisiert_at: string
          fassung: number
          mails: boolean
          statistik: boolean
          user_id: string
          verbessern: boolean
        }
        ComputedFields: never
        Insert: {
          aktualisiert_at?: string
          fassung?: number
          mails?: boolean
          statistik?: boolean
          user_id: string
          verbessern?: boolean
        }
        Update: {
          aktualisiert_at?: string
          fassung?: number
          mails?: boolean
          statistik?: boolean
          user_id?: string
          verbessern?: boolean
        }
        Relationships: []
      }
      automation_rules: {
        Row: {
          actions: Json | null
          conditions: Json | null
          created_at: string | null
          description: string | null
          id: string
          is_active: boolean | null
          name: string
          trigger_event: string
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          actions?: Json | null
          conditions?: Json | null
          created_at?: string | null
          description?: string | null
          id?: string
          is_active?: boolean | null
          name: string
          trigger_event: string
          updated_at?: string | null
        }
        Update: {
          actions?: Json | null
          conditions?: Json | null
          created_at?: string | null
          description?: string | null
          id?: string
          is_active?: boolean | null
          name?: string
          trigger_event?: string
          updated_at?: string | null
        }
        Relationships: []
      }
      bank_imports: {
        Row: {
          created_at: string
          created_by: string | null
          file_name: string
          format: string
          id: string
          period_from: string | null
          period_to: string | null
          row_count: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          file_name: string
          format: string
          id?: string
          period_from?: string | null
          period_to?: string | null
          row_count?: number
        }
        Update: {
          created_at?: string
          created_by?: string | null
          file_name?: string
          format?: string
          id?: string
          period_from?: string | null
          period_to?: string | null
          row_count?: number
        }
        Relationships: []
      }
      bank_transactions: {
        Row: {
          amount_cents: number
          booked_at: string | null
          booked_by: string | null
          booked_on: string
          counterparty: string | null
          counterparty_iban: string | null
          created_at: string
          credit_note_id: string | null
          fingerprint: string
          id: string
          import_id: string | null
          invoice_id: string | null
          purpose: string | null
          status: string
        }
        ComputedFields: never
        Insert: {
          amount_cents: number
          booked_at?: string | null
          booked_by?: string | null
          booked_on: string
          counterparty?: string | null
          counterparty_iban?: string | null
          created_at?: string
          credit_note_id?: string | null
          fingerprint: string
          id?: string
          import_id?: string | null
          invoice_id?: string | null
          purpose?: string | null
          status?: string
        }
        Update: {
          amount_cents?: number
          booked_at?: string | null
          booked_by?: string | null
          booked_on?: string
          counterparty?: string | null
          counterparty_iban?: string | null
          created_at?: string
          credit_note_id?: string | null
          fingerprint?: string
          id?: string
          import_id?: string | null
          invoice_id?: string | null
          purpose?: string | null
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "bank_transactions_import_id_fkey"
            columns: ["import_id"]
            isOneToOne: false
            referencedRelation: "bank_imports"
            referencedColumns: ["id"]
          },
        ]
      }
      billing_settings: {
        Row: {
          key: string
          updated_at: string
          updated_by: string | null
          value: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          key: string
          updated_at?: string
          updated_by?: string | null
          value?: NonNullable<Json>
        }
        Update: {
          key?: string
          updated_at?: string
          updated_by?: string | null
          value?: NonNullable<Json>
        }
        Relationships: []
      }
      booking_cv_uploads: {
        Row: {
          created_at: string
          file_name: string
          file_size: number | null
          hints: NonNullable<Json>
          id: string
          mime_type: string | null
          path: string
          raw_text: string | null
          recruiter_id: string
          used_by: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          file_name: string
          file_size?: number | null
          hints?: NonNullable<Json>
          id?: string
          mime_type?: string | null
          path: string
          raw_text?: string | null
          recruiter_id: string
          used_by?: string | null
        }
        Update: {
          created_at?: string
          file_name?: string
          file_size?: number | null
          hints?: NonNullable<Json>
          id?: string
          mime_type?: string | null
          path?: string
          raw_text?: string | null
          recruiter_id?: string
          used_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "booking_cv_uploads_used_by_fkey"
            columns: ["used_by"]
            isOneToOne: false
            referencedRelation: "recruiter_bookings"
            referencedColumns: ["id"]
          },
        ]
      }
      calendar_connections: {
        Row: {
          access_token_encrypted: string | null
          account_email: string | null
          connected_at: string
          error_message: string | null
          id: string
          last_used_at: string | null
          provider: string
          refresh_token_encrypted: string | null
          scopes: string | null
          status: string
          tenant_id: string | null
          token_expires_at: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          access_token_encrypted?: string | null
          account_email?: string | null
          connected_at?: string
          error_message?: string | null
          id?: string
          last_used_at?: string | null
          provider: string
          refresh_token_encrypted?: string | null
          scopes?: string | null
          status?: string
          tenant_id?: string | null
          token_expires_at?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          access_token_encrypted?: string | null
          account_email?: string | null
          connected_at?: string
          error_message?: string | null
          id?: string
          last_used_at?: string | null
          provider?: string
          refresh_token_encrypted?: string | null
          scopes?: string | null
          status?: string
          tenant_id?: string | null
          token_expires_at?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      calendar_it_requests: {
        Row: {
          approved_at: string | null
          created_at: string
          id: string
          it_email: string
          organization_id: string | null
          provider: string
          reminded_at: string | null
          requested_by: string
          sent_at: string
          status: string
          tenant_id: string | null
        }
        ComputedFields: never
        Insert: {
          approved_at?: string | null
          created_at?: string
          id?: string
          it_email: string
          organization_id?: string | null
          provider?: string
          reminded_at?: string | null
          requested_by: string
          sent_at?: string
          status?: string
          tenant_id?: string | null
        }
        Update: {
          approved_at?: string | null
          created_at?: string
          id?: string
          it_email?: string
          organization_id?: string | null
          provider?: string
          reminded_at?: string | null
          requested_by?: string
          sent_at?: string
          status?: string
          tenant_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "calendar_it_requests_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      calendar_oauth_states: {
        Row: {
          code_verifier: string | null
          created_at: string
          expires_at: string
          it_request_id: string | null
          provider: string
          purpose: string
          return_path: string | null
          state: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          code_verifier?: string | null
          created_at?: string
          expires_at: string
          it_request_id?: string | null
          provider?: string
          purpose: string
          return_path?: string | null
          state: string
          user_id?: string | null
        }
        Update: {
          code_verifier?: string | null
          created_at?: string
          expires_at?: string
          it_request_id?: string | null
          provider?: string
          purpose?: string
          return_path?: string | null
          state?: string
          user_id?: string | null
        }
        Relationships: []
      }
      candidate_activity_log: {
        Row: {
          activity_type: string
          candidate_id: string
          created_at: string | null
          description: string | null
          id: string
          metadata: Json | null
          recruiter_id: string
          related_alert_id: string | null
          related_submission_id: string | null
          title: string
        }
        ComputedFields: never
        Insert: {
          activity_type: string
          candidate_id: string
          created_at?: string | null
          description?: string | null
          id?: string
          metadata?: Json | null
          recruiter_id: string
          related_alert_id?: string | null
          related_submission_id?: string | null
          title: string
        }
        Update: {
          activity_type?: string
          candidate_id?: string
          created_at?: string | null
          description?: string | null
          id?: string
          metadata?: Json | null
          recruiter_id?: string
          related_alert_id?: string | null
          related_submission_id?: string | null
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "candidate_activity_log_candidate_id_fkey"
            columns: ["candidate_id"]
            isOneToOne: false
            referencedRelation: "candidate_job_overview"
            referencedColumns: ["candidate_id"]
          },
          {
            foreignKeyName: "candidate_activity_log_candidate_id_fkey"
            columns: ["candidate_id"]
            isOneToOne: false
            referencedRelation: "candidates"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "candidate_activity_log_candidate_id_fkey"
            columns: ["candidate_id"]
            isOneToOne: false
            referencedRelation: "client_interviews_view"
            referencedColumns: ["candidate_id"]
          },
          {
            foreignKeyName: "candidate_activity_log_candidate_id_fkey"
            columns: ["candidate_id"]
            isOneToOne: false
            referencedRelation: "client_offers_view"
            referencedColumns: ["candidate_id"]
          },
          {
            foreignKeyName: "candidate_activity_log_related_alert_id_fkey"
            columns: ["related_alert_id"]
            isOneToOne: false
            referencedRelation: "influence_alerts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "candidate_activity_log_related_submission_id_fkey"
            columns: ["related_submission_id"]
            isOneToOne: false
            referencedRelation: "candidate_rankings"
            referencedColumns: ["submission_id"]
          },
          {
            foreignKeyName: "candidate_activity_log_related_submission_id_fkey"
            columns: ["related_submission_id"]
            isOneToOne: false
            referencedRelation: "client_candidate_education_view"
            referencedColumns: ["submission_id"]
          },
          {
            foreignKeyName: "candidate_activity_log_related_submission_id_fkey"
            columns: ["related_submission_id"]
            isOneToOne: false
            referencedRelation: "client_candidate_experiences_view"
            referencedColumns: ["submission_id"]
          },
          {
            foreignKeyName: "candidate_activity_log_related_submission_id_fkey"
            columns: ["related_submission_id"]
            isOneToOne: false
            referencedRelation: "client_candidate_interview_view"
            referencedColumns: ["submission_id"]
          },
          {
            foreignKeyName: "candidate_activity_log_related_submission_id_fkey"
            columns: ["related_submission_id"]
            isOneToOne: false
            referencedRelation: "client_candidate_view"
            referencedColumns: ["submission_id"]
          },
          {
            foreignKeyName: "candidate_activity_log_related_submission_id_fkey"
            columns: ["related_submission_id"]
            isOneToOne: false
            referencedRelation: "client_submissions_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "candidate_activity_log_related_submission_id_fkey"
            columns: ["related_submission_id"]
            isOneToOne: false
            referencedRelation: "submissions"
            referencedColumns: ["id"]
          },
        ]
      }
      candidate_ai_assessment: {
        Row: {
          candidate_id: string
          communication_score: number | null
          created_at: string | null
          culture_fit: number | null
          generated_at: string | null
          id: string
          key_highlights: Json | null
          model_version: string | null
          opportunity_factors: Json | null
          opportunity_level: string | null
          overall_score: number | null
          placement_probability: number | null
          reasoning: string | null
          recommendation: string | null
          risk_factors: Json | null
          risk_level: string | null
          technical_fit: number | null
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          candidate_id: string
          communication_score?: number | null
          created_at?: string | null
          culture_fit?: number | null
          generated_at?: string | null
          id?: string
          key_highlights?: Json | null
          model_version?: string | null
          opportunity_factors?: Json | null
          opportunity_level?: string | null
          overall_score?: number | null
          placement_probability?: number | null
          reasoning?: string | null
          recommendation?: string | null
          risk_factors?: Json | null
          risk_level?: string | null
          technical_fit?: number | null
          updated_at?: string | null
        }
        Update: {
          candidate_id?: string
          communication_score?: number | null
          created_at?: string | null
          culture_fit?: number | null
          generated_at?: string | null
          id?: string
          key_highlights?: Json | null
          model_version?: string | null
          opportunity_factors?: Json | null
          opportunity_level?: string | null
          overall_score?: number | null
          placement_probability?: number | null
          reasoning?: string | null
          recommendation?: string | null
          risk_factors?: Json | null
          risk_level?: string | null
          technical_fit?: number | null
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "candidate_ai_assessment_candidate_id_fkey"
            columns: ["candidate_id"]
            isOneToOne: false
            referencedRelation: "candidate_job_overview"
            referencedColumns: ["candidate_id"]
          },
          {
            foreignKeyName: "candidate_ai_assessment_candidate_id_fkey"
            columns: ["candidate_id"]
            isOneToOne: false
            referencedRelation: "candidates"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "candidate_ai_assessment_candidate_id_fkey"
            columns: ["candidate_id"]
            isOneToOne: false
            referencedRelation: "client_interviews_view"
            referencedColumns: ["candidate_id"]
          },
          {
            foreignKeyName: "candidate_ai_assessment_candidate_id_fkey"
            columns: ["candidate_id"]
            isOneToOne: false
            referencedRelation: "client_offers_view"
            referencedColumns: ["candidate_id"]
          },
        ]
      }
      candidate_behavior: {
        Row: {
          candidate_id: string
          closing_probability: number | null
          company_profile_viewed: boolean | null
          confidence_score: number | null
          created_at: string | null
          days_since_engagement: number | null
          emails_opened: number | null
          emails_sent: number | null
          engagement_level: string | null
          hesitation_signals: Json | null
          id: string
          interview_readiness_score: number | null
          last_engagement_at: string | null
          links_clicked: number | null
          motivation_indicators: Json | null
          opt_in_response_time_hours: number | null
          prep_materials_viewed: number | null
          salary_tool_used: boolean | null
          submission_id: string
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          candidate_id: string
          closing_probability?: number | null
          company_profile_viewed?: boolean | null
          confidence_score?: number | null
          created_at?: string | null
          days_since_engagement?: number | null
          emails_opened?: number | null
          emails_sent?: number | null
          engagement_level?: string | null
          hesitation_signals?: Json | null
          id?: string
          interview_readiness_score?: number | null
          last_engagement_at?: string | null
          links_clicked?: number | null
          motivation_indicators?: Json | null
          opt_in_response_time_hours?: number | null
          prep_materials_viewed?: number | null
          salary_tool_used?: boolean | null
          submission_id: string
          updated_at?: string | null
        }
        Update: {
          candidate_id?: string
          closing_probability?: number | null
          company_profile_viewed?: boolean | null
          confidence_score?: number | null
          created_at?: string | null
          days_since_engagement?: number | null
          emails_opened?: number | null
          emails_sent?: number | null
          engagement_level?: string | null
          hesitation_signals?: Json | null
          id?: string
          interview_readiness_score?: number | null
          last_engagement_at?: string | null
          links_clicked?: number | null
          motivation_indicators?: Json | null
          opt_in_response_time_hours?: number | null
          prep_materials_viewed?: number | null
          salary_tool_used?: boolean | null
          submission_id?: string
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "candidate_behavior_candidate_id_fkey"
            columns: ["candidate_id"]
            isOneToOne: false
            referencedRelation: "candidate_job_overview"
            referencedColumns: ["candidate_id"]
          },
          {
            foreignKeyName: "candidate_behavior_candidate_id_fkey"
            columns: ["candidate_id"]
            isOneToOne: false
            referencedRelation: "candidates"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "candidate_behavior_candidate_id_fkey"
            columns: ["candidate_id"]
            isOneToOne: false
            referencedRelation: "client_interviews_view"
            referencedColumns: ["candidate_id"]
          },
          {
            foreignKeyName: "candidate_behavior_candidate_id_fkey"
            columns: ["candidate_id"]
            isOneToOne: false
            referencedRelation: "client_offers_view"
            referencedColumns: ["candidate_id"]
          },
          {
            foreignKeyName: "candidate_behavior_submission_id_fkey"
            columns: ["submission_id"]
            isOneToOne: true
            referencedRelation: "candidate_rankings"
            referencedColumns: ["submission_id"]
          },
          {
            foreignKeyName: "candidate_behavior_submission_id_fkey"
            columns: ["submission_id"]
            isOneToOne: true
            referencedRelation: "client_candidate_education_view"
            referencedColumns: ["submission_id"]
          },
          {
            foreignKeyName: "candidate_behavior_submission_id_fkey"
            columns: ["submission_id"]
            isOneToOne: true
            referencedRelation: "client_candidate_experiences_view"
            referencedColumns: ["submission_id"]
          },
          {
            foreignKeyName: "candidate_behavior_submission_id_fkey"
            columns: ["submission_id"]
            isOneToOne: true
            referencedRelation: "client_candidate_interview_view"
            referencedColumns: ["submission_id"]
          },
          {
            foreignKeyName: "candidate_behavior_submission_id_fkey"
            columns: ["submission_id"]
            isOneToOne: true
            referencedRelation: "client_candidate_view"
            referencedColumns: ["submission_id"]
          },
          {
            foreignKeyName: "candidate_behavior_submission_id_fkey"
            columns: ["submission_id"]
            isOneToOne: true
            referencedRelation: "client_submissions_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "candidate_behavior_submission_id_fkey"
            columns: ["submission_id"]
            isOneToOne: true
            referencedRelation: "submissions"
            referencedColumns: ["id"]
          },
        ]
      }
      candidate_capture_sources: {
        Row: {
          candidate_id: string
          created_at: string
          expires_at: string | null
          id: string
          kind: string
          label: string | null
          raw_text: string | null
          recording_consent: boolean | null
          recruiter_id: string
          suggestions_accepted: number | null
          suggestions_total: number | null
        }
        ComputedFields: never
        Insert: {
          candidate_id: string
          created_at?: string
          expires_at?: string | null
          id?: string
          kind: string
          label?: string | null
          raw_text?: string | null
          recording_consent?: boolean | null
          recruiter_id: string
          suggestions_accepted?: number | null
          suggestions_total?: number | null
        }
        Update: {
          candidate_id?: string
          created_at?: string
          expires_at?: string | null
          id?: string
          kind?: string
          label?: string | null
          raw_text?: string | null
          recording_consent?: boolean | null
          recruiter_id?: string
          suggestions_accepted?: number | null
          suggestions_total?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "candidate_capture_sources_candidate_id_fkey"
            columns: ["candidate_id"]
            isOneToOne: false
            referencedRelation: "candidate_job_overview"
            referencedColumns: ["candidate_id"]
          },
          {
            foreignKeyName: "candidate_capture_sources_candidate_id_fkey"
            columns: ["candidate_id"]
            isOneToOne: false
            referencedRelation: "candidates"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "candidate_capture_sources_candidate_id_fkey"
            columns: ["candidate_id"]
            isOneToOne: false
            referencedRelation: "client_interviews_view"
            referencedColumns: ["candidate_id"]
          },
          {
            foreignKeyName: "candidate_capture_sources_candidate_id_fkey"
            columns: ["candidate_id"]
            isOneToOne: false
            referencedRelation: "client_offers_view"
            referencedColumns: ["candidate_id"]
          },
        ]
      }
      candidate_client_summary: {
        Row: {
          candidate_id: string
          career_goals: string | null
          change_motivation_status: string | null
          change_motivation_summary: string | null
          created_at: string | null
          deal_probability: number | null
          executive_summary: string | null
          fit_assessment: string | null
          generated_at: string | null
          hard_facts: Json | null
          id: string
          job_hopper_analysis: Json | null
          key_selling_points: Json | null
          model_version: string | null
          positive_factors: Json | null
          primary_domain: string | null
          recommendation: string | null
          recommendation_score: number | null
          risk_factors: Json | null
          role_archetype: string | null
          submission_id: string | null
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          candidate_id: string
          career_goals?: string | null
          change_motivation_status?: string | null
          change_motivation_summary?: string | null
          created_at?: string | null
          deal_probability?: number | null
          executive_summary?: string | null
          fit_assessment?: string | null
          generated_at?: string | null
          hard_facts?: Json | null
          id?: string
          job_hopper_analysis?: Json | null
          key_selling_points?: Json | null
          model_version?: string | null
          positive_factors?: Json | null
          primary_domain?: string | null
          recommendation?: string | null
          recommendation_score?: number | null
          risk_factors?: Json | null
          role_archetype?: string | null
          submission_id?: string | null
          updated_at?: string | null
        }
        Update: {
          candidate_id?: string
          career_goals?: string | null
          change_motivation_status?: string | null
          change_motivation_summary?: string | null
          created_at?: string | null
          deal_probability?: number | null
          executive_summary?: string | null
          fit_assessment?: string | null
          generated_at?: string | null
          hard_facts?: Json | null
          id?: string
          job_hopper_analysis?: Json | null
          key_selling_points?: Json | null
          model_version?: string | null
          positive_factors?: Json | null
          primary_domain?: string | null
          recommendation?: string | null
          recommendation_score?: number | null
          risk_factors?: Json | null
          role_archetype?: string | null
          submission_id?: string | null
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "candidate_client_summary_candidate_id_fkey"
            columns: ["candidate_id"]
            isOneToOne: true
            referencedRelation: "candidate_job_overview"
            referencedColumns: ["candidate_id"]
          },
          {
            foreignKeyName: "candidate_client_summary_candidate_id_fkey"
            columns: ["candidate_id"]
            isOneToOne: true
            referencedRelation: "candidates"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "candidate_client_summary_candidate_id_fkey"
            columns: ["candidate_id"]
            isOneToOne: true
            referencedRelation: "client_interviews_view"
            referencedColumns: ["candidate_id"]
          },
          {
            foreignKeyName: "candidate_client_summary_candidate_id_fkey"
            columns: ["candidate_id"]
            isOneToOne: true
            referencedRelation: "client_offers_view"
            referencedColumns: ["candidate_id"]
          },
          {
            foreignKeyName: "candidate_client_summary_submission_id_fkey"
            columns: ["submission_id"]
            isOneToOne: false
            referencedRelation: "candidate_rankings"
            referencedColumns: ["submission_id"]
          },
          {
            foreignKeyName: "candidate_client_summary_submission_id_fkey"
            columns: ["submission_id"]
            isOneToOne: false
            referencedRelation: "client_candidate_education_view"
            referencedColumns: ["submission_id"]
          },
          {
            foreignKeyName: "candidate_client_summary_submission_id_fkey"
            columns: ["submission_id"]
            isOneToOne: false
            referencedRelation: "client_candidate_experiences_view"
            referencedColumns: ["submission_id"]
          },
          {
            foreignKeyName: "candidate_client_summary_submission_id_fkey"
            columns: ["submission_id"]
            isOneToOne: false
            referencedRelation: "client_candidate_interview_view"
            referencedColumns: ["submission_id"]
          },
          {
            foreignKeyName: "candidate_client_summary_submission_id_fkey"
            columns: ["submission_id"]
            isOneToOne: false
            referencedRelation: "client_candidate_view"
            referencedColumns: ["submission_id"]
          },
          {
            foreignKeyName: "candidate_client_summary_submission_id_fkey"
            columns: ["submission_id"]
            isOneToOne: false
            referencedRelation: "client_submissions_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "candidate_client_summary_submission_id_fkey"
            columns: ["submission_id"]
            isOneToOne: false
            referencedRelation: "submissions"
            referencedColumns: ["id"]
          },
        ]
      }
      candidate_comments: {
        Row: {
          activity_type: string | null
          content: string
          created_at: string
          id: string
          mentioned_user_ids: string[]
          submission_id: string
          updated_at: string
          user_id: string
          visibility: string | null
        }
        ComputedFields: never
        Insert: {
          activity_type?: string | null
          content: string
          created_at?: string
          id?: string
          mentioned_user_ids?: string[]
          submission_id: string
          updated_at?: string
          user_id: string
          visibility?: string | null
        }
        Update: {
          activity_type?: string | null
          content?: string
          created_at?: string
          id?: string
          mentioned_user_ids?: string[]
          submission_id?: string
          updated_at?: string
          user_id?: string
          visibility?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "candidate_comments_submission_id_fkey"
            columns: ["submission_id"]
            isOneToOne: false
            referencedRelation: "candidate_rankings"
            referencedColumns: ["submission_id"]
          },
          {
            foreignKeyName: "candidate_comments_submission_id_fkey"
            columns: ["submission_id"]
            isOneToOne: false
            referencedRelation: "client_candidate_education_view"
            referencedColumns: ["submission_id"]
          },
          {
            foreignKeyName: "candidate_comments_submission_id_fkey"
            columns: ["submission_id"]
            isOneToOne: false
            referencedRelation: "client_candidate_experiences_view"
            referencedColumns: ["submission_id"]
          },
          {
            foreignKeyName: "candidate_comments_submission_id_fkey"
            columns: ["submission_id"]
            isOneToOne: false
            referencedRelation: "client_candidate_interview_view"
            referencedColumns: ["submission_id"]
          },
          {
            foreignKeyName: "candidate_comments_submission_id_fkey"
            columns: ["submission_id"]
            isOneToOne: false
            referencedRelation: "client_candidate_view"
            referencedColumns: ["submission_id"]
          },
          {
            foreignKeyName: "candidate_comments_submission_id_fkey"
            columns: ["submission_id"]
            isOneToOne: false
            referencedRelation: "client_submissions_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "candidate_comments_submission_id_fkey"
            columns: ["submission_id"]
            isOneToOne: false
            referencedRelation: "submissions"
            referencedColumns: ["id"]
          },
        ]
      }
      candidate_commitment_updates: {
        Row: {
          candidate_id: string
          commitment_level: string
          created_at: string
          id: string
          previous_level: string | null
          reason: string | null
          recruiter_id: string
          submission_id: string | null
        }
        ComputedFields: never
        Insert: {
          candidate_id: string
          commitment_level: string
          created_at?: string
          id?: string
          previous_level?: string | null
          reason?: string | null
          recruiter_id: string
          submission_id?: string | null
        }
        Update: {
          candidate_id?: string
          commitment_level?: string
          created_at?: string
          id?: string
          previous_level?: string | null
          reason?: string | null
          recruiter_id?: string
          submission_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "candidate_commitment_updates_candidate_id_fkey"
            columns: ["candidate_id"]
            isOneToOne: false
            referencedRelation: "candidate_job_overview"
            referencedColumns: ["candidate_id"]
          },
          {
            foreignKeyName: "candidate_commitment_updates_candidate_id_fkey"
            columns: ["candidate_id"]
            isOneToOne: false
            referencedRelation: "candidates"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "candidate_commitment_updates_candidate_id_fkey"
            columns: ["candidate_id"]
            isOneToOne: false
            referencedRelation: "client_interviews_view"
            referencedColumns: ["candidate_id"]
          },
          {
            foreignKeyName: "candidate_commitment_updates_candidate_id_fkey"
            columns: ["candidate_id"]
            isOneToOne: false
            referencedRelation: "client_offers_view"
            referencedColumns: ["candidate_id"]
          },
          {
            foreignKeyName: "candidate_commitment_updates_submission_id_fkey"
            columns: ["submission_id"]
            isOneToOne: false
            referencedRelation: "candidate_rankings"
            referencedColumns: ["submission_id"]
          },
          {
            foreignKeyName: "candidate_commitment_updates_submission_id_fkey"
            columns: ["submission_id"]
            isOneToOne: false
            referencedRelation: "client_candidate_education_view"
            referencedColumns: ["submission_id"]
          },
          {
            foreignKeyName: "candidate_commitment_updates_submission_id_fkey"
            columns: ["submission_id"]
            isOneToOne: false
            referencedRelation: "client_candidate_experiences_view"
            referencedColumns: ["submission_id"]
          },
          {
            foreignKeyName: "candidate_commitment_updates_submission_id_fkey"
            columns: ["submission_id"]
            isOneToOne: false
            referencedRelation: "client_candidate_interview_view"
            referencedColumns: ["submission_id"]
          },
          {
            foreignKeyName: "candidate_commitment_updates_submission_id_fkey"
            columns: ["submission_id"]
            isOneToOne: false
            referencedRelation: "client_candidate_view"
            referencedColumns: ["submission_id"]
          },
          {
            foreignKeyName: "candidate_commitment_updates_submission_id_fkey"
            columns: ["submission_id"]
            isOneToOne: false
            referencedRelation: "client_submissions_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "candidate_commitment_updates_submission_id_fkey"
            columns: ["submission_id"]
            isOneToOne: false
            referencedRelation: "submissions"
            referencedColumns: ["id"]
          },
        ]
      }
      candidate_conflicts: {
        Row: {
          candidate_id: string
          conflict_type: string
          created_at: string | null
          id: string
          resolution_notes: string | null
          resolved: boolean | null
          resolved_by: string | null
          severity: string | null
          submission_a_id: string
          submission_b_id: string
        }
        ComputedFields: never
        Insert: {
          candidate_id: string
          conflict_type: string
          created_at?: string | null
          id?: string
          resolution_notes?: string | null
          resolved?: boolean | null
          resolved_by?: string | null
          severity?: string | null
          submission_a_id: string
          submission_b_id: string
        }
        Update: {
          candidate_id?: string
          conflict_type?: string
          created_at?: string | null
          id?: string
          resolution_notes?: string | null
          resolved?: boolean | null
          resolved_by?: string | null
          severity?: string | null
          submission_a_id?: string
          submission_b_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "candidate_conflicts_candidate_id_fkey"
            columns: ["candidate_id"]
            isOneToOne: false
            referencedRelation: "candidate_job_overview"
            referencedColumns: ["candidate_id"]
          },
          {
            foreignKeyName: "candidate_conflicts_candidate_id_fkey"
            columns: ["candidate_id"]
            isOneToOne: false
            referencedRelation: "candidates"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "candidate_conflicts_candidate_id_fkey"
            columns: ["candidate_id"]
            isOneToOne: false
            referencedRelation: "client_interviews_view"
            referencedColumns: ["candidate_id"]
          },
          {
            foreignKeyName: "candidate_conflicts_candidate_id_fkey"
            columns: ["candidate_id"]
            isOneToOne: false
            referencedRelation: "client_offers_view"
            referencedColumns: ["candidate_id"]
          },
          {
            foreignKeyName: "candidate_conflicts_submission_a_id_fkey"
            columns: ["submission_a_id"]
            isOneToOne: false
            referencedRelation: "candidate_rankings"
            referencedColumns: ["submission_id"]
          },
          {
            foreignKeyName: "candidate_conflicts_submission_a_id_fkey"
            columns: ["submission_a_id"]
            isOneToOne: false
            referencedRelation: "client_candidate_education_view"
            referencedColumns: ["submission_id"]
          },
          {
            foreignKeyName: "candidate_conflicts_submission_a_id_fkey"
            columns: ["submission_a_id"]
            isOneToOne: false
            referencedRelation: "client_candidate_experiences_view"
            referencedColumns: ["submission_id"]
          },
          {
            foreignKeyName: "candidate_conflicts_submission_a_id_fkey"
            columns: ["submission_a_id"]
            isOneToOne: false
            referencedRelation: "client_candidate_interview_view"
            referencedColumns: ["submission_id"]
          },
          {
            foreignKeyName: "candidate_conflicts_submission_a_id_fkey"
            columns: ["submission_a_id"]
            isOneToOne: false
            referencedRelation: "client_candidate_view"
            referencedColumns: ["submission_id"]
          },
          {
            foreignKeyName: "candidate_conflicts_submission_a_id_fkey"
            columns: ["submission_a_id"]
            isOneToOne: false
            referencedRelation: "client_submissions_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "candidate_conflicts_submission_a_id_fkey"
            columns: ["submission_a_id"]
            isOneToOne: false
            referencedRelation: "submissions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "candidate_conflicts_submission_b_id_fkey"
            columns: ["submission_b_id"]
            isOneToOne: false
            referencedRelation: "candidate_rankings"
            referencedColumns: ["submission_id"]
          },
          {
            foreignKeyName: "candidate_conflicts_submission_b_id_fkey"
            columns: ["submission_b_id"]
            isOneToOne: false
            referencedRelation: "client_candidate_education_view"
            referencedColumns: ["submission_id"]
          },
          {
            foreignKeyName: "candidate_conflicts_submission_b_id_fkey"
            columns: ["submission_b_id"]
            isOneToOne: false
            referencedRelation: "client_candidate_experiences_view"
            referencedColumns: ["submission_id"]
          },
          {
            foreignKeyName: "candidate_conflicts_submission_b_id_fkey"
            columns: ["submission_b_id"]
            isOneToOne: false
            referencedRelation: "client_candidate_interview_view"
            referencedColumns: ["submission_id"]
          },
          {
            foreignKeyName: "candidate_conflicts_submission_b_id_fkey"
            columns: ["submission_b_id"]
            isOneToOne: false
            referencedRelation: "client_candidate_view"
            referencedColumns: ["submission_id"]
          },
          {
            foreignKeyName: "candidate_conflicts_submission_b_id_fkey"
            columns: ["submission_b_id"]
            isOneToOne: false
            referencedRelation: "client_submissions_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "candidate_conflicts_submission_b_id_fkey"
            columns: ["submission_b_id"]
            isOneToOne: false
            referencedRelation: "submissions"
            referencedColumns: ["id"]
          },
        ]
      }
      candidate_documents: {
        Row: {
          candidate_id: string
          confirmed_current_at: string | null
          created_at: string | null
          document_type: string
          extracted: Json | null
          file_name: string
          file_size: number | null
          file_url: string
          id: string
          is_current: boolean | null
          mime_type: string | null
          notes: string | null
          uploaded_by: string | null
          version: number | null
        }
        ComputedFields: never
        Insert: {
          candidate_id: string
          confirmed_current_at?: string | null
          created_at?: string | null
          document_type: string
          extracted?: Json | null
          file_name: string
          file_size?: number | null
          file_url: string
          id?: string
          is_current?: boolean | null
          mime_type?: string | null
          notes?: string | null
          uploaded_by?: string | null
          version?: number | null
        }
        Update: {
          candidate_id?: string
          confirmed_current_at?: string | null
          created_at?: string | null
          document_type?: string
          extracted?: Json | null
          file_name?: string
          file_size?: number | null
          file_url?: string
          id?: string
          is_current?: boolean | null
          mime_type?: string | null
          notes?: string | null
          uploaded_by?: string | null
          version?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "candidate_documents_candidate_id_fkey"
            columns: ["candidate_id"]
            isOneToOne: false
            referencedRelation: "candidate_job_overview"
            referencedColumns: ["candidate_id"]
          },
          {
            foreignKeyName: "candidate_documents_candidate_id_fkey"
            columns: ["candidate_id"]
            isOneToOne: false
            referencedRelation: "candidates"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "candidate_documents_candidate_id_fkey"
            columns: ["candidate_id"]
            isOneToOne: false
            referencedRelation: "client_interviews_view"
            referencedColumns: ["candidate_id"]
          },
          {
            foreignKeyName: "candidate_documents_candidate_id_fkey"
            columns: ["candidate_id"]
            isOneToOne: false
            referencedRelation: "client_offers_view"
            referencedColumns: ["candidate_id"]
          },
        ]
      }
      candidate_educations: {
        Row: {
          candidate_id: string
          created_at: string | null
          degree: string | null
          field_of_study: string | null
          grade: string | null
          graduation_year: number | null
          id: string
          institution: string
          sort_order: number | null
        }
        ComputedFields: never
        Insert: {
          candidate_id: string
          created_at?: string | null
          degree?: string | null
          field_of_study?: string | null
          grade?: string | null
          graduation_year?: number | null
          id?: string
          institution: string
          sort_order?: number | null
        }
        Update: {
          candidate_id?: string
          created_at?: string | null
          degree?: string | null
          field_of_study?: string | null
          grade?: string | null
          graduation_year?: number | null
          id?: string
          institution?: string
          sort_order?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "candidate_educations_candidate_id_fkey"
            columns: ["candidate_id"]
            isOneToOne: false
            referencedRelation: "candidate_job_overview"
            referencedColumns: ["candidate_id"]
          },
          {
            foreignKeyName: "candidate_educations_candidate_id_fkey"
            columns: ["candidate_id"]
            isOneToOne: false
            referencedRelation: "candidates"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "candidate_educations_candidate_id_fkey"
            columns: ["candidate_id"]
            isOneToOne: false
            referencedRelation: "client_interviews_view"
            referencedColumns: ["candidate_id"]
          },
          {
            foreignKeyName: "candidate_educations_candidate_id_fkey"
            columns: ["candidate_id"]
            isOneToOne: false
            referencedRelation: "client_offers_view"
            referencedColumns: ["candidate_id"]
          },
        ]
      }
      candidate_experiences: {
        Row: {
          candidate_id: string
          company_name: string
          created_at: string | null
          description: string | null
          end_date: string | null
          id: string
          is_current: boolean | null
          job_title: string
          location: string | null
          sort_order: number | null
          start_date: string | null
        }
        ComputedFields: never
        Insert: {
          candidate_id: string
          company_name: string
          created_at?: string | null
          description?: string | null
          end_date?: string | null
          id?: string
          is_current?: boolean | null
          job_title: string
          location?: string | null
          sort_order?: number | null
          start_date?: string | null
        }
        Update: {
          candidate_id?: string
          company_name?: string
          created_at?: string | null
          description?: string | null
          end_date?: string | null
          id?: string
          is_current?: boolean | null
          job_title?: string
          location?: string | null
          sort_order?: number | null
          start_date?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "candidate_experiences_candidate_id_fkey"
            columns: ["candidate_id"]
            isOneToOne: false
            referencedRelation: "candidate_job_overview"
            referencedColumns: ["candidate_id"]
          },
          {
            foreignKeyName: "candidate_experiences_candidate_id_fkey"
            columns: ["candidate_id"]
            isOneToOne: false
            referencedRelation: "candidates"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "candidate_experiences_candidate_id_fkey"
            columns: ["candidate_id"]
            isOneToOne: false
            referencedRelation: "client_interviews_view"
            referencedColumns: ["candidate_id"]
          },
          {
            foreignKeyName: "candidate_experiences_candidate_id_fkey"
            columns: ["candidate_id"]
            isOneToOne: false
            referencedRelation: "client_offers_view"
            referencedColumns: ["candidate_id"]
          },
        ]
      }
      candidate_fit_assessments: {
        Row: {
          bonus_qualifications: NonNullable<Json>
          candidate_id: string
          career_trajectory: Json | null
          created_at: string
          dimension_scores: NonNullable<Json>
          executive_summary: string
          gap_analysis: NonNullable<Json>
          generated_at: string
          generated_by: string | null
          generation_time_ms: number | null
          id: string
          implicit_competencies: NonNullable<Json>
          input_data_hash: string | null
          job_id: string
          model_used: string
          motivation_fit: Json | null
          overall_score: number
          overall_verdict: string
          prompt_version: string
          rejection_reasoning: string | null
          requirement_assessments: NonNullable<Json>
          submission_id: string
          updated_at: string
          verdict_confidence: string
        }
        ComputedFields: never
        Insert: {
          bonus_qualifications?: NonNullable<Json>
          candidate_id: string
          career_trajectory?: Json | null
          created_at?: string
          dimension_scores?: NonNullable<Json>
          executive_summary: string
          gap_analysis?: NonNullable<Json>
          generated_at?: string
          generated_by?: string | null
          generation_time_ms?: number | null
          id?: string
          implicit_competencies?: NonNullable<Json>
          input_data_hash?: string | null
          job_id: string
          model_used?: string
          motivation_fit?: Json | null
          overall_score: number
          overall_verdict: string
          prompt_version?: string
          rejection_reasoning?: string | null
          requirement_assessments?: NonNullable<Json>
          submission_id: string
          updated_at?: string
          verdict_confidence: string
        }
        Update: {
          bonus_qualifications?: NonNullable<Json>
          candidate_id?: string
          career_trajectory?: Json | null
          created_at?: string
          dimension_scores?: NonNullable<Json>
          executive_summary?: string
          gap_analysis?: NonNullable<Json>
          generated_at?: string
          generated_by?: string | null
          generation_time_ms?: number | null
          id?: string
          implicit_competencies?: NonNullable<Json>
          input_data_hash?: string | null
          job_id?: string
          model_used?: string
          motivation_fit?: Json | null
          overall_score?: number
          overall_verdict?: string
          prompt_version?: string
          rejection_reasoning?: string | null
          requirement_assessments?: NonNullable<Json>
          submission_id?: string
          updated_at?: string
          verdict_confidence?: string
        }
        Relationships: [
          {
            foreignKeyName: "candidate_fit_assessments_candidate_id_fkey"
            columns: ["candidate_id"]
            isOneToOne: false
            referencedRelation: "candidate_job_overview"
            referencedColumns: ["candidate_id"]
          },
          {
            foreignKeyName: "candidate_fit_assessments_candidate_id_fkey"
            columns: ["candidate_id"]
            isOneToOne: false
            referencedRelation: "candidates"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "candidate_fit_assessments_candidate_id_fkey"
            columns: ["candidate_id"]
            isOneToOne: false
            referencedRelation: "client_interviews_view"
            referencedColumns: ["candidate_id"]
          },
          {
            foreignKeyName: "candidate_fit_assessments_candidate_id_fkey"
            columns: ["candidate_id"]
            isOneToOne: false
            referencedRelation: "client_offers_view"
            referencedColumns: ["candidate_id"]
          },
          {
            foreignKeyName: "candidate_fit_assessments_job_id_fkey"
            columns: ["job_id"]
            isOneToOne: false
            referencedRelation: "jobs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "candidate_fit_assessments_job_id_fkey"
            columns: ["job_id"]
            isOneToOne: false
            referencedRelation: "recruiter_jobs_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "candidate_fit_assessments_submission_id_fkey"
            columns: ["submission_id"]
            isOneToOne: true
            referencedRelation: "candidate_rankings"
            referencedColumns: ["submission_id"]
          },
          {
            foreignKeyName: "candidate_fit_assessments_submission_id_fkey"
            columns: ["submission_id"]
            isOneToOne: true
            referencedRelation: "client_candidate_education_view"
            referencedColumns: ["submission_id"]
          },
          {
            foreignKeyName: "candidate_fit_assessments_submission_id_fkey"
            columns: ["submission_id"]
            isOneToOne: true
            referencedRelation: "client_candidate_experiences_view"
            referencedColumns: ["submission_id"]
          },
          {
            foreignKeyName: "candidate_fit_assessments_submission_id_fkey"
            columns: ["submission_id"]
            isOneToOne: true
            referencedRelation: "client_candidate_interview_view"
            referencedColumns: ["submission_id"]
          },
          {
            foreignKeyName: "candidate_fit_assessments_submission_id_fkey"
            columns: ["submission_id"]
            isOneToOne: true
            referencedRelation: "client_candidate_view"
            referencedColumns: ["submission_id"]
          },
          {
            foreignKeyName: "candidate_fit_assessments_submission_id_fkey"
            columns: ["submission_id"]
            isOneToOne: true
            referencedRelation: "client_submissions_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "candidate_fit_assessments_submission_id_fkey"
            columns: ["submission_id"]
            isOneToOne: true
            referencedRelation: "submissions"
            referencedColumns: ["id"]
          },
        ]
      }
      candidate_interview_notes: {
        Row: {
          additional_notes: string | null
          blocked_companies: string[]
          candidate_id: string
          career_3_5_year_plan: string | null
          career_actions_taken: string | null
          career_ultimate_goal: string | null
          career_what_didnt_work: string | null
          career_what_worked: string | null
          change_motivation: string | null
          change_motivation_tags: string[] | null
          change_readiness: string | null
          company_size_pref: string | null
          created_at: string | null
          current_negative: string | null
          current_positive: string | null
          discussed_internally: string | null
          earliest_start_date: string | null
          frequency_of_issues: string | null
          id: string
          industry_change: string | null
          international_pref: string | null
          interview_date: string | null
          interview_type: string | null
          leadership_also_functional: boolean | null
          leadership_functional_size: number | null
          leadership_scope: string | null
          leadership_team_size: number | null
          non_compete: string | null
          notice_period: string | null
          offer_requirements: string[] | null
          other_applications: string | null
          other_applications_notes: string | null
          presentation_consent: boolean | null
          presentation_consent_at: string | null
          previous_process_issues: string | null
          recommendation_level: string | null
          recommendation_notes: string | null
          recruiter_id: string
          salary_basis: string | null
          salary_current: string | null
          salary_desired: string | null
          salary_minimum: string | null
          specific_incident: string | null
          status: string | null
          summary_cultural_fit: string | null
          summary_key_requirements: string | null
          summary_motivation: string | null
          summary_notice: string | null
          summary_salary: string | null
          updated_at: string | null
          why_now: string | null
          would_recommend: boolean | null
          would_stay_answer: string | null
          would_stay_if_matched: boolean | null
        }
        ComputedFields: never
        Insert: {
          additional_notes?: string | null
          blocked_companies?: string[]
          candidate_id: string
          career_3_5_year_plan?: string | null
          career_actions_taken?: string | null
          career_ultimate_goal?: string | null
          career_what_didnt_work?: string | null
          career_what_worked?: string | null
          change_motivation?: string | null
          change_motivation_tags?: string[] | null
          change_readiness?: string | null
          company_size_pref?: string | null
          created_at?: string | null
          current_negative?: string | null
          current_positive?: string | null
          discussed_internally?: string | null
          earliest_start_date?: string | null
          frequency_of_issues?: string | null
          id?: string
          industry_change?: string | null
          international_pref?: string | null
          interview_date?: string | null
          interview_type?: string | null
          leadership_also_functional?: boolean | null
          leadership_functional_size?: number | null
          leadership_scope?: string | null
          leadership_team_size?: number | null
          non_compete?: string | null
          notice_period?: string | null
          offer_requirements?: string[] | null
          other_applications?: string | null
          other_applications_notes?: string | null
          presentation_consent?: boolean | null
          presentation_consent_at?: string | null
          previous_process_issues?: string | null
          recommendation_level?: string | null
          recommendation_notes?: string | null
          recruiter_id: string
          salary_basis?: string | null
          salary_current?: string | null
          salary_desired?: string | null
          salary_minimum?: string | null
          specific_incident?: string | null
          status?: string | null
          summary_cultural_fit?: string | null
          summary_key_requirements?: string | null
          summary_motivation?: string | null
          summary_notice?: string | null
          summary_salary?: string | null
          updated_at?: string | null
          why_now?: string | null
          would_recommend?: boolean | null
          would_stay_answer?: string | null
          would_stay_if_matched?: boolean | null
        }
        Update: {
          additional_notes?: string | null
          blocked_companies?: string[]
          candidate_id?: string
          career_3_5_year_plan?: string | null
          career_actions_taken?: string | null
          career_ultimate_goal?: string | null
          career_what_didnt_work?: string | null
          career_what_worked?: string | null
          change_motivation?: string | null
          change_motivation_tags?: string[] | null
          change_readiness?: string | null
          company_size_pref?: string | null
          created_at?: string | null
          current_negative?: string | null
          current_positive?: string | null
          discussed_internally?: string | null
          earliest_start_date?: string | null
          frequency_of_issues?: string | null
          id?: string
          industry_change?: string | null
          international_pref?: string | null
          interview_date?: string | null
          interview_type?: string | null
          leadership_also_functional?: boolean | null
          leadership_functional_size?: number | null
          leadership_scope?: string | null
          leadership_team_size?: number | null
          non_compete?: string | null
          notice_period?: string | null
          offer_requirements?: string[] | null
          other_applications?: string | null
          other_applications_notes?: string | null
          presentation_consent?: boolean | null
          presentation_consent_at?: string | null
          previous_process_issues?: string | null
          recommendation_level?: string | null
          recommendation_notes?: string | null
          recruiter_id?: string
          salary_basis?: string | null
          salary_current?: string | null
          salary_desired?: string | null
          salary_minimum?: string | null
          specific_incident?: string | null
          status?: string | null
          summary_cultural_fit?: string | null
          summary_key_requirements?: string | null
          summary_motivation?: string | null
          summary_notice?: string | null
          summary_salary?: string | null
          updated_at?: string | null
          why_now?: string | null
          would_recommend?: boolean | null
          would_stay_answer?: string | null
          would_stay_if_matched?: boolean | null
        }
        Relationships: [
          {
            foreignKeyName: "candidate_interview_notes_candidate_id_fkey"
            columns: ["candidate_id"]
            isOneToOne: false
            referencedRelation: "candidate_job_overview"
            referencedColumns: ["candidate_id"]
          },
          {
            foreignKeyName: "candidate_interview_notes_candidate_id_fkey"
            columns: ["candidate_id"]
            isOneToOne: false
            referencedRelation: "candidates"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "candidate_interview_notes_candidate_id_fkey"
            columns: ["candidate_id"]
            isOneToOne: false
            referencedRelation: "client_interviews_view"
            referencedColumns: ["candidate_id"]
          },
          {
            foreignKeyName: "candidate_interview_notes_candidate_id_fkey"
            columns: ["candidate_id"]
            isOneToOne: false
            referencedRelation: "client_offers_view"
            referencedColumns: ["candidate_id"]
          },
        ]
      }
      candidate_invites: {
        Row: {
          arten: string[]
          booked_at: string | null
          booking_id: string | null
          candidate_id: string
          created_at: string
          expires_at: string
          id: string
          last_opened_at: string | null
          opened_at: string | null
          recruiter_id: string
          revoked_at: string | null
          sent_at: string | null
          token_hash: string
          weg: string
        }
        ComputedFields: never
        Insert: {
          arten: string[]
          booked_at?: string | null
          booking_id?: string | null
          candidate_id: string
          created_at?: string
          expires_at: string
          id?: string
          last_opened_at?: string | null
          opened_at?: string | null
          recruiter_id: string
          revoked_at?: string | null
          sent_at?: string | null
          token_hash: string
          weg: string
        }
        Update: {
          arten?: string[]
          booked_at?: string | null
          booking_id?: string | null
          candidate_id?: string
          created_at?: string
          expires_at?: string
          id?: string
          last_opened_at?: string | null
          opened_at?: string | null
          recruiter_id?: string
          revoked_at?: string | null
          sent_at?: string | null
          token_hash?: string
          weg?: string
        }
        Relationships: [
          {
            foreignKeyName: "candidate_invites_booking_id_fkey"
            columns: ["booking_id"]
            isOneToOne: false
            referencedRelation: "recruiter_bookings"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "candidate_invites_candidate_id_fkey"
            columns: ["candidate_id"]
            isOneToOne: false
            referencedRelation: "candidate_job_overview"
            referencedColumns: ["candidate_id"]
          },
          {
            foreignKeyName: "candidate_invites_candidate_id_fkey"
            columns: ["candidate_id"]
            isOneToOne: false
            referencedRelation: "candidates"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "candidate_invites_candidate_id_fkey"
            columns: ["candidate_id"]
            isOneToOne: false
            referencedRelation: "client_interviews_view"
            referencedColumns: ["candidate_id"]
          },
          {
            foreignKeyName: "candidate_invites_candidate_id_fkey"
            columns: ["candidate_id"]
            isOneToOne: false
            referencedRelation: "client_offers_view"
            referencedColumns: ["candidate_id"]
          },
        ]
      }
      candidate_languages: {
        Row: {
          candidate_id: string
          created_at: string | null
          id: string
          language: string
          proficiency: string | null
        }
        ComputedFields: never
        Insert: {
          candidate_id: string
          created_at?: string | null
          id?: string
          language: string
          proficiency?: string | null
        }
        Update: {
          candidate_id?: string
          created_at?: string | null
          id?: string
          language?: string
          proficiency?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "candidate_languages_candidate_id_fkey"
            columns: ["candidate_id"]
            isOneToOne: false
            referencedRelation: "candidate_job_overview"
            referencedColumns: ["candidate_id"]
          },
          {
            foreignKeyName: "candidate_languages_candidate_id_fkey"
            columns: ["candidate_id"]
            isOneToOne: false
            referencedRelation: "candidates"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "candidate_languages_candidate_id_fkey"
            columns: ["candidate_id"]
            isOneToOne: false
            referencedRelation: "client_interviews_view"
            referencedColumns: ["candidate_id"]
          },
          {
            foreignKeyName: "candidate_languages_candidate_id_fkey"
            columns: ["candidate_id"]
            isOneToOne: false
            referencedRelation: "client_offers_view"
            referencedColumns: ["candidate_id"]
          },
        ]
      }
      candidate_notes: {
        Row: {
          candidate_id: string
          category: string | null
          content: string
          created_at: string | null
          id: string
          is_pinned: boolean | null
          is_private: boolean | null
          recruiter_id: string
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          candidate_id: string
          category?: string | null
          content: string
          created_at?: string | null
          id?: string
          is_pinned?: boolean | null
          is_private?: boolean | null
          recruiter_id: string
          updated_at?: string | null
        }
        Update: {
          candidate_id?: string
          category?: string | null
          content?: string
          created_at?: string | null
          id?: string
          is_pinned?: boolean | null
          is_private?: boolean | null
          recruiter_id?: string
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "candidate_notes_candidate_id_fkey"
            columns: ["candidate_id"]
            isOneToOne: false
            referencedRelation: "candidate_job_overview"
            referencedColumns: ["candidate_id"]
          },
          {
            foreignKeyName: "candidate_notes_candidate_id_fkey"
            columns: ["candidate_id"]
            isOneToOne: false
            referencedRelation: "candidates"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "candidate_notes_candidate_id_fkey"
            columns: ["candidate_id"]
            isOneToOne: false
            referencedRelation: "client_interviews_view"
            referencedColumns: ["candidate_id"]
          },
          {
            foreignKeyName: "candidate_notes_candidate_id_fkey"
            columns: ["candidate_id"]
            isOneToOne: false
            referencedRelation: "client_offers_view"
            referencedColumns: ["candidate_id"]
          },
        ]
      }
      candidate_projects: {
        Row: {
          achievements: Json | null
          budget_range: string | null
          candidate_id: string
          client_industry: string | null
          client_name: string | null
          created_at: string | null
          devices_count: number | null
          duration_months: number | null
          end_date: string | null
          id: string
          is_current: boolean | null
          is_highlight: boolean | null
          locations_count: number | null
          project_name: string
          project_type: string | null
          responsibilities: Json | null
          sort_order: number | null
          start_date: string | null
          team_size: number | null
          technologies: Json | null
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          achievements?: Json | null
          budget_range?: string | null
          candidate_id: string
          client_industry?: string | null
          client_name?: string | null
          created_at?: string | null
          devices_count?: number | null
          duration_months?: number | null
          end_date?: string | null
          id?: string
          is_current?: boolean | null
          is_highlight?: boolean | null
          locations_count?: number | null
          project_name: string
          project_type?: string | null
          responsibilities?: Json | null
          sort_order?: number | null
          start_date?: string | null
          team_size?: number | null
          technologies?: Json | null
          updated_at?: string | null
        }
        Update: {
          achievements?: Json | null
          budget_range?: string | null
          candidate_id?: string
          client_industry?: string | null
          client_name?: string | null
          created_at?: string | null
          devices_count?: number | null
          duration_months?: number | null
          end_date?: string | null
          id?: string
          is_current?: boolean | null
          is_highlight?: boolean | null
          locations_count?: number | null
          project_name?: string
          project_type?: string | null
          responsibilities?: Json | null
          sort_order?: number | null
          start_date?: string | null
          team_size?: number | null
          technologies?: Json | null
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "candidate_projects_candidate_id_fkey"
            columns: ["candidate_id"]
            isOneToOne: false
            referencedRelation: "candidate_job_overview"
            referencedColumns: ["candidate_id"]
          },
          {
            foreignKeyName: "candidate_projects_candidate_id_fkey"
            columns: ["candidate_id"]
            isOneToOne: false
            referencedRelation: "candidates"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "candidate_projects_candidate_id_fkey"
            columns: ["candidate_id"]
            isOneToOne: false
            referencedRelation: "client_interviews_view"
            referencedColumns: ["candidate_id"]
          },
          {
            foreignKeyName: "candidate_projects_candidate_id_fkey"
            columns: ["candidate_id"]
            isOneToOne: false
            referencedRelation: "client_offers_view"
            referencedColumns: ["candidate_id"]
          },
        ]
      }
      candidate_risk_reports: {
        Row: {
          candidate_id: string
          created_at: string
          description: string | null
          id: string
          recruiter_id: string
          resolved: boolean | null
          resolved_at: string | null
          risk_type: string
          severity: string
          submission_id: string | null
        }
        ComputedFields: never
        Insert: {
          candidate_id: string
          created_at?: string
          description?: string | null
          id?: string
          recruiter_id: string
          resolved?: boolean | null
          resolved_at?: string | null
          risk_type: string
          severity: string
          submission_id?: string | null
        }
        Update: {
          candidate_id?: string
          created_at?: string
          description?: string | null
          id?: string
          recruiter_id?: string
          resolved?: boolean | null
          resolved_at?: string | null
          risk_type?: string
          severity?: string
          submission_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "candidate_risk_reports_candidate_id_fkey"
            columns: ["candidate_id"]
            isOneToOne: false
            referencedRelation: "candidate_job_overview"
            referencedColumns: ["candidate_id"]
          },
          {
            foreignKeyName: "candidate_risk_reports_candidate_id_fkey"
            columns: ["candidate_id"]
            isOneToOne: false
            referencedRelation: "candidates"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "candidate_risk_reports_candidate_id_fkey"
            columns: ["candidate_id"]
            isOneToOne: false
            referencedRelation: "client_interviews_view"
            referencedColumns: ["candidate_id"]
          },
          {
            foreignKeyName: "candidate_risk_reports_candidate_id_fkey"
            columns: ["candidate_id"]
            isOneToOne: false
            referencedRelation: "client_offers_view"
            referencedColumns: ["candidate_id"]
          },
          {
            foreignKeyName: "candidate_risk_reports_submission_id_fkey"
            columns: ["submission_id"]
            isOneToOne: false
            referencedRelation: "candidate_rankings"
            referencedColumns: ["submission_id"]
          },
          {
            foreignKeyName: "candidate_risk_reports_submission_id_fkey"
            columns: ["submission_id"]
            isOneToOne: false
            referencedRelation: "client_candidate_education_view"
            referencedColumns: ["submission_id"]
          },
          {
            foreignKeyName: "candidate_risk_reports_submission_id_fkey"
            columns: ["submission_id"]
            isOneToOne: false
            referencedRelation: "client_candidate_experiences_view"
            referencedColumns: ["submission_id"]
          },
          {
            foreignKeyName: "candidate_risk_reports_submission_id_fkey"
            columns: ["submission_id"]
            isOneToOne: false
            referencedRelation: "client_candidate_interview_view"
            referencedColumns: ["submission_id"]
          },
          {
            foreignKeyName: "candidate_risk_reports_submission_id_fkey"
            columns: ["submission_id"]
            isOneToOne: false
            referencedRelation: "client_candidate_view"
            referencedColumns: ["submission_id"]
          },
          {
            foreignKeyName: "candidate_risk_reports_submission_id_fkey"
            columns: ["submission_id"]
            isOneToOne: false
            referencedRelation: "client_submissions_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "candidate_risk_reports_submission_id_fkey"
            columns: ["submission_id"]
            isOneToOne: false
            referencedRelation: "submissions"
            referencedColumns: ["id"]
          },
        ]
      }
      candidate_skills: {
        Row: {
          candidate_id: string
          category: string | null
          created_at: string | null
          from_cv: boolean | null
          id: string
          is_primary: boolean | null
          last_used: string | null
          level: string | null
          skill_name: string
          updated_at: string | null
          verified: boolean | null
          years_experience: number | null
        }
        ComputedFields: never
        Insert: {
          candidate_id: string
          category?: string | null
          created_at?: string | null
          from_cv?: boolean | null
          id?: string
          is_primary?: boolean | null
          last_used?: string | null
          level?: string | null
          skill_name: string
          updated_at?: string | null
          verified?: boolean | null
          years_experience?: number | null
        }
        Update: {
          candidate_id?: string
          category?: string | null
          created_at?: string | null
          from_cv?: boolean | null
          id?: string
          is_primary?: boolean | null
          last_used?: string | null
          level?: string | null
          skill_name?: string
          updated_at?: string | null
          verified?: boolean | null
          years_experience?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "candidate_skills_candidate_id_fkey"
            columns: ["candidate_id"]
            isOneToOne: false
            referencedRelation: "candidate_job_overview"
            referencedColumns: ["candidate_id"]
          },
          {
            foreignKeyName: "candidate_skills_candidate_id_fkey"
            columns: ["candidate_id"]
            isOneToOne: false
            referencedRelation: "candidates"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "candidate_skills_candidate_id_fkey"
            columns: ["candidate_id"]
            isOneToOne: false
            referencedRelation: "client_interviews_view"
            referencedColumns: ["candidate_id"]
          },
          {
            foreignKeyName: "candidate_skills_candidate_id_fkey"
            columns: ["candidate_id"]
            isOneToOne: false
            referencedRelation: "client_offers_view"
            referencedColumns: ["candidate_id"]
          },
        ]
      }
      candidate_support_content: {
        Row: {
          content: string
          content_type: string
          created_at: string | null
          id: string
          industry: string | null
          is_active: boolean | null
          job_id: string | null
          media_url: string | null
          title: string
          updated_at: string | null
          view_count: number | null
        }
        ComputedFields: never
        Insert: {
          content: string
          content_type: string
          created_at?: string | null
          id?: string
          industry?: string | null
          is_active?: boolean | null
          job_id?: string | null
          media_url?: string | null
          title: string
          updated_at?: string | null
          view_count?: number | null
        }
        Update: {
          content?: string
          content_type?: string
          created_at?: string | null
          id?: string
          industry?: string | null
          is_active?: boolean | null
          job_id?: string | null
          media_url?: string | null
          title?: string
          updated_at?: string | null
          view_count?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "candidate_support_content_job_id_fkey"
            columns: ["job_id"]
            isOneToOne: false
            referencedRelation: "jobs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "candidate_support_content_job_id_fkey"
            columns: ["job_id"]
            isOneToOne: false
            referencedRelation: "recruiter_jobs_view"
            referencedColumns: ["id"]
          },
        ]
      }
      candidate_tag_assignments: {
        Row: {
          assigned_at: string | null
          candidate_id: string
          tag_id: string
        }
        ComputedFields: never
        Insert: {
          assigned_at?: string | null
          candidate_id: string
          tag_id: string
        }
        Update: {
          assigned_at?: string | null
          candidate_id?: string
          tag_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "candidate_tag_assignments_candidate_id_fkey"
            columns: ["candidate_id"]
            isOneToOne: false
            referencedRelation: "candidate_job_overview"
            referencedColumns: ["candidate_id"]
          },
          {
            foreignKeyName: "candidate_tag_assignments_candidate_id_fkey"
            columns: ["candidate_id"]
            isOneToOne: false
            referencedRelation: "candidates"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "candidate_tag_assignments_candidate_id_fkey"
            columns: ["candidate_id"]
            isOneToOne: false
            referencedRelation: "client_interviews_view"
            referencedColumns: ["candidate_id"]
          },
          {
            foreignKeyName: "candidate_tag_assignments_candidate_id_fkey"
            columns: ["candidate_id"]
            isOneToOne: false
            referencedRelation: "client_offers_view"
            referencedColumns: ["candidate_id"]
          },
          {
            foreignKeyName: "candidate_tag_assignments_tag_id_fkey"
            columns: ["tag_id"]
            isOneToOne: false
            referencedRelation: "candidate_tags"
            referencedColumns: ["id"]
          },
        ]
      }
      candidate_tags: {
        Row: {
          color: string | null
          created_at: string | null
          id: string
          name: string
          recruiter_id: string
        }
        ComputedFields: never
        Insert: {
          color?: string | null
          created_at?: string | null
          id?: string
          name: string
          recruiter_id: string
        }
        Update: {
          color?: string | null
          created_at?: string | null
          id?: string
          name?: string
          recruiter_id?: string
        }
        Relationships: []
      }
      candidates: {
        Row: {
          address_lat: number | null
          address_lng: number | null
          address_street: string | null
          address_zip: string | null
          availability_date: string | null
          candidate_status: string | null
          certificates: Json | null
          certifications: string[] | null
          city: string | null
          commute_mode: string | null
          company: string | null
          created_at: string
          current_salary: number | null
          cv_ai_bullets: Json | null
          cv_ai_summary: string | null
          cv_field_origins: Json | null
          cv_parsed_at: string | null
          cv_parser_version: string | null
          cv_raw_text: string | null
          cv_url: string | null
          email: string
          embedding: string | null
          embedding_model: string | null
          embedding_updated_at: string | null
          expected_salary: number | null
          experience_years: number | null
          expose_certifications: Json | null
          expose_highlights: Json | null
          expose_project_highlights: Json | null
          expose_summary: string | null
          expose_title: string | null
          full_name: string
          github_url: string | null
          hubspot_contact_id: string | null
          id: string
          import_source: string | null
          industry_experience: Json | null
          job_title: string | null
          language_skills: Json | null
          linkedin_url: string | null
          max_commute_minutes: number | null
          nationality: string | null
          notice_period: string | null
          phone: string | null
          phone_verified: boolean | null
          portfolio_url: string | null
          preferred_channel: string | null
          prep_dismissed_at: string | null
          prep_dismissed_reason: string | null
          project_metrics: Json | null
          recruiter_id: string
          relocation_willing: boolean | null
          remote_days_preferred: number | null
          remote_flexibility: string | null
          remote_possible: boolean | null
          remote_preference: string | null
          residence_status: string | null
          salary_bonus: number | null
          salary_expectation_max: number | null
          salary_expectation_min: number | null
          salary_fix: number | null
          seniority: string | null
          skills: string[] | null
          sms_opt_in: boolean | null
          soft_skills: Json | null
          specializations: Json | null
          summary: string | null
          target_employment_type: string | null
          target_industries: Json | null
          target_locations: Json | null
          target_roles: Json | null
          updated_at: string
          video_url: string | null
          visa_required: boolean | null
          website_url: string | null
          whatsapp_opt_in: boolean | null
          work_model: string | null
          work_permit_notes: string | null
        }
        ComputedFields: never
        Insert: {
          address_lat?: number | null
          address_lng?: number | null
          address_street?: string | null
          address_zip?: string | null
          availability_date?: string | null
          candidate_status?: string | null
          certificates?: Json | null
          certifications?: string[] | null
          city?: string | null
          commute_mode?: string | null
          company?: string | null
          created_at?: string
          current_salary?: number | null
          cv_ai_bullets?: Json | null
          cv_ai_summary?: string | null
          cv_field_origins?: Json | null
          cv_parsed_at?: string | null
          cv_parser_version?: string | null
          cv_raw_text?: string | null
          cv_url?: string | null
          email: string
          embedding?: string | null
          embedding_model?: string | null
          embedding_updated_at?: string | null
          expected_salary?: number | null
          experience_years?: number | null
          expose_certifications?: Json | null
          expose_highlights?: Json | null
          expose_project_highlights?: Json | null
          expose_summary?: string | null
          expose_title?: string | null
          full_name: string
          github_url?: string | null
          hubspot_contact_id?: string | null
          id?: string
          import_source?: string | null
          industry_experience?: Json | null
          job_title?: string | null
          language_skills?: Json | null
          linkedin_url?: string | null
          max_commute_minutes?: number | null
          nationality?: string | null
          notice_period?: string | null
          phone?: string | null
          phone_verified?: boolean | null
          portfolio_url?: string | null
          preferred_channel?: string | null
          prep_dismissed_at?: string | null
          prep_dismissed_reason?: string | null
          project_metrics?: Json | null
          recruiter_id: string
          relocation_willing?: boolean | null
          remote_days_preferred?: number | null
          remote_flexibility?: string | null
          remote_possible?: boolean | null
          remote_preference?: string | null
          residence_status?: string | null
          salary_bonus?: number | null
          salary_expectation_max?: number | null
          salary_expectation_min?: number | null
          salary_fix?: number | null
          seniority?: string | null
          skills?: string[] | null
          sms_opt_in?: boolean | null
          soft_skills?: Json | null
          specializations?: Json | null
          summary?: string | null
          target_employment_type?: string | null
          target_industries?: Json | null
          target_locations?: Json | null
          target_roles?: Json | null
          updated_at?: string
          video_url?: string | null
          visa_required?: boolean | null
          website_url?: string | null
          whatsapp_opt_in?: boolean | null
          work_model?: string | null
          work_permit_notes?: string | null
        }
        Update: {
          address_lat?: number | null
          address_lng?: number | null
          address_street?: string | null
          address_zip?: string | null
          availability_date?: string | null
          candidate_status?: string | null
          certificates?: Json | null
          certifications?: string[] | null
          city?: string | null
          commute_mode?: string | null
          company?: string | null
          created_at?: string
          current_salary?: number | null
          cv_ai_bullets?: Json | null
          cv_ai_summary?: string | null
          cv_field_origins?: Json | null
          cv_parsed_at?: string | null
          cv_parser_version?: string | null
          cv_raw_text?: string | null
          cv_url?: string | null
          email?: string
          embedding?: string | null
          embedding_model?: string | null
          embedding_updated_at?: string | null
          expected_salary?: number | null
          experience_years?: number | null
          expose_certifications?: Json | null
          expose_highlights?: Json | null
          expose_project_highlights?: Json | null
          expose_summary?: string | null
          expose_title?: string | null
          full_name?: string
          github_url?: string | null
          hubspot_contact_id?: string | null
          id?: string
          import_source?: string | null
          industry_experience?: Json | null
          job_title?: string | null
          language_skills?: Json | null
          linkedin_url?: string | null
          max_commute_minutes?: number | null
          nationality?: string | null
          notice_period?: string | null
          phone?: string | null
          phone_verified?: boolean | null
          portfolio_url?: string | null
          preferred_channel?: string | null
          prep_dismissed_at?: string | null
          prep_dismissed_reason?: string | null
          project_metrics?: Json | null
          recruiter_id?: string
          relocation_willing?: boolean | null
          remote_days_preferred?: number | null
          remote_flexibility?: string | null
          remote_possible?: boolean | null
          remote_preference?: string | null
          residence_status?: string | null
          salary_bonus?: number | null
          salary_expectation_max?: number | null
          salary_expectation_min?: number | null
          salary_fix?: number | null
          seniority?: string | null
          skills?: string[] | null
          sms_opt_in?: boolean | null
          soft_skills?: Json | null
          specializations?: Json | null
          summary?: string | null
          target_employment_type?: string | null
          target_industries?: Json | null
          target_locations?: Json | null
          target_roles?: Json | null
          updated_at?: string
          video_url?: string | null
          visa_required?: boolean | null
          website_url?: string | null
          whatsapp_opt_in?: boolean | null
          work_model?: string | null
          work_permit_notes?: string | null
        }
        Relationships: []
      }
      client_companies: {
        Row: {
          admin_question: string | null
          check_report: Json | null
          checked_at: string | null
          city: string | null
          country: string | null
          created_at: string
          decided_at: string | null
          decided_by: string | null
          id: string
          legal_name: string | null
          logo_check: Json | null
          logo_checked_at: string | null
          logo_source: string | null
          logo_url: string | null
          name: string
          organization_id: string | null
          owner_id: string
          pending_change: Json | null
          postal_code: string | null
          proof_path: string | null
          registration_number: string | null
          reject_reason: string | null
          requested_at: string
          requested_by: string | null
          role: string
          status: string
          street: string | null
          updated_at: string
          vat_id: string | null
          website: string | null
        }
        ComputedFields: never
        Insert: {
          admin_question?: string | null
          check_report?: Json | null
          checked_at?: string | null
          city?: string | null
          country?: string | null
          created_at?: string
          decided_at?: string | null
          decided_by?: string | null
          id?: string
          legal_name?: string | null
          logo_check?: Json | null
          logo_checked_at?: string | null
          logo_source?: string | null
          logo_url?: string | null
          name: string
          organization_id?: string | null
          owner_id: string
          pending_change?: Json | null
          postal_code?: string | null
          proof_path?: string | null
          registration_number?: string | null
          reject_reason?: string | null
          requested_at?: string
          requested_by?: string | null
          role?: string
          status?: string
          street?: string | null
          updated_at?: string
          vat_id?: string | null
          website?: string | null
        }
        Update: {
          admin_question?: string | null
          check_report?: Json | null
          checked_at?: string | null
          city?: string | null
          country?: string | null
          created_at?: string
          decided_at?: string | null
          decided_by?: string | null
          id?: string
          legal_name?: string | null
          logo_check?: Json | null
          logo_checked_at?: string | null
          logo_source?: string | null
          logo_url?: string | null
          name?: string
          organization_id?: string | null
          owner_id?: string
          pending_change?: Json | null
          postal_code?: string | null
          proof_path?: string | null
          registration_number?: string | null
          reject_reason?: string | null
          requested_at?: string
          requested_by?: string | null
          role?: string
          status?: string
          street?: string | null
          updated_at?: string
          vat_id?: string | null
          website?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "client_companies_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      client_contact_reports: {
        Row: {
          admin_note: string | null
          channel: string
          created_at: string
          decided_at: string | null
          decided_by: string | null
          id: string
          job_id: string | null
          note: string | null
          recruiter_id: string
          reported_by: string
          status: string
        }
        ComputedFields: never
        Insert: {
          admin_note?: string | null
          channel: string
          created_at?: string
          decided_at?: string | null
          decided_by?: string | null
          id?: string
          job_id?: string | null
          note?: string | null
          recruiter_id: string
          reported_by: string
          status?: string
        }
        Update: {
          admin_note?: string | null
          channel?: string
          created_at?: string
          decided_at?: string | null
          decided_by?: string | null
          id?: string
          job_id?: string | null
          note?: string | null
          recruiter_id?: string
          reported_by?: string
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "client_contact_reports_job_id_fkey"
            columns: ["job_id"]
            isOneToOne: false
            referencedRelation: "jobs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "client_contact_reports_job_id_fkey"
            columns: ["job_id"]
            isOneToOne: false
            referencedRelation: "recruiter_jobs_view"
            referencedColumns: ["id"]
          },
        ]
      }
      client_cooperation_events: {
        Row: {
          created_at: string
          created_by: string | null
          deadline: string | null
          id: string
          job_id: string | null
          kind: string
          note: string | null
          owner_id: string
          stage: number | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          deadline?: string | null
          id?: string
          job_id?: string | null
          kind: string
          note?: string | null
          owner_id: string
          stage?: number | null
        }
        Update: {
          created_at?: string
          created_by?: string | null
          deadline?: string | null
          id?: string
          job_id?: string | null
          kind?: string
          note?: string | null
          owner_id?: string
          stage?: number | null
        }
        Relationships: []
      }
      client_framework_agreements: {
        Row: {
          agb_sha256: string | null
          agb_version: string
          agreement_number: string
          client_user_id: string | null
          countersigned_at: string | null
          countersigner_name: string | null
          countersigner_user_id: string | null
          created_at: string
          customer_ip_hash: string | null
          customer_signed_at: string | null
          customer_signer_email: string | null
          customer_signer_name: string | null
          customer_signer_role: string | null
          decline_reason: string | null
          declined_at: string | null
          document_path: string | null
          document_sha256: string | null
          envelope_id: string | null
          envelope_sent_at: string | null
          expires_at: string | null
          id: string
          organization_id: string | null
          origin_draft_id: string | null
          package_key: string | null
          package_selected_at: string | null
          package_version: number | null
          pricing_snapshot: Json | null
          pricing_snapshot_sha256: string | null
          released_by: string | null
          released_for_signature_at: string | null
          signature_provider: string
          signed_document_path: string | null
          signed_document_sha256: string | null
          snapshot: NonNullable<Json>
          snapshot_sha256: string
          status: string
          supersedes_id: string | null
          template_id: string
          template_version: number
          terminated_at: string | null
          termination_reason: string | null
          updated_at: string
          version: number
        }
        ComputedFields: never
        Insert: {
          agb_sha256?: string | null
          agb_version: string
          agreement_number: string
          client_user_id?: string | null
          countersigned_at?: string | null
          countersigner_name?: string | null
          countersigner_user_id?: string | null
          created_at?: string
          customer_ip_hash?: string | null
          customer_signed_at?: string | null
          customer_signer_email?: string | null
          customer_signer_name?: string | null
          customer_signer_role?: string | null
          decline_reason?: string | null
          declined_at?: string | null
          document_path?: string | null
          document_sha256?: string | null
          envelope_id?: string | null
          envelope_sent_at?: string | null
          expires_at?: string | null
          id?: string
          organization_id?: string | null
          origin_draft_id?: string | null
          package_key?: string | null
          package_selected_at?: string | null
          package_version?: number | null
          pricing_snapshot?: Json | null
          pricing_snapshot_sha256?: string | null
          released_by?: string | null
          released_for_signature_at?: string | null
          signature_provider?: string
          signed_document_path?: string | null
          signed_document_sha256?: string | null
          snapshot: NonNullable<Json>
          snapshot_sha256: string
          status?: string
          supersedes_id?: string | null
          template_id: string
          template_version: number
          terminated_at?: string | null
          termination_reason?: string | null
          updated_at?: string
          version?: number
        }
        Update: {
          agb_sha256?: string | null
          agb_version?: string
          agreement_number?: string
          client_user_id?: string | null
          countersigned_at?: string | null
          countersigner_name?: string | null
          countersigner_user_id?: string | null
          created_at?: string
          customer_ip_hash?: string | null
          customer_signed_at?: string | null
          customer_signer_email?: string | null
          customer_signer_name?: string | null
          customer_signer_role?: string | null
          decline_reason?: string | null
          declined_at?: string | null
          document_path?: string | null
          document_sha256?: string | null
          envelope_id?: string | null
          envelope_sent_at?: string | null
          expires_at?: string | null
          id?: string
          organization_id?: string | null
          origin_draft_id?: string | null
          package_key?: string | null
          package_selected_at?: string | null
          package_version?: number | null
          pricing_snapshot?: Json | null
          pricing_snapshot_sha256?: string | null
          released_by?: string | null
          released_for_signature_at?: string | null
          signature_provider?: string
          signed_document_path?: string | null
          signed_document_sha256?: string | null
          snapshot?: NonNullable<Json>
          snapshot_sha256?: string
          status?: string
          supersedes_id?: string | null
          template_id?: string
          template_version?: number
          terminated_at?: string | null
          termination_reason?: string | null
          updated_at?: string
          version?: number
        }
        Relationships: [
          {
            foreignKeyName: "client_framework_agreements_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "client_framework_agreements_origin_draft_id_fkey"
            columns: ["origin_draft_id"]
            isOneToOne: false
            referencedRelation: "intake_drafts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "client_framework_agreements_supersedes_id_fkey"
            columns: ["supersedes_id"]
            isOneToOne: false
            referencedRelation: "client_framework_agreements"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "client_framework_agreements_template_id_fkey"
            columns: ["template_id"]
            isOneToOne: false
            referencedRelation: "contract_templates"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "client_framework_package_fkey"
            columns: ["package_key", "package_version"]
            isOneToOne: false
            referencedRelation: "commercial_packages"
            referencedColumns: ["package_key", "version"]
          },
          {
            foreignKeyName: "client_framework_package_fkey"
            columns: ["package_key", "package_version"]
            isOneToOne: false
            referencedRelation: "commercial_packages_public"
            referencedColumns: ["package_key", "version"]
          },
        ]
      }
      client_interview_hours: {
        Row: {
          rules: NonNullable<Json>
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          rules?: NonNullable<Json>
          updated_at?: string
          user_id: string
        }
        Update: {
          rules?: NonNullable<Json>
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      client_notification_preferences: {
        Row: {
          decision_reminder: boolean
          interview_updates: boolean
          new_candidate: string
          searcher_started: boolean
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          decision_reminder?: boolean
          interview_updates?: boolean
          new_candidate?: string
          searcher_started?: boolean
          updated_at?: string
          user_id: string
        }
        Update: {
          decision_reminder?: boolean
          interview_updates?: boolean
          new_candidate?: string
          searcher_started?: boolean
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      client_notifications: {
        Row: {
          action_url: string | null
          client_id: string
          created_at: string
          id: string
          is_dismissed: boolean | null
          is_read: boolean | null
          message: string
          notification_type: string
          submission_id: string | null
          title: string
        }
        ComputedFields: never
        Insert: {
          action_url?: string | null
          client_id: string
          created_at?: string
          id?: string
          is_dismissed?: boolean | null
          is_read?: boolean | null
          message: string
          notification_type: string
          submission_id?: string | null
          title: string
        }
        Update: {
          action_url?: string | null
          client_id?: string
          created_at?: string
          id?: string
          is_dismissed?: boolean | null
          is_read?: boolean | null
          message?: string
          notification_type?: string
          submission_id?: string | null
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "client_notifications_submission_id_fkey"
            columns: ["submission_id"]
            isOneToOne: false
            referencedRelation: "candidate_rankings"
            referencedColumns: ["submission_id"]
          },
          {
            foreignKeyName: "client_notifications_submission_id_fkey"
            columns: ["submission_id"]
            isOneToOne: false
            referencedRelation: "client_candidate_education_view"
            referencedColumns: ["submission_id"]
          },
          {
            foreignKeyName: "client_notifications_submission_id_fkey"
            columns: ["submission_id"]
            isOneToOne: false
            referencedRelation: "client_candidate_experiences_view"
            referencedColumns: ["submission_id"]
          },
          {
            foreignKeyName: "client_notifications_submission_id_fkey"
            columns: ["submission_id"]
            isOneToOne: false
            referencedRelation: "client_candidate_interview_view"
            referencedColumns: ["submission_id"]
          },
          {
            foreignKeyName: "client_notifications_submission_id_fkey"
            columns: ["submission_id"]
            isOneToOne: false
            referencedRelation: "client_candidate_view"
            referencedColumns: ["submission_id"]
          },
          {
            foreignKeyName: "client_notifications_submission_id_fkey"
            columns: ["submission_id"]
            isOneToOne: false
            referencedRelation: "client_submissions_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "client_notifications_submission_id_fkey"
            columns: ["submission_id"]
            isOneToOne: false
            referencedRelation: "submissions"
            referencedColumns: ["id"]
          },
        ]
      }
      client_task_log: {
        Row: {
          answer: string | null
          done_at: string
          done_by: string
          id: string
          job_id: string | null
          kind: string
          label: string
          note: string | null
          submission_id: string | null
          task_key: string
        }
        ComputedFields: never
        Insert: {
          answer?: string | null
          done_at?: string
          done_by: string
          id?: string
          job_id?: string | null
          kind: string
          label: string
          note?: string | null
          submission_id?: string | null
          task_key: string
        }
        Update: {
          answer?: string | null
          done_at?: string
          done_by?: string
          id?: string
          job_id?: string | null
          kind?: string
          label?: string
          note?: string | null
          submission_id?: string | null
          task_key?: string
        }
        Relationships: [
          {
            foreignKeyName: "client_task_log_job_id_fkey"
            columns: ["job_id"]
            isOneToOne: false
            referencedRelation: "jobs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "client_task_log_job_id_fkey"
            columns: ["job_id"]
            isOneToOne: false
            referencedRelation: "recruiter_jobs_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "client_task_log_submission_id_fkey"
            columns: ["submission_id"]
            isOneToOne: false
            referencedRelation: "candidate_rankings"
            referencedColumns: ["submission_id"]
          },
          {
            foreignKeyName: "client_task_log_submission_id_fkey"
            columns: ["submission_id"]
            isOneToOne: false
            referencedRelation: "client_candidate_education_view"
            referencedColumns: ["submission_id"]
          },
          {
            foreignKeyName: "client_task_log_submission_id_fkey"
            columns: ["submission_id"]
            isOneToOne: false
            referencedRelation: "client_candidate_experiences_view"
            referencedColumns: ["submission_id"]
          },
          {
            foreignKeyName: "client_task_log_submission_id_fkey"
            columns: ["submission_id"]
            isOneToOne: false
            referencedRelation: "client_candidate_interview_view"
            referencedColumns: ["submission_id"]
          },
          {
            foreignKeyName: "client_task_log_submission_id_fkey"
            columns: ["submission_id"]
            isOneToOne: false
            referencedRelation: "client_candidate_view"
            referencedColumns: ["submission_id"]
          },
          {
            foreignKeyName: "client_task_log_submission_id_fkey"
            columns: ["submission_id"]
            isOneToOne: false
            referencedRelation: "client_submissions_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "client_task_log_submission_id_fkey"
            columns: ["submission_id"]
            isOneToOne: false
            referencedRelation: "submissions"
            referencedColumns: ["id"]
          },
        ]
      }
      client_verifications: {
        Row: {
          client_id: string
          company_registration_number: string | null
          contract_pdf_url: string | null
          contract_signed: boolean | null
          contract_signed_at: string | null
          created_at: string | null
          digital_signature: string | null
          id: string
          kyc_rejection_reason: string | null
          kyc_status: string | null
          kyc_verified_at: string | null
          kyc_verified_by: string | null
          terms_accepted: boolean | null
          terms_accepted_at: string | null
          terms_version: string | null
          updated_at: string | null
          vat_id: string | null
        }
        ComputedFields: never
        Insert: {
          client_id: string
          company_registration_number?: string | null
          contract_pdf_url?: string | null
          contract_signed?: boolean | null
          contract_signed_at?: string | null
          created_at?: string | null
          digital_signature?: string | null
          id?: string
          kyc_rejection_reason?: string | null
          kyc_status?: string | null
          kyc_verified_at?: string | null
          kyc_verified_by?: string | null
          terms_accepted?: boolean | null
          terms_accepted_at?: string | null
          terms_version?: string | null
          updated_at?: string | null
          vat_id?: string | null
        }
        Update: {
          client_id?: string
          company_registration_number?: string | null
          contract_pdf_url?: string | null
          contract_signed?: boolean | null
          contract_signed_at?: string | null
          created_at?: string | null
          digital_signature?: string | null
          id?: string
          kyc_rejection_reason?: string | null
          kyc_status?: string | null
          kyc_verified_at?: string | null
          kyc_verified_by?: string | null
          terms_accepted?: boolean | null
          terms_accepted_at?: string | null
          terms_version?: string | null
          updated_at?: string | null
          vat_id?: string | null
        }
        Relationships: []
      }
      coaching_playbooks: {
        Row: {
          created_at: string | null
          description: string | null
          email_template: string | null
          id: string
          is_active: boolean | null
          objection_handlers: Json | null
          phone_script: string | null
          quick_checklist: string[] | null
          red_flags: string[] | null
          sample_phrases: Json | null
          success_indicators: string[] | null
          talking_points: Json | null
          title: string
          trigger_type: string
          updated_at: string | null
          whatsapp_template: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          description?: string | null
          email_template?: string | null
          id?: string
          is_active?: boolean | null
          objection_handlers?: Json | null
          phone_script?: string | null
          quick_checklist?: string[] | null
          red_flags?: string[] | null
          sample_phrases?: Json | null
          success_indicators?: string[] | null
          talking_points?: Json | null
          title: string
          trigger_type: string
          updated_at?: string | null
          whatsapp_template?: string | null
        }
        Update: {
          created_at?: string | null
          description?: string | null
          email_template?: string | null
          id?: string
          is_active?: boolean | null
          objection_handlers?: Json | null
          phone_script?: string | null
          quick_checklist?: string[] | null
          red_flags?: string[] | null
          sample_phrases?: Json | null
          success_indicators?: string[] | null
          talking_points?: Json | null
          title?: string
          trigger_type?: string
          updated_at?: string | null
          whatsapp_template?: string | null
        }
        Relationships: []
      }
      commercial_mandates: {
        Row: {
          accepted_at: string | null
          accepted_by: string | null
          agb_accepted_at: string | null
          agb_sha256: string | null
          agb_version: string
          client_confirmed_at: string | null
          client_confirmed_email: string | null
          client_confirmed_ip_hash: string | null
          client_confirmed_name: string | null
          client_confirmed_user_agent: string | null
          client_fee_cents: number | null
          client_user_id: string | null
          compensation_basis: string | null
          contract_template_id: string | null
          contracting_margin_percentage: number | null
          countersigned_at: string | null
          countersigner_name: string | null
          countersigner_user_id: string | null
          created_at: string
          customer_signed_at: string | null
          customer_signer_email: string | null
          customer_signer_name: string | null
          decline_reason: string | null
          declined_at: string | null
          declined_by: string | null
          document_path: string | null
          document_sha256: string | null
          draft_id: string | null
          envelope_id: string | null
          envelope_last_synced_at: string | null
          fee_basis: string
          fee_percentage: number
          framework_agreement_id: string | null
          gross_annual_target_compensation_cents: number | null
          guarantee_days: number | null
          id: string
          job_id: string | null
          mandate_number: string
          matchunt_cents: number | null
          order_terms_version: number | null
          ordered_at: string | null
          ordered_by_email: string | null
          ordered_by_name: string | null
          ordered_ip_hash: string | null
          ordered_user_agent: string | null
          organization_id: string | null
          package_key: string | null
          package_selected_at: string | null
          package_version: number | null
          payment_terms_days: number
          pricing_snapshot: Json | null
          pricing_snapshot_sha256: string | null
          recruiter_fee_percentage: number
          recruiter_initial_cents: number | null
          recruiter_retention_cents: number | null
          refund_rule: string | null
          released_by: string | null
          released_for_signature_at: string | null
          signature_envelope_id: string | null
          signature_note: string | null
          signature_provider: string
          signature_recorded_by: string | null
          signature_sent_at: string | null
          signature_sent_by: string | null
          signature_signed_at: string | null
          signature_signer_name: string | null
          signature_status: string
          signed_document_path: string | null
          snapshot: NonNullable<Json>
          snapshot_sha256: string
          status: string
          supersedes_id: string | null
          template_id: string | null
          template_version: number | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          accepted_at?: string | null
          accepted_by?: string | null
          agb_accepted_at?: string | null
          agb_sha256?: string | null
          agb_version: string
          client_confirmed_at?: string | null
          client_confirmed_email?: string | null
          client_confirmed_ip_hash?: string | null
          client_confirmed_name?: string | null
          client_confirmed_user_agent?: string | null
          client_fee_cents?: number | null
          client_user_id?: string | null
          compensation_basis?: string | null
          contract_template_id?: string | null
          contracting_margin_percentage?: number | null
          countersigned_at?: string | null
          countersigner_name?: string | null
          countersigner_user_id?: string | null
          created_at?: string
          customer_signed_at?: string | null
          customer_signer_email?: string | null
          customer_signer_name?: string | null
          decline_reason?: string | null
          declined_at?: string | null
          declined_by?: string | null
          document_path?: string | null
          document_sha256?: string | null
          draft_id?: string | null
          envelope_id?: string | null
          envelope_last_synced_at?: string | null
          fee_basis: string
          fee_percentage: number
          framework_agreement_id?: string | null
          gross_annual_target_compensation_cents?: number | null
          guarantee_days?: number | null
          id?: string
          job_id?: string | null
          mandate_number: string
          matchunt_cents?: number | null
          order_terms_version?: number | null
          ordered_at?: string | null
          ordered_by_email?: string | null
          ordered_by_name?: string | null
          ordered_ip_hash?: string | null
          ordered_user_agent?: string | null
          organization_id?: string | null
          package_key?: string | null
          package_selected_at?: string | null
          package_version?: number | null
          payment_terms_days: number
          pricing_snapshot?: Json | null
          pricing_snapshot_sha256?: string | null
          recruiter_fee_percentage: number
          recruiter_initial_cents?: number | null
          recruiter_retention_cents?: number | null
          refund_rule?: string | null
          released_by?: string | null
          released_for_signature_at?: string | null
          signature_envelope_id?: string | null
          signature_note?: string | null
          signature_provider?: string
          signature_recorded_by?: string | null
          signature_sent_at?: string | null
          signature_sent_by?: string | null
          signature_signed_at?: string | null
          signature_signer_name?: string | null
          signature_status?: string
          signed_document_path?: string | null
          snapshot: NonNullable<Json>
          snapshot_sha256: string
          status?: string
          supersedes_id?: string | null
          template_id?: string | null
          template_version?: number | null
          updated_at?: string
        }
        Update: {
          accepted_at?: string | null
          accepted_by?: string | null
          agb_accepted_at?: string | null
          agb_sha256?: string | null
          agb_version?: string
          client_confirmed_at?: string | null
          client_confirmed_email?: string | null
          client_confirmed_ip_hash?: string | null
          client_confirmed_name?: string | null
          client_confirmed_user_agent?: string | null
          client_fee_cents?: number | null
          client_user_id?: string | null
          compensation_basis?: string | null
          contract_template_id?: string | null
          contracting_margin_percentage?: number | null
          countersigned_at?: string | null
          countersigner_name?: string | null
          countersigner_user_id?: string | null
          created_at?: string
          customer_signed_at?: string | null
          customer_signer_email?: string | null
          customer_signer_name?: string | null
          decline_reason?: string | null
          declined_at?: string | null
          declined_by?: string | null
          document_path?: string | null
          document_sha256?: string | null
          draft_id?: string | null
          envelope_id?: string | null
          envelope_last_synced_at?: string | null
          fee_basis?: string
          fee_percentage?: number
          framework_agreement_id?: string | null
          gross_annual_target_compensation_cents?: number | null
          guarantee_days?: number | null
          id?: string
          job_id?: string | null
          mandate_number?: string
          matchunt_cents?: number | null
          order_terms_version?: number | null
          ordered_at?: string | null
          ordered_by_email?: string | null
          ordered_by_name?: string | null
          ordered_ip_hash?: string | null
          ordered_user_agent?: string | null
          organization_id?: string | null
          package_key?: string | null
          package_selected_at?: string | null
          package_version?: number | null
          payment_terms_days?: number
          pricing_snapshot?: Json | null
          pricing_snapshot_sha256?: string | null
          recruiter_fee_percentage?: number
          recruiter_initial_cents?: number | null
          recruiter_retention_cents?: number | null
          refund_rule?: string | null
          released_by?: string | null
          released_for_signature_at?: string | null
          signature_envelope_id?: string | null
          signature_note?: string | null
          signature_provider?: string
          signature_recorded_by?: string | null
          signature_sent_at?: string | null
          signature_sent_by?: string | null
          signature_signed_at?: string | null
          signature_signer_name?: string | null
          signature_status?: string
          signed_document_path?: string | null
          snapshot?: NonNullable<Json>
          snapshot_sha256?: string
          status?: string
          supersedes_id?: string | null
          template_id?: string | null
          template_version?: number | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "commercial_mandates_contract_template_id_fkey"
            columns: ["contract_template_id"]
            isOneToOne: false
            referencedRelation: "contract_templates"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "commercial_mandates_draft_id_fkey"
            columns: ["draft_id"]
            isOneToOne: false
            referencedRelation: "intake_drafts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "commercial_mandates_framework_agreement_id_fkey"
            columns: ["framework_agreement_id"]
            isOneToOne: false
            referencedRelation: "client_framework_agreements"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "commercial_mandates_job_id_fkey"
            columns: ["job_id"]
            isOneToOne: false
            referencedRelation: "jobs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "commercial_mandates_job_id_fkey"
            columns: ["job_id"]
            isOneToOne: false
            referencedRelation: "recruiter_jobs_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "commercial_mandates_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "commercial_mandates_package_fkey"
            columns: ["package_key", "package_version"]
            isOneToOne: false
            referencedRelation: "commercial_packages"
            referencedColumns: ["package_key", "version"]
          },
          {
            foreignKeyName: "commercial_mandates_package_fkey"
            columns: ["package_key", "package_version"]
            isOneToOne: false
            referencedRelation: "commercial_packages_public"
            referencedColumns: ["package_key", "version"]
          },
          {
            foreignKeyName: "commercial_mandates_supersedes_id_fkey"
            columns: ["supersedes_id"]
            isOneToOne: false
            referencedRelation: "commercial_mandates"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "commercial_mandates_template_id_fkey"
            columns: ["template_id"]
            isOneToOne: false
            referencedRelation: "commercial_terms_templates"
            referencedColumns: ["id"]
          },
        ]
      }
      commercial_packages: {
        Row: {
          bullets: NonNullable<Json>
          claim_notice_days: number
          client_fee_pct: number
          continuity_days: number | null
          created_at: string
          eligible_claim_categories: NonNullable<Json>
          excluded_claim_categories: NonNullable<Json>
          fee_basis: string
          id: string
          is_active: boolean
          matchunt_on_claim_pct: number
          matchunt_pct: number
          package_key: string
          payment_terms_days: number
          public_name: string
          recruiter_initial_pct: number
          recruiter_retention_pct: number
          research_bounty_pct: number
          research_max_active_days: number | null
          sort_order: number
          summary: string
          updated_at: string
          version: number
        }
        ComputedFields: never
        Insert: {
          bullets?: NonNullable<Json>
          claim_notice_days?: number
          client_fee_pct: number
          continuity_days?: number | null
          created_at?: string
          eligible_claim_categories?: NonNullable<Json>
          excluded_claim_categories?: NonNullable<Json>
          fee_basis?: string
          id?: string
          is_active?: boolean
          matchunt_on_claim_pct: number
          matchunt_pct: number
          package_key: string
          payment_terms_days?: number
          public_name: string
          recruiter_initial_pct: number
          recruiter_retention_pct: number
          research_bounty_pct: number
          research_max_active_days?: number | null
          sort_order: number
          summary: string
          updated_at?: string
          version?: number
        }
        Update: {
          bullets?: NonNullable<Json>
          claim_notice_days?: number
          client_fee_pct?: number
          continuity_days?: number | null
          created_at?: string
          eligible_claim_categories?: NonNullable<Json>
          excluded_claim_categories?: NonNullable<Json>
          fee_basis?: string
          id?: string
          is_active?: boolean
          matchunt_on_claim_pct?: number
          matchunt_pct?: number
          package_key?: string
          payment_terms_days?: number
          public_name?: string
          recruiter_initial_pct?: number
          recruiter_retention_pct?: number
          research_bounty_pct?: number
          research_max_active_days?: number | null
          sort_order?: number
          summary?: string
          updated_at?: string
          version?: number
        }
        Relationships: []
      }
      commercial_terms_templates: {
        Row: {
          agb_sha256: string | null
          agb_version: string
          body_md: string
          body_sha256: string
          contracting_margin_percentage: number | null
          contracting_recruiter_share_percentage: number | null
          created_at: string
          created_by: string
          fee_basis: string
          fee_percentage: number
          guarantee_days: number | null
          id: string
          is_active: boolean
          key: string
          label: string
          max_fee_percentage: number | null
          max_recruiter_fee_percentage: number | null
          min_fee_percentage: number | null
          min_recruiter_fee_percentage: number | null
          payment_terms_days: number
          published_at: string | null
          recruiter_fee_percentage: number
          refund_rule: string | null
          requires_kyb: boolean
          requires_signature: boolean
          updated_at: string
          vat_note: string
          version: number
        }
        ComputedFields: never
        Insert: {
          agb_sha256?: string | null
          agb_version: string
          body_md: string
          body_sha256: string
          contracting_margin_percentage?: number | null
          contracting_recruiter_share_percentage?: number | null
          created_at?: string
          created_by: string
          fee_basis?: string
          fee_percentage: number
          guarantee_days?: number | null
          id?: string
          is_active?: boolean
          key?: string
          label: string
          max_fee_percentage?: number | null
          max_recruiter_fee_percentage?: number | null
          min_fee_percentage?: number | null
          min_recruiter_fee_percentage?: number | null
          payment_terms_days?: number
          published_at?: string | null
          recruiter_fee_percentage: number
          refund_rule?: string | null
          requires_kyb?: boolean
          requires_signature?: boolean
          updated_at?: string
          vat_note?: string
          version: number
        }
        Update: {
          agb_sha256?: string | null
          agb_version?: string
          body_md?: string
          body_sha256?: string
          contracting_margin_percentage?: number | null
          contracting_recruiter_share_percentage?: number | null
          created_at?: string
          created_by?: string
          fee_basis?: string
          fee_percentage?: number
          guarantee_days?: number | null
          id?: string
          is_active?: boolean
          key?: string
          label?: string
          max_fee_percentage?: number | null
          max_recruiter_fee_percentage?: number | null
          min_fee_percentage?: number | null
          min_recruiter_fee_percentage?: number | null
          payment_terms_days?: number
          published_at?: string | null
          recruiter_fee_percentage?: number
          refund_rule?: string | null
          requires_kyb?: boolean
          requires_signature?: boolean
          updated_at?: string
          vat_note?: string
          version?: number
        }
        Relationships: []
      }
      communication_log: {
        Row: {
          body: string
          candidate_id: string | null
          channel: string
          created_at: string | null
          delivered_at: string | null
          error_message: string | null
          external_id: string | null
          failed_at: string | null
          id: string
          links_clicked: Json | null
          message_type: string
          read_at: string | null
          sent_at: string | null
          status: string | null
          subject: string | null
          submission_id: string | null
          template_id: string | null
        }
        ComputedFields: never
        Insert: {
          body: string
          candidate_id?: string | null
          channel: string
          created_at?: string | null
          delivered_at?: string | null
          error_message?: string | null
          external_id?: string | null
          failed_at?: string | null
          id?: string
          links_clicked?: Json | null
          message_type: string
          read_at?: string | null
          sent_at?: string | null
          status?: string | null
          subject?: string | null
          submission_id?: string | null
          template_id?: string | null
        }
        Update: {
          body?: string
          candidate_id?: string | null
          channel?: string
          created_at?: string | null
          delivered_at?: string | null
          error_message?: string | null
          external_id?: string | null
          failed_at?: string | null
          id?: string
          links_clicked?: Json | null
          message_type?: string
          read_at?: string | null
          sent_at?: string | null
          status?: string | null
          subject?: string | null
          submission_id?: string | null
          template_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "communication_log_candidate_id_fkey"
            columns: ["candidate_id"]
            isOneToOne: false
            referencedRelation: "candidate_job_overview"
            referencedColumns: ["candidate_id"]
          },
          {
            foreignKeyName: "communication_log_candidate_id_fkey"
            columns: ["candidate_id"]
            isOneToOne: false
            referencedRelation: "candidates"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "communication_log_candidate_id_fkey"
            columns: ["candidate_id"]
            isOneToOne: false
            referencedRelation: "client_interviews_view"
            referencedColumns: ["candidate_id"]
          },
          {
            foreignKeyName: "communication_log_candidate_id_fkey"
            columns: ["candidate_id"]
            isOneToOne: false
            referencedRelation: "client_offers_view"
            referencedColumns: ["candidate_id"]
          },
          {
            foreignKeyName: "communication_log_submission_id_fkey"
            columns: ["submission_id"]
            isOneToOne: false
            referencedRelation: "candidate_rankings"
            referencedColumns: ["submission_id"]
          },
          {
            foreignKeyName: "communication_log_submission_id_fkey"
            columns: ["submission_id"]
            isOneToOne: false
            referencedRelation: "client_candidate_education_view"
            referencedColumns: ["submission_id"]
          },
          {
            foreignKeyName: "communication_log_submission_id_fkey"
            columns: ["submission_id"]
            isOneToOne: false
            referencedRelation: "client_candidate_experiences_view"
            referencedColumns: ["submission_id"]
          },
          {
            foreignKeyName: "communication_log_submission_id_fkey"
            columns: ["submission_id"]
            isOneToOne: false
            referencedRelation: "client_candidate_interview_view"
            referencedColumns: ["submission_id"]
          },
          {
            foreignKeyName: "communication_log_submission_id_fkey"
            columns: ["submission_id"]
            isOneToOne: false
            referencedRelation: "client_candidate_view"
            referencedColumns: ["submission_id"]
          },
          {
            foreignKeyName: "communication_log_submission_id_fkey"
            columns: ["submission_id"]
            isOneToOne: false
            referencedRelation: "client_submissions_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "communication_log_submission_id_fkey"
            columns: ["submission_id"]
            isOneToOne: false
            referencedRelation: "submissions"
            referencedColumns: ["id"]
          },
        ]
      }
      commute_overrides: {
        Row: {
          accepted_commute_minutes: number | null
          asked_at: string | null
          candidate_id: string
          created_at: string | null
          id: string
          job_id: string
          responded_at: string | null
          response: string | null
          response_notes: string | null
        }
        ComputedFields: never
        Insert: {
          accepted_commute_minutes?: number | null
          asked_at?: string | null
          candidate_id: string
          created_at?: string | null
          id?: string
          job_id: string
          responded_at?: string | null
          response?: string | null
          response_notes?: string | null
        }
        Update: {
          accepted_commute_minutes?: number | null
          asked_at?: string | null
          candidate_id?: string
          created_at?: string | null
          id?: string
          job_id?: string
          responded_at?: string | null
          response?: string | null
          response_notes?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "commute_overrides_candidate_id_fkey"
            columns: ["candidate_id"]
            isOneToOne: false
            referencedRelation: "candidate_job_overview"
            referencedColumns: ["candidate_id"]
          },
          {
            foreignKeyName: "commute_overrides_candidate_id_fkey"
            columns: ["candidate_id"]
            isOneToOne: false
            referencedRelation: "candidates"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "commute_overrides_candidate_id_fkey"
            columns: ["candidate_id"]
            isOneToOne: false
            referencedRelation: "client_interviews_view"
            referencedColumns: ["candidate_id"]
          },
          {
            foreignKeyName: "commute_overrides_candidate_id_fkey"
            columns: ["candidate_id"]
            isOneToOne: false
            referencedRelation: "client_offers_view"
            referencedColumns: ["candidate_id"]
          },
          {
            foreignKeyName: "commute_overrides_job_id_fkey"
            columns: ["job_id"]
            isOneToOne: false
            referencedRelation: "jobs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "commute_overrides_job_id_fkey"
            columns: ["job_id"]
            isOneToOne: false
            referencedRelation: "recruiter_jobs_view"
            referencedColumns: ["id"]
          },
        ]
      }
      company_intelligence: {
        Row: {
          captured_at: string | null
          company_id: string
          created_at: string | null
          data: Json | null
          data_type: string
          description: string | null
          id: string
          importance: string | null
          source: string | null
          title: string
          valid_until: string | null
        }
        ComputedFields: never
        Insert: {
          captured_at?: string | null
          company_id: string
          created_at?: string | null
          data?: Json | null
          data_type: string
          description?: string | null
          id?: string
          importance?: string | null
          source?: string | null
          title: string
          valid_until?: string | null
        }
        Update: {
          captured_at?: string | null
          company_id?: string
          created_at?: string | null
          data?: Json | null
          data_type?: string
          description?: string | null
          id?: string
          importance?: string | null
          source?: string | null
          title?: string
          valid_until?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "company_intelligence_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "outreach_companies"
            referencedColumns: ["id"]
          },
        ]
      }
      company_profiles: {
        Row: {
          address: string | null
          annual_revenue: string | null
          benefits: Json | null
          billing_cc_emails: string[]
          billing_country: string | null
          billing_email: string | null
          brand_color_primary: string | null
          brand_color_secondary: string | null
          city: string | null
          company_awards: string[] | null
          company_name: string
          created_at: string
          culture_values: Json | null
          default_cost_center: string | null
          description: string | null
          employer_selling_points: Json | null
          excluded_companies: string[] | null
          founded_year: number | null
          headcount: number | null
          id: string
          industry: string | null
          intake_source: Json | null
          last_enriched_at: string | null
          legal_name: string | null
          logo_url: string | null
          office_locations: Json | null
          opt_in_message: string | null
          perks: Json | null
          postal_code: string | null
          purchase_order_required: boolean
          registration_number: string | null
          remote_policy: string | null
          show_benefits_in_opt_in: boolean | null
          show_culture_in_opt_in: boolean | null
          show_team_size_in_opt_in: boolean | null
          street: string | null
          tagline: string | null
          target_companies: string[] | null
          tax_id: string | null
          team_size_range: string | null
          unique_selling_point: string | null
          updated_at: string
          user_id: string
          website: string | null
          work_style: string | null
        }
        ComputedFields: never
        Insert: {
          address?: string | null
          annual_revenue?: string | null
          benefits?: Json | null
          billing_cc_emails?: string[]
          billing_country?: string | null
          billing_email?: string | null
          brand_color_primary?: string | null
          brand_color_secondary?: string | null
          city?: string | null
          company_awards?: string[] | null
          company_name: string
          created_at?: string
          culture_values?: Json | null
          default_cost_center?: string | null
          description?: string | null
          employer_selling_points?: Json | null
          excluded_companies?: string[] | null
          founded_year?: number | null
          headcount?: number | null
          id?: string
          industry?: string | null
          intake_source?: Json | null
          last_enriched_at?: string | null
          legal_name?: string | null
          logo_url?: string | null
          office_locations?: Json | null
          opt_in_message?: string | null
          perks?: Json | null
          postal_code?: string | null
          purchase_order_required?: boolean
          registration_number?: string | null
          remote_policy?: string | null
          show_benefits_in_opt_in?: boolean | null
          show_culture_in_opt_in?: boolean | null
          show_team_size_in_opt_in?: boolean | null
          street?: string | null
          tagline?: string | null
          target_companies?: string[] | null
          tax_id?: string | null
          team_size_range?: string | null
          unique_selling_point?: string | null
          updated_at?: string
          user_id: string
          website?: string | null
          work_style?: string | null
        }
        Update: {
          address?: string | null
          annual_revenue?: string | null
          benefits?: Json | null
          billing_cc_emails?: string[]
          billing_country?: string | null
          billing_email?: string | null
          brand_color_primary?: string | null
          brand_color_secondary?: string | null
          city?: string | null
          company_awards?: string[] | null
          company_name?: string
          created_at?: string
          culture_values?: Json | null
          default_cost_center?: string | null
          description?: string | null
          employer_selling_points?: Json | null
          excluded_companies?: string[] | null
          founded_year?: number | null
          headcount?: number | null
          id?: string
          industry?: string | null
          intake_source?: Json | null
          last_enriched_at?: string | null
          legal_name?: string | null
          logo_url?: string | null
          office_locations?: Json | null
          opt_in_message?: string | null
          perks?: Json | null
          postal_code?: string | null
          purchase_order_required?: boolean
          registration_number?: string | null
          remote_policy?: string | null
          show_benefits_in_opt_in?: boolean | null
          show_culture_in_opt_in?: boolean | null
          show_team_size_in_opt_in?: boolean | null
          street?: string | null
          tagline?: string | null
          target_companies?: string[] | null
          tax_id?: string | null
          team_size_range?: string | null
          unique_selling_point?: string | null
          updated_at?: string
          user_id?: string
          website?: string | null
          work_style?: string | null
        }
        Relationships: []
      }
      company_summaries: {
        Row: {
          company_profile_id: string
          content: string
          generated_at: string | null
          id: string
          is_approved: boolean | null
          summary_type: string
        }
        ComputedFields: never
        Insert: {
          company_profile_id: string
          content: string
          generated_at?: string | null
          id?: string
          is_approved?: boolean | null
          summary_type: string
        }
        Update: {
          company_profile_id?: string
          content?: string
          generated_at?: string | null
          id?: string
          is_approved?: boolean | null
          summary_type?: string
        }
        Relationships: [
          {
            foreignKeyName: "company_summaries_company_profile_id_fkey"
            columns: ["company_profile_id"]
            isOneToOne: false
            referencedRelation: "company_profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      company_verification_reports: {
        Row: {
          claimed: NonNullable<Json>
          confidence: number | null
          created_at: string
          deviations: NonNullable<Json>
          draft_id: string
          duration_ms: number | null
          error: string | null
          findings: NonNullable<Json>
          id: string
          model: string | null
          prompt_version: string | null
          recommendation: string
          risk_notes: NonNullable<Json>
          sources: NonNullable<Json>
          summary: string | null
        }
        ComputedFields: never
        Insert: {
          claimed: NonNullable<Json>
          confidence?: number | null
          created_at?: string
          deviations?: NonNullable<Json>
          draft_id: string
          duration_ms?: number | null
          error?: string | null
          findings?: NonNullable<Json>
          id?: string
          model?: string | null
          prompt_version?: string | null
          recommendation: string
          risk_notes?: NonNullable<Json>
          sources?: NonNullable<Json>
          summary?: string | null
        }
        Update: {
          claimed?: NonNullable<Json>
          confidence?: number | null
          created_at?: string
          deviations?: NonNullable<Json>
          draft_id?: string
          duration_ms?: number | null
          error?: string | null
          findings?: NonNullable<Json>
          id?: string
          model?: string | null
          prompt_version?: string | null
          recommendation?: string
          risk_notes?: NonNullable<Json>
          sources?: NonNullable<Json>
          summary?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "company_verification_reports_draft_id_fkey"
            columns: ["draft_id"]
            isOneToOne: false
            referencedRelation: "intake_drafts"
            referencedColumns: ["id"]
          },
        ]
      }
      consents: {
        Row: {
          consent_type: string
          created_at: string
          granted: boolean
          granted_at: string | null
          id: string
          ip_address: string | null
          revoked_at: string | null
          scope: string | null
          subject_id: string
          subject_type: string
          user_agent: string | null
          version: string
        }
        ComputedFields: never
        Insert: {
          consent_type: string
          created_at?: string
          granted?: boolean
          granted_at?: string | null
          id?: string
          ip_address?: string | null
          revoked_at?: string | null
          scope?: string | null
          subject_id: string
          subject_type: string
          user_agent?: string | null
          version?: string
        }
        Update: {
          consent_type?: string
          created_at?: string
          granted?: boolean
          granted_at?: string | null
          id?: string
          ip_address?: string | null
          revoked_at?: string | null
          scope?: string | null
          subject_id?: string
          subject_type?: string
          user_agent?: string | null
          version?: string
        }
        Relationships: []
      }
      continuity_claims: {
        Row: {
          category: string
          client_sphere: boolean
          created_at: string
          deadline: string
          decided_at: string | null
          decided_by: string | null
          decision_note: string | null
          description: string | null
          evidence: NonNullable<Json>
          id: string
          kind: string
          known_at: string
          mandate_id: string | null
          placement_id: string
          recruiter_statement: string | null
          recruiter_statement_at: string | null
          rejection_reason: string | null
          reported_at: string
          reported_by: string | null
          separation_date: string
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          category: string
          client_sphere?: boolean
          created_at?: string
          deadline: string
          decided_at?: string | null
          decided_by?: string | null
          decision_note?: string | null
          description?: string | null
          evidence?: NonNullable<Json>
          id?: string
          kind?: string
          known_at: string
          mandate_id?: string | null
          placement_id: string
          recruiter_statement?: string | null
          recruiter_statement_at?: string | null
          rejection_reason?: string | null
          reported_at?: string
          reported_by?: string | null
          separation_date: string
          status?: string
          updated_at?: string
        }
        Update: {
          category?: string
          client_sphere?: boolean
          created_at?: string
          deadline?: string
          decided_at?: string | null
          decided_by?: string | null
          decision_note?: string | null
          description?: string | null
          evidence?: NonNullable<Json>
          id?: string
          kind?: string
          known_at?: string
          mandate_id?: string | null
          placement_id?: string
          recruiter_statement?: string | null
          recruiter_statement_at?: string | null
          rejection_reason?: string | null
          reported_at?: string
          reported_by?: string | null
          separation_date?: string
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "continuity_claims_mandate_id_fkey"
            columns: ["mandate_id"]
            isOneToOne: false
            referencedRelation: "commercial_mandates"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "continuity_claims_placement_id_fkey"
            columns: ["placement_id"]
            isOneToOne: false
            referencedRelation: "client_placements_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "continuity_claims_placement_id_fkey"
            columns: ["placement_id"]
            isOneToOne: false
            referencedRelation: "placements"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "continuity_claims_placement_id_fkey"
            columns: ["placement_id"]
            isOneToOne: false
            referencedRelation: "recruiter_placements_view"
            referencedColumns: ["id"]
          },
        ]
      }
      contract_candidate_links: {
        Row: {
          answered_at: string | null
          contract_id: string
          created_at: string
          expires_at: string
          id: string
          last_opened_at: string | null
          opened_at: string | null
          revoked_at: string | null
          token_hash: string
        }
        ComputedFields: never
        Insert: {
          answered_at?: string | null
          contract_id: string
          created_at?: string
          expires_at: string
          id?: string
          last_opened_at?: string | null
          opened_at?: string | null
          revoked_at?: string | null
          token_hash: string
        }
        Update: {
          answered_at?: string | null
          contract_id?: string
          created_at?: string
          expires_at?: string
          id?: string
          last_opened_at?: string | null
          opened_at?: string | null
          revoked_at?: string | null
          token_hash?: string
        }
        Relationships: [
          {
            foreignKeyName: "contract_candidate_links_contract_id_fkey"
            columns: ["contract_id"]
            isOneToOne: false
            referencedRelation: "employment_contracts"
            referencedColumns: ["id"]
          },
        ]
      }
      contract_templates: {
        Row: {
          agb_sha256: string | null
          agb_version: string
          body_md: string
          body_sha256: string
          created_at: string
          created_by: string | null
          doc_type: string
          effective_from: string
          id: string
          is_active: boolean
          language: string
          title: string
          updated_at: string
          vendor_brand: string
          vendor_city: string
          vendor_country: string
          vendor_court: string
          vendor_legal_name: string
          vendor_postal_code: string
          vendor_register: string
          vendor_street: string
          vendor_vat_id: string | null
          version: number
        }
        ComputedFields: never
        Insert: {
          agb_sha256?: string | null
          agb_version: string
          body_md: string
          body_sha256: string
          created_at?: string
          created_by?: string | null
          doc_type: string
          effective_from?: string
          id?: string
          is_active?: boolean
          language?: string
          title: string
          updated_at?: string
          vendor_brand?: string
          vendor_city?: string
          vendor_country?: string
          vendor_court?: string
          vendor_legal_name?: string
          vendor_postal_code?: string
          vendor_register?: string
          vendor_street?: string
          vendor_vat_id?: string | null
          version: number
        }
        Update: {
          agb_sha256?: string | null
          agb_version?: string
          body_md?: string
          body_sha256?: string
          created_at?: string
          created_by?: string | null
          doc_type?: string
          effective_from?: string
          id?: string
          is_active?: boolean
          language?: string
          title?: string
          updated_at?: string
          vendor_brand?: string
          vendor_city?: string
          vendor_country?: string
          vendor_court?: string
          vendor_legal_name?: string
          vendor_postal_code?: string
          vendor_register?: string
          vendor_street?: string
          vendor_vat_id?: string | null
          version?: number
        }
        Relationships: []
      }
      credit_note_objections: {
        Row: {
          created_at: string
          credit_note_id: string
          id: string
          note: string
          recruiter_id: string
          resolution: string | null
          resolved_at: string | null
          resolved_by: string | null
          status: string
          topic: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          credit_note_id: string
          id?: string
          note: string
          recruiter_id: string
          resolution?: string | null
          resolved_at?: string | null
          resolved_by?: string | null
          status?: string
          topic: string
        }
        Update: {
          created_at?: string
          credit_note_id?: string
          id?: string
          note?: string
          recruiter_id?: string
          resolution?: string | null
          resolved_at?: string | null
          resolved_by?: string | null
          status?: string
          topic?: string
        }
        Relationships: [
          {
            foreignKeyName: "credit_note_objections_credit_note_id_fkey"
            columns: ["credit_note_id"]
            isOneToOne: false
            referencedRelation: "recruiter_credit_notes"
            referencedColumns: ["id"]
          },
        ]
      }
      credit_note_runs: {
        Row: {
          created_at: string
          id: string
          issued_at: string
          issued_by: string | null
          period: string
          sepa_created_at: string | null
          sepa_path: string | null
          status: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          issued_at?: string
          issued_by?: string | null
          period: string
          sepa_created_at?: string | null
          sepa_path?: string | null
          status?: string
        }
        Update: {
          created_at?: string
          id?: string
          issued_at?: string
          issued_by?: string | null
          period?: string
          sepa_created_at?: string | null
          sepa_path?: string | null
          status?: string
        }
        Relationships: []
      }
      cv_requests: {
        Row: {
          candidate_id: string
          created_at: string
          expires_at: string | null
          fulfilled_at: string | null
          id: string
          invite_id: string | null
          linkedin_at: string | null
          recruiter_id: string
          reminded_at: string | null
          revoked_at: string | null
          sent_at: string | null
          token_hash: string | null
          upload_id: string | null
          weg: string
        }
        ComputedFields: never
        Insert: {
          candidate_id: string
          created_at?: string
          expires_at?: string | null
          fulfilled_at?: string | null
          id?: string
          invite_id?: string | null
          linkedin_at?: string | null
          recruiter_id: string
          reminded_at?: string | null
          revoked_at?: string | null
          sent_at?: string | null
          token_hash?: string | null
          upload_id?: string | null
          weg: string
        }
        Update: {
          candidate_id?: string
          created_at?: string
          expires_at?: string | null
          fulfilled_at?: string | null
          id?: string
          invite_id?: string | null
          linkedin_at?: string | null
          recruiter_id?: string
          reminded_at?: string | null
          revoked_at?: string | null
          sent_at?: string | null
          token_hash?: string | null
          upload_id?: string | null
          weg?: string
        }
        Relationships: [
          {
            foreignKeyName: "cv_requests_candidate_id_fkey"
            columns: ["candidate_id"]
            isOneToOne: false
            referencedRelation: "candidate_job_overview"
            referencedColumns: ["candidate_id"]
          },
          {
            foreignKeyName: "cv_requests_candidate_id_fkey"
            columns: ["candidate_id"]
            isOneToOne: false
            referencedRelation: "candidates"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cv_requests_candidate_id_fkey"
            columns: ["candidate_id"]
            isOneToOne: false
            referencedRelation: "client_interviews_view"
            referencedColumns: ["candidate_id"]
          },
          {
            foreignKeyName: "cv_requests_candidate_id_fkey"
            columns: ["candidate_id"]
            isOneToOne: false
            referencedRelation: "client_offers_view"
            referencedColumns: ["candidate_id"]
          },
          {
            foreignKeyName: "cv_requests_invite_id_fkey"
            columns: ["invite_id"]
            isOneToOne: false
            referencedRelation: "candidate_invites"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cv_requests_upload_id_fkey"
            columns: ["upload_id"]
            isOneToOne: false
            referencedRelation: "booking_cv_uploads"
            referencedColumns: ["id"]
          },
        ]
      }
      data_deletion_requests: {
        Row: {
          completed_at: string | null
          confirmation_token: string | null
          confirmed_at: string | null
          created_at: string | null
          id: string
          reason: string | null
          status: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          completed_at?: string | null
          confirmation_token?: string | null
          confirmed_at?: string | null
          created_at?: string | null
          id?: string
          reason?: string | null
          status?: string | null
          user_id: string
        }
        Update: {
          completed_at?: string | null
          confirmation_token?: string | null
          confirmed_at?: string | null
          created_at?: string | null
          id?: string
          reason?: string | null
          status?: string | null
          user_id?: string
        }
        Relationships: []
      }
      data_export_requests: {
        Row: {
          completed_at: string | null
          expires_at: string | null
          file_url: string | null
          id: string
          requested_at: string | null
          status: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          completed_at?: string | null
          expires_at?: string | null
          file_url?: string | null
          id?: string
          requested_at?: string | null
          status?: string | null
          user_id: string
        }
        Update: {
          completed_at?: string | null
          expires_at?: string | null
          file_url?: string | null
          id?: string
          requested_at?: string | null
          status?: string | null
          user_id?: string
        }
        Relationships: []
      }
      deal_health: {
        Row: {
          ai_assessment: string | null
          bottleneck: string | null
          bottleneck_days: number | null
          bottleneck_user_id: string | null
          calculated_at: string | null
          created_at: string | null
          days_since_last_activity: number | null
          drop_off_probability: number | null
          health_score: number | null
          id: string
          recommended_actions: Json | null
          risk_factors: Json | null
          risk_level: string | null
          submission_id: string
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          ai_assessment?: string | null
          bottleneck?: string | null
          bottleneck_days?: number | null
          bottleneck_user_id?: string | null
          calculated_at?: string | null
          created_at?: string | null
          days_since_last_activity?: number | null
          drop_off_probability?: number | null
          health_score?: number | null
          id?: string
          recommended_actions?: Json | null
          risk_factors?: Json | null
          risk_level?: string | null
          submission_id: string
          updated_at?: string | null
        }
        Update: {
          ai_assessment?: string | null
          bottleneck?: string | null
          bottleneck_days?: number | null
          bottleneck_user_id?: string | null
          calculated_at?: string | null
          created_at?: string | null
          days_since_last_activity?: number | null
          drop_off_probability?: number | null
          health_score?: number | null
          id?: string
          recommended_actions?: Json | null
          risk_factors?: Json | null
          risk_level?: string | null
          submission_id?: string
          updated_at?: string | null
        }
        Relationships: []
      }
      demo_bookings: {
        Row: {
          calendar_event_id: string | null
          calendar_provider: string | null
          company: string
          created_at: string
          email: string
          ends_at: string
          host_user_id: string | null
          id: string
          job_title: string | null
          join_url: string | null
          lang: string | null
          name: string
          phone: string | null
          starts_at: string
          status: string
        }
        ComputedFields: never
        Insert: {
          calendar_event_id?: string | null
          calendar_provider?: string | null
          company: string
          created_at?: string
          email: string
          ends_at: string
          host_user_id?: string | null
          id?: string
          job_title?: string | null
          join_url?: string | null
          lang?: string | null
          name: string
          phone?: string | null
          starts_at: string
          status?: string
        }
        Update: {
          calendar_event_id?: string | null
          calendar_provider?: string | null
          company?: string
          created_at?: string
          email?: string
          ends_at?: string
          host_user_id?: string | null
          id?: string
          job_title?: string | null
          join_url?: string | null
          lang?: string | null
          name?: string
          phone?: string | null
          starts_at?: string
          status?: string
        }
        Relationships: []
      }
      demo_settings: {
        Row: {
          active: boolean
          duration_minutes: number
          host_user_id: string | null
          id: number
          rules: NonNullable<Json>
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          duration_minutes?: number
          host_user_id?: string | null
          id?: number
          rules?: NonNullable<Json>
          updated_at?: string
        }
        Update: {
          active?: boolean
          duration_minutes?: number
          host_user_id?: string | null
          id?: number
          rules?: NonNullable<Json>
          updated_at?: string
        }
        Relationships: []
      }
      document_counters: {
        Row: {
          kind: string
          last_number: number
          updated_at: string
          year: number
        }
        ComputedFields: never
        Insert: {
          kind: string
          last_number: number
          updated_at?: string
          year: number
        }
        Update: {
          kind?: string
          last_number?: number
          updated_at?: string
          year?: number
        }
        Relationships: []
      }
      email_events: {
        Row: {
          created_at: string
          error_message: string | null
          id: string
          metadata: Json | null
          status: string
          subject: string | null
          template_name: string
          to_email: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          error_message?: string | null
          id?: string
          metadata?: Json | null
          status?: string
          subject?: string | null
          template_name: string
          to_email: string
        }
        Update: {
          created_at?: string
          error_message?: string | null
          id?: string
          metadata?: Json | null
          status?: string
          subject?: string | null
          template_name?: string
          to_email?: string
        }
        Relationships: []
      }
      email_templates: {
        Row: {
          body: string
          created_at: string | null
          id: string
          is_active: boolean | null
          name: string
          subject: string
          trigger_event: string
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          body: string
          created_at?: string | null
          id?: string
          is_active?: boolean | null
          name: string
          subject: string
          trigger_event: string
          updated_at?: string | null
        }
        Update: {
          body?: string
          created_at?: string | null
          id?: string
          is_active?: boolean | null
          name?: string
          subject?: string
          trigger_event?: string
          updated_at?: string | null
        }
        Relationships: []
      }
      embedding_queue: {
        Row: {
          created_at: string | null
          entity_id: string
          entity_type: string
          error_message: string | null
          id: string
          priority: number | null
          processed_at: string | null
          status: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          entity_id: string
          entity_type: string
          error_message?: string | null
          id?: string
          priority?: number | null
          processed_at?: string | null
          status?: string | null
        }
        Update: {
          created_at?: string | null
          entity_id?: string
          entity_type?: string
          error_message?: string | null
          id?: string
          priority?: number | null
          processed_at?: string | null
          status?: string | null
        }
        Relationships: []
      }
      employer_feedback: {
        Row: {
          candidate_id: string
          client_id: string
          communication_rating: number | null
          created_at: string | null
          id: string
          improvement_areas: string[] | null
          positive_aspects: string[] | null
          process_rating: number | null
          respect_rating: number | null
          submission_id: string
          transparency_rating: number | null
          would_recommend: boolean | null
        }
        ComputedFields: never
        Insert: {
          candidate_id: string
          client_id: string
          communication_rating?: number | null
          created_at?: string | null
          id?: string
          improvement_areas?: string[] | null
          positive_aspects?: string[] | null
          process_rating?: number | null
          respect_rating?: number | null
          submission_id: string
          transparency_rating?: number | null
          would_recommend?: boolean | null
        }
        Update: {
          candidate_id?: string
          client_id?: string
          communication_rating?: number | null
          created_at?: string | null
          id?: string
          improvement_areas?: string[] | null
          positive_aspects?: string[] | null
          process_rating?: number | null
          respect_rating?: number | null
          submission_id?: string
          transparency_rating?: number | null
          would_recommend?: boolean | null
        }
        Relationships: [
          {
            foreignKeyName: "employer_feedback_candidate_id_fkey"
            columns: ["candidate_id"]
            isOneToOne: false
            referencedRelation: "candidate_job_overview"
            referencedColumns: ["candidate_id"]
          },
          {
            foreignKeyName: "employer_feedback_candidate_id_fkey"
            columns: ["candidate_id"]
            isOneToOne: false
            referencedRelation: "candidates"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "employer_feedback_candidate_id_fkey"
            columns: ["candidate_id"]
            isOneToOne: false
            referencedRelation: "client_interviews_view"
            referencedColumns: ["candidate_id"]
          },
          {
            foreignKeyName: "employer_feedback_candidate_id_fkey"
            columns: ["candidate_id"]
            isOneToOne: false
            referencedRelation: "client_offers_view"
            referencedColumns: ["candidate_id"]
          },
        ]
      }
      employer_scores: {
        Row: {
          avg_response_time_hours: number | null
          avg_salary_vs_market: number | null
          calculated_at: string | null
          candidate_satisfaction_avg: number | null
          client_id: string
          id: string
          interview_feedback_speed_days: number | null
          interview_quality_score: number | null
          interview_scheduling_speed_days: number | null
          no_show_rate: number | null
          offer_acceptance_rate: number | null
          offer_rate: number | null
          overall_score: number | null
          reliability_score: number | null
          response_time_score: number | null
          total_interviews: number | null
          total_placements: number | null
          total_submissions: number | null
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          avg_response_time_hours?: number | null
          avg_salary_vs_market?: number | null
          calculated_at?: string | null
          candidate_satisfaction_avg?: number | null
          client_id: string
          id?: string
          interview_feedback_speed_days?: number | null
          interview_quality_score?: number | null
          interview_scheduling_speed_days?: number | null
          no_show_rate?: number | null
          offer_acceptance_rate?: number | null
          offer_rate?: number | null
          overall_score?: number | null
          reliability_score?: number | null
          response_time_score?: number | null
          total_interviews?: number | null
          total_placements?: number | null
          total_submissions?: number | null
          updated_at?: string | null
        }
        Update: {
          avg_response_time_hours?: number | null
          avg_salary_vs_market?: number | null
          calculated_at?: string | null
          candidate_satisfaction_avg?: number | null
          client_id?: string
          id?: string
          interview_feedback_speed_days?: number | null
          interview_quality_score?: number | null
          interview_scheduling_speed_days?: number | null
          no_show_rate?: number | null
          offer_acceptance_rate?: number | null
          offer_rate?: number | null
          overall_score?: number | null
          reliability_score?: number | null
          response_time_score?: number | null
          total_interviews?: number | null
          total_placements?: number | null
          total_submissions?: number | null
          updated_at?: string | null
        }
        Relationships: []
      }
      employment_contract_events: {
        Row: {
          actor_id: string | null
          actor_role: string | null
          contract_id: string
          created_at: string
          details: NonNullable<Json>
          event_type: string
          id: string
        }
        ComputedFields: never
        Insert: {
          actor_id?: string | null
          actor_role?: string | null
          contract_id: string
          created_at?: string
          details?: NonNullable<Json>
          event_type: string
          id?: string
        }
        Update: {
          actor_id?: string | null
          actor_role?: string | null
          contract_id?: string
          created_at?: string
          details?: NonNullable<Json>
          event_type?: string
          id?: string
        }
        Relationships: [
          {
            foreignKeyName: "employment_contract_events_contract_id_fkey"
            columns: ["contract_id"]
            isOneToOne: false
            referencedRelation: "employment_contracts"
            referencedColumns: ["id"]
          },
        ]
      }
      employment_contracts: {
        Row: {
          admin_case_at: string | null
          candidate_asked_at: string | null
          candidate_check: string | null
          candidate_check_note: string | null
          candidate_checked_at: string | null
          candidate_email: string | null
          candidate_informed_at: string | null
          candidate_signed_at: string | null
          candidate_status: string | null
          candidate_status_at: string | null
          client_reminded_at: string | null
          close_job: boolean
          company_signed_at: string | null
          company_signer_email: string | null
          company_signer_name: string | null
          company_signer_user_id: string | null
          confirmed_at: string | null
          confirmed_by: string | null
          created_at: string
          created_by: string | null
          decline_reason: string | null
          document_path: string | null
          drop_reason: string | null
          envelope_id: string | null
          envelope_synced_at: string | null
          evidence_note: string | null
          final_at: string | null
          fixed_term: boolean | null
          id: string
          job_decision: string | null
          job_id: string
          non_compete: boolean | null
          offer_id: string | null
          previous_status: string | null
          recruiter_check: string | null
          recruiter_check_note: string | null
          recruiter_checked_at: string | null
          recruiter_reminded_at: string | null
          report_note: string | null
          reported_at: string | null
          reported_by: string | null
          reported_role: string | null
          salary: number | null
          sent_at: string | null
          signed_document_path: string | null
          signed_on: string | null
          signing_mode: string
          start_date: string | null
          status: string
          submission_id: string
          undo_until: string | null
          updated_at: string
          variable_salary: number | null
          way: string
        }
        ComputedFields: never
        Insert: {
          admin_case_at?: string | null
          candidate_asked_at?: string | null
          candidate_check?: string | null
          candidate_check_note?: string | null
          candidate_checked_at?: string | null
          candidate_email?: string | null
          candidate_informed_at?: string | null
          candidate_signed_at?: string | null
          candidate_status?: string | null
          candidate_status_at?: string | null
          client_reminded_at?: string | null
          close_job?: boolean
          company_signed_at?: string | null
          company_signer_email?: string | null
          company_signer_name?: string | null
          company_signer_user_id?: string | null
          confirmed_at?: string | null
          confirmed_by?: string | null
          created_at?: string
          created_by?: string | null
          decline_reason?: string | null
          document_path?: string | null
          drop_reason?: string | null
          envelope_id?: string | null
          envelope_synced_at?: string | null
          evidence_note?: string | null
          final_at?: string | null
          fixed_term?: boolean | null
          id?: string
          job_decision?: string | null
          job_id: string
          non_compete?: boolean | null
          offer_id?: string | null
          previous_status?: string | null
          recruiter_check?: string | null
          recruiter_check_note?: string | null
          recruiter_checked_at?: string | null
          recruiter_reminded_at?: string | null
          report_note?: string | null
          reported_at?: string | null
          reported_by?: string | null
          reported_role?: string | null
          salary?: number | null
          sent_at?: string | null
          signed_document_path?: string | null
          signed_on?: string | null
          signing_mode?: string
          start_date?: string | null
          status?: string
          submission_id: string
          undo_until?: string | null
          updated_at?: string
          variable_salary?: number | null
          way?: string
        }
        Update: {
          admin_case_at?: string | null
          candidate_asked_at?: string | null
          candidate_check?: string | null
          candidate_check_note?: string | null
          candidate_checked_at?: string | null
          candidate_email?: string | null
          candidate_informed_at?: string | null
          candidate_signed_at?: string | null
          candidate_status?: string | null
          candidate_status_at?: string | null
          client_reminded_at?: string | null
          close_job?: boolean
          company_signed_at?: string | null
          company_signer_email?: string | null
          company_signer_name?: string | null
          company_signer_user_id?: string | null
          confirmed_at?: string | null
          confirmed_by?: string | null
          created_at?: string
          created_by?: string | null
          decline_reason?: string | null
          document_path?: string | null
          drop_reason?: string | null
          envelope_id?: string | null
          envelope_synced_at?: string | null
          evidence_note?: string | null
          final_at?: string | null
          fixed_term?: boolean | null
          id?: string
          job_decision?: string | null
          job_id?: string
          non_compete?: boolean | null
          offer_id?: string | null
          previous_status?: string | null
          recruiter_check?: string | null
          recruiter_check_note?: string | null
          recruiter_checked_at?: string | null
          recruiter_reminded_at?: string | null
          report_note?: string | null
          reported_at?: string | null
          reported_by?: string | null
          reported_role?: string | null
          salary?: number | null
          sent_at?: string | null
          signed_document_path?: string | null
          signed_on?: string | null
          signing_mode?: string
          start_date?: string | null
          status?: string
          submission_id?: string
          undo_until?: string | null
          updated_at?: string
          variable_salary?: number | null
          way?: string
        }
        Relationships: [
          {
            foreignKeyName: "employment_contracts_job_id_fkey"
            columns: ["job_id"]
            isOneToOne: false
            referencedRelation: "jobs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "employment_contracts_job_id_fkey"
            columns: ["job_id"]
            isOneToOne: false
            referencedRelation: "recruiter_jobs_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "employment_contracts_offer_id_fkey"
            columns: ["offer_id"]
            isOneToOne: false
            referencedRelation: "client_offers_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "employment_contracts_offer_id_fkey"
            columns: ["offer_id"]
            isOneToOne: false
            referencedRelation: "offers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "employment_contracts_submission_id_fkey"
            columns: ["submission_id"]
            isOneToOne: false
            referencedRelation: "candidate_rankings"
            referencedColumns: ["submission_id"]
          },
          {
            foreignKeyName: "employment_contracts_submission_id_fkey"
            columns: ["submission_id"]
            isOneToOne: false
            referencedRelation: "client_candidate_education_view"
            referencedColumns: ["submission_id"]
          },
          {
            foreignKeyName: "employment_contracts_submission_id_fkey"
            columns: ["submission_id"]
            isOneToOne: false
            referencedRelation: "client_candidate_experiences_view"
            referencedColumns: ["submission_id"]
          },
          {
            foreignKeyName: "employment_contracts_submission_id_fkey"
            columns: ["submission_id"]
            isOneToOne: false
            referencedRelation: "client_candidate_interview_view"
            referencedColumns: ["submission_id"]
          },
          {
            foreignKeyName: "employment_contracts_submission_id_fkey"
            columns: ["submission_id"]
            isOneToOne: false
            referencedRelation: "client_candidate_view"
            referencedColumns: ["submission_id"]
          },
          {
            foreignKeyName: "employment_contracts_submission_id_fkey"
            columns: ["submission_id"]
            isOneToOne: false
            referencedRelation: "client_submissions_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "employment_contracts_submission_id_fkey"
            columns: ["submission_id"]
            isOneToOne: false
            referencedRelation: "submissions"
            referencedColumns: ["id"]
          },
        ]
      }
      employment_sign_links: {
        Row: {
          contract_id: string
          created_at: string
          created_by: string | null
          email: string
          envelope_id: string
          expires_at: string
          id: string
          last_opened_at: string | null
          last_reminded_at: string | null
          name: string
          opened_at: string | null
          reminders_sent: number
          revoked_at: string | null
          sent_at: string | null
          signed_at: string | null
          signer_role: string
          token_hash: string
        }
        ComputedFields: never
        Insert: {
          contract_id: string
          created_at?: string
          created_by?: string | null
          email: string
          envelope_id: string
          expires_at: string
          id?: string
          last_opened_at?: string | null
          last_reminded_at?: string | null
          name: string
          opened_at?: string | null
          reminders_sent?: number
          revoked_at?: string | null
          sent_at?: string | null
          signed_at?: string | null
          signer_role: string
          token_hash: string
        }
        Update: {
          contract_id?: string
          created_at?: string
          created_by?: string | null
          email?: string
          envelope_id?: string
          expires_at?: string
          id?: string
          last_opened_at?: string | null
          last_reminded_at?: string | null
          name?: string
          opened_at?: string | null
          reminders_sent?: number
          revoked_at?: string | null
          sent_at?: string | null
          signed_at?: string | null
          signer_role?: string
          token_hash?: string
        }
        Relationships: [
          {
            foreignKeyName: "employment_sign_links_contract_id_fkey"
            columns: ["contract_id"]
            isOneToOne: false
            referencedRelation: "employment_contracts"
            referencedColumns: ["id"]
          },
        ]
      }
      feedback_settings: {
        Row: {
          enabled: boolean
          id: number
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          enabled?: boolean
          id?: number
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          enabled?: boolean
          id?: number
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: []
      }
      fraud_signals: {
        Row: {
          action_taken: string | null
          auto_action_taken: string | null
          candidate_id: string | null
          confidence_score: number | null
          created_at: string | null
          details: Json | null
          evidence: Json | null
          id: string
          job_id: string | null
          notes: string | null
          reviewed_at: string | null
          reviewed_by: string | null
          severity: string | null
          signal_type: string
          status: string | null
          submission_id: string | null
          updated_at: string | null
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          action_taken?: string | null
          auto_action_taken?: string | null
          candidate_id?: string | null
          confidence_score?: number | null
          created_at?: string | null
          details?: Json | null
          evidence?: Json | null
          id?: string
          job_id?: string | null
          notes?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          severity?: string | null
          signal_type: string
          status?: string | null
          submission_id?: string | null
          updated_at?: string | null
          user_id?: string | null
        }
        Update: {
          action_taken?: string | null
          auto_action_taken?: string | null
          candidate_id?: string | null
          confidence_score?: number | null
          created_at?: string | null
          details?: Json | null
          evidence?: Json | null
          id?: string
          job_id?: string | null
          notes?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          severity?: string | null
          signal_type?: string
          status?: string | null
          submission_id?: string | null
          updated_at?: string | null
          user_id?: string | null
        }
        Relationships: []
      }
      funnel_metrics: {
        Row: {
          acceptance_rate: number | null
          avg_candidate_score: number | null
          avg_match_score: number | null
          avg_time_to_fill_days: number | null
          avg_time_to_interview_days: number | null
          avg_time_to_offer_days: number | null
          avg_time_to_opt_in_hours: number | null
          calculated_at: string | null
          drop_off_reasons: Json | null
          drop_offs_by_stage: Json | null
          entity_id: string | null
          entity_type: string
          id: string
          interview_rate: number | null
          interview_to_offer: number | null
          offer_rate: number | null
          offer_to_placement: number | null
          opt_in_rate: number | null
          opt_in_to_interview: number | null
          period_end: string
          period_start: string
          submissions_to_opt_in: number | null
          total_submissions: number | null
        }
        ComputedFields: never
        Insert: {
          acceptance_rate?: number | null
          avg_candidate_score?: number | null
          avg_match_score?: number | null
          avg_time_to_fill_days?: number | null
          avg_time_to_interview_days?: number | null
          avg_time_to_offer_days?: number | null
          avg_time_to_opt_in_hours?: number | null
          calculated_at?: string | null
          drop_off_reasons?: Json | null
          drop_offs_by_stage?: Json | null
          entity_id?: string | null
          entity_type: string
          id?: string
          interview_rate?: number | null
          interview_to_offer?: number | null
          offer_rate?: number | null
          offer_to_placement?: number | null
          opt_in_rate?: number | null
          opt_in_to_interview?: number | null
          period_end: string
          period_start: string
          submissions_to_opt_in?: number | null
          total_submissions?: number | null
        }
        Update: {
          acceptance_rate?: number | null
          avg_candidate_score?: number | null
          avg_match_score?: number | null
          avg_time_to_fill_days?: number | null
          avg_time_to_interview_days?: number | null
          avg_time_to_offer_days?: number | null
          avg_time_to_opt_in_hours?: number | null
          calculated_at?: string | null
          drop_off_reasons?: Json | null
          drop_offs_by_stage?: Json | null
          entity_id?: string | null
          entity_type?: string
          id?: string
          interview_rate?: number | null
          interview_to_offer?: number | null
          offer_rate?: number | null
          offer_to_placement?: number | null
          opt_in_rate?: number | null
          opt_in_to_interview?: number | null
          period_end?: string
          period_start?: string
          submissions_to_opt_in?: number | null
          total_submissions?: number | null
        }
        Relationships: []
      }
      identity_unlock_logs: {
        Row: {
          action: string
          created_at: string | null
          details: Json | null
          id: string
          performed_by: string | null
          submission_id: string
        }
        ComputedFields: never
        Insert: {
          action: string
          created_at?: string | null
          details?: Json | null
          id?: string
          performed_by?: string | null
          submission_id: string
        }
        Update: {
          action?: string
          created_at?: string | null
          details?: Json | null
          id?: string
          performed_by?: string | null
          submission_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "identity_unlock_logs_submission_id_fkey"
            columns: ["submission_id"]
            isOneToOne: false
            referencedRelation: "candidate_rankings"
            referencedColumns: ["submission_id"]
          },
          {
            foreignKeyName: "identity_unlock_logs_submission_id_fkey"
            columns: ["submission_id"]
            isOneToOne: false
            referencedRelation: "client_candidate_education_view"
            referencedColumns: ["submission_id"]
          },
          {
            foreignKeyName: "identity_unlock_logs_submission_id_fkey"
            columns: ["submission_id"]
            isOneToOne: false
            referencedRelation: "client_candidate_experiences_view"
            referencedColumns: ["submission_id"]
          },
          {
            foreignKeyName: "identity_unlock_logs_submission_id_fkey"
            columns: ["submission_id"]
            isOneToOne: false
            referencedRelation: "client_candidate_interview_view"
            referencedColumns: ["submission_id"]
          },
          {
            foreignKeyName: "identity_unlock_logs_submission_id_fkey"
            columns: ["submission_id"]
            isOneToOne: false
            referencedRelation: "client_candidate_view"
            referencedColumns: ["submission_id"]
          },
          {
            foreignKeyName: "identity_unlock_logs_submission_id_fkey"
            columns: ["submission_id"]
            isOneToOne: false
            referencedRelation: "client_submissions_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "identity_unlock_logs_submission_id_fkey"
            columns: ["submission_id"]
            isOneToOne: false
            referencedRelation: "submissions"
            referencedColumns: ["id"]
          },
        ]
      }
      influence_alerts: {
        Row: {
          action_taken: string | null
          action_taken_at: string | null
          alert_type: string
          created_at: string | null
          expires_at: string | null
          id: string
          is_dismissed: boolean | null
          is_read: boolean | null
          message: string
          playbook_id: string | null
          priority: string | null
          recommended_action: string
          recruiter_id: string
          submission_id: string
          title: string
        }
        ComputedFields: never
        Insert: {
          action_taken?: string | null
          action_taken_at?: string | null
          alert_type: string
          created_at?: string | null
          expires_at?: string | null
          id?: string
          is_dismissed?: boolean | null
          is_read?: boolean | null
          message: string
          playbook_id?: string | null
          priority?: string | null
          recommended_action: string
          recruiter_id: string
          submission_id: string
          title: string
        }
        Update: {
          action_taken?: string | null
          action_taken_at?: string | null
          alert_type?: string
          created_at?: string | null
          expires_at?: string | null
          id?: string
          is_dismissed?: boolean | null
          is_read?: boolean | null
          message?: string
          playbook_id?: string | null
          priority?: string | null
          recommended_action?: string
          recruiter_id?: string
          submission_id?: string
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "influence_alerts_submission_id_fkey"
            columns: ["submission_id"]
            isOneToOne: false
            referencedRelation: "candidate_rankings"
            referencedColumns: ["submission_id"]
          },
          {
            foreignKeyName: "influence_alerts_submission_id_fkey"
            columns: ["submission_id"]
            isOneToOne: false
            referencedRelation: "client_candidate_education_view"
            referencedColumns: ["submission_id"]
          },
          {
            foreignKeyName: "influence_alerts_submission_id_fkey"
            columns: ["submission_id"]
            isOneToOne: false
            referencedRelation: "client_candidate_experiences_view"
            referencedColumns: ["submission_id"]
          },
          {
            foreignKeyName: "influence_alerts_submission_id_fkey"
            columns: ["submission_id"]
            isOneToOne: false
            referencedRelation: "client_candidate_interview_view"
            referencedColumns: ["submission_id"]
          },
          {
            foreignKeyName: "influence_alerts_submission_id_fkey"
            columns: ["submission_id"]
            isOneToOne: false
            referencedRelation: "client_candidate_view"
            referencedColumns: ["submission_id"]
          },
          {
            foreignKeyName: "influence_alerts_submission_id_fkey"
            columns: ["submission_id"]
            isOneToOne: false
            referencedRelation: "client_submissions_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "influence_alerts_submission_id_fkey"
            columns: ["submission_id"]
            isOneToOne: false
            referencedRelation: "submissions"
            referencedColumns: ["id"]
          },
        ]
      }
      intake_clarifications: {
        Row: {
          answer: string | null
          answered_at: string | null
          asked_by: string
          created_at: string
          draft_id: string
          draft_revision: number | null
          expires_at: string
          id: string
          opened_at: string | null
          question: string
          resolved_at: string | null
          resolved_by: string | null
          scope_fields: string[]
          status: string
          token_hash: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          answer?: string | null
          answered_at?: string | null
          asked_by: string
          created_at?: string
          draft_id: string
          draft_revision?: number | null
          expires_at: string
          id?: string
          opened_at?: string | null
          question: string
          resolved_at?: string | null
          resolved_by?: string | null
          scope_fields?: string[]
          status?: string
          token_hash: string
          updated_at?: string
        }
        Update: {
          answer?: string | null
          answered_at?: string | null
          asked_by?: string
          created_at?: string
          draft_id?: string
          draft_revision?: number | null
          expires_at?: string
          id?: string
          opened_at?: string | null
          question?: string
          resolved_at?: string | null
          resolved_by?: string | null
          scope_fields?: string[]
          status?: string
          token_hash?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "intake_clarifications_draft_id_fkey"
            columns: ["draft_id"]
            isOneToOne: false
            referencedRelation: "intake_drafts"
            referencedColumns: ["id"]
          },
        ]
      }
      intake_draft_tokens: {
        Row: {
          bestaetigt_am: string | null
          bestaetigt_email: string | null
          created_at: string
          created_by: string | null
          draft_id: string
          expires_at: string
          id: string
          last_used_at: string | null
          note: string | null
          origin: string
          recipient_email: string | null
          recipient_name: string | null
          revoked_at: string | null
          rolle: string
          token_hash: string
          use_count: number
          zurueckgegeben_am: string | null
        }
        ComputedFields: never
        Insert: {
          bestaetigt_am?: string | null
          bestaetigt_email?: string | null
          created_at?: string
          created_by?: string | null
          draft_id: string
          expires_at?: string
          id?: string
          last_used_at?: string | null
          note?: string | null
          origin?: string
          recipient_email?: string | null
          recipient_name?: string | null
          revoked_at?: string | null
          rolle?: string
          token_hash: string
          use_count?: number
          zurueckgegeben_am?: string | null
        }
        Update: {
          bestaetigt_am?: string | null
          bestaetigt_email?: string | null
          created_at?: string
          created_by?: string | null
          draft_id?: string
          expires_at?: string
          id?: string
          last_used_at?: string | null
          note?: string | null
          origin?: string
          recipient_email?: string | null
          recipient_name?: string | null
          revoked_at?: string | null
          rolle?: string
          token_hash?: string
          use_count?: number
          zurueckgegeben_am?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "intake_draft_tokens_draft_id_fkey"
            columns: ["draft_id"]
            isOneToOne: false
            referencedRelation: "intake_drafts"
            referencedColumns: ["id"]
          },
        ]
      }
      intake_drafts: {
        Row: {
          abbruch_grund: string | null
          abbruch_grund_at: string | null
          accepted_at: string | null
          accepted_by: string | null
          admin_note: string | null
          anonymous_id: string | null
          answers: Json | null
          billing_email: string | null
          built: Json | null
          capture_state: string
          client_user_id: string | null
          commercial_state: string
          company_checked_at: string | null
          company_city: string | null
          company_cleared_at: string | null
          company_cleared_by: string | null
          company_country: string
          company_domain: string | null
          company_industry: string | null
          company_legal_name: string | null
          company_name: string | null
          company_postal_code: string | null
          company_registration_number: string | null
          company_size: string | null
          company_state: string
          company_street: string | null
          company_vat_id: string | null
          company_website: string | null
          completeness: number
          contact_email: string | null
          contact_name: string | null
          contact_phone: string | null
          contact_role: string | null
          contract_type: string
          created_at: string
          dyn: Json | null
          estimate_basis_cents: number | null
          flexibility: Json | null
          freelance: Json | null
          herkunft: string | null
          herkunft_von: string | null
          id: string
          identity_state: string
          intake_payload: Json | null
          ip_hash: string | null
          is_freemail: boolean
          job_id: string | null
          language: string | null
          last_activity_at: string
          link_id: string | null
          match_confidence: string | null
          matched_client_user_id: string | null
          matched_organization_id: string | null
          matched_outreach_company_id: string | null
          organization_id: string | null
          owner_user_id: string | null
          package_selected_at: string | null
          ph_kennung: string | null
          purge_after: string
          quelle: string | null
          rejected_at: string | null
          rejected_by: string | null
          rejection_reason: string | null
          reminder_sent_at: string | null
          reveal_setup: Json | null
          review_state: string
          selected_package_key: string | null
          selected_package_version: number | null
          skill_requirements: Json | null
          submitted_at: string | null
          title: string | null
          updated_at: string
          user_agent: string | null
          abbrecher_ist: boolean | null
          abbrecher_kontakt: Json | null
          nutzung_aufnahme_quelle: string | null
          nutzung_aufnahme_schritt: string | null
          nutzung_aufnahme_test: boolean | null
        }
        ComputedFields:
          | "abbrecher_ist"
          | "abbrecher_kontakt"
          | "nutzung_aufnahme_quelle"
          | "nutzung_aufnahme_schritt"
          | "nutzung_aufnahme_test"
        Insert: {
          abbruch_grund?: string | null
          abbruch_grund_at?: string | null
          accepted_at?: string | null
          accepted_by?: string | null
          admin_note?: string | null
          anonymous_id?: string | null
          answers?: Json | null
          billing_email?: string | null
          built?: Json | null
          capture_state?: string
          client_user_id?: string | null
          commercial_state?: string
          company_checked_at?: string | null
          company_city?: string | null
          company_cleared_at?: string | null
          company_cleared_by?: string | null
          company_country?: string
          company_domain?: string | null
          company_industry?: string | null
          company_legal_name?: string | null
          company_name?: string | null
          company_postal_code?: string | null
          company_registration_number?: string | null
          company_size?: string | null
          company_state?: string
          company_street?: string | null
          company_vat_id?: string | null
          company_website?: string | null
          completeness?: number
          contact_email?: string | null
          contact_name?: string | null
          contact_phone?: string | null
          contact_role?: string | null
          contract_type?: string
          created_at?: string
          dyn?: Json | null
          estimate_basis_cents?: number | null
          flexibility?: Json | null
          freelance?: Json | null
          herkunft?: string | null
          herkunft_von?: string | null
          id?: string
          identity_state?: string
          intake_payload?: Json | null
          ip_hash?: string | null
          is_freemail?: boolean
          job_id?: string | null
          language?: string | null
          last_activity_at?: string
          link_id?: string | null
          match_confidence?: string | null
          matched_client_user_id?: string | null
          matched_organization_id?: string | null
          matched_outreach_company_id?: string | null
          organization_id?: string | null
          owner_user_id?: string | null
          package_selected_at?: string | null
          ph_kennung?: string | null
          purge_after?: string
          quelle?: string | null
          rejected_at?: string | null
          rejected_by?: string | null
          rejection_reason?: string | null
          reminder_sent_at?: string | null
          reveal_setup?: Json | null
          review_state?: string
          selected_package_key?: string | null
          selected_package_version?: number | null
          skill_requirements?: Json | null
          submitted_at?: string | null
          title?: string | null
          updated_at?: string
          user_agent?: string | null
        }
        Update: {
          abbruch_grund?: string | null
          abbruch_grund_at?: string | null
          accepted_at?: string | null
          accepted_by?: string | null
          admin_note?: string | null
          anonymous_id?: string | null
          answers?: Json | null
          billing_email?: string | null
          built?: Json | null
          capture_state?: string
          client_user_id?: string | null
          commercial_state?: string
          company_checked_at?: string | null
          company_city?: string | null
          company_cleared_at?: string | null
          company_cleared_by?: string | null
          company_country?: string
          company_domain?: string | null
          company_industry?: string | null
          company_legal_name?: string | null
          company_name?: string | null
          company_postal_code?: string | null
          company_registration_number?: string | null
          company_size?: string | null
          company_state?: string
          company_street?: string | null
          company_vat_id?: string | null
          company_website?: string | null
          completeness?: number
          contact_email?: string | null
          contact_name?: string | null
          contact_phone?: string | null
          contact_role?: string | null
          contract_type?: string
          created_at?: string
          dyn?: Json | null
          estimate_basis_cents?: number | null
          flexibility?: Json | null
          freelance?: Json | null
          herkunft?: string | null
          herkunft_von?: string | null
          id?: string
          identity_state?: string
          intake_payload?: Json | null
          ip_hash?: string | null
          is_freemail?: boolean
          job_id?: string | null
          language?: string | null
          last_activity_at?: string
          link_id?: string | null
          match_confidence?: string | null
          matched_client_user_id?: string | null
          matched_organization_id?: string | null
          matched_outreach_company_id?: string | null
          organization_id?: string | null
          owner_user_id?: string | null
          package_selected_at?: string | null
          ph_kennung?: string | null
          purge_after?: string
          quelle?: string | null
          rejected_at?: string | null
          rejected_by?: string | null
          rejection_reason?: string | null
          reminder_sent_at?: string | null
          reveal_setup?: Json | null
          review_state?: string
          selected_package_key?: string | null
          selected_package_version?: number | null
          skill_requirements?: Json | null
          submitted_at?: string | null
          title?: string | null
          updated_at?: string
          user_agent?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "intake_drafts_job_id_fkey"
            columns: ["job_id"]
            isOneToOne: false
            referencedRelation: "jobs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "intake_drafts_job_id_fkey"
            columns: ["job_id"]
            isOneToOne: false
            referencedRelation: "recruiter_jobs_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "intake_drafts_link_id_fkey"
            columns: ["link_id"]
            isOneToOne: false
            referencedRelation: "intake_link_funnel"
            referencedColumns: ["link_id"]
          },
          {
            foreignKeyName: "intake_drafts_link_id_fkey"
            columns: ["link_id"]
            isOneToOne: false
            referencedRelation: "intake_links"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "intake_drafts_matched_organization_id_fkey"
            columns: ["matched_organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "intake_drafts_matched_outreach_company_id_fkey"
            columns: ["matched_outreach_company_id"]
            isOneToOne: false
            referencedRelation: "outreach_companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "intake_drafts_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "intake_drafts_package_fkey"
            columns: ["selected_package_key", "selected_package_version"]
            isOneToOne: false
            referencedRelation: "commercial_packages"
            referencedColumns: ["package_key", "version"]
          },
          {
            foreignKeyName: "intake_drafts_package_fkey"
            columns: ["selected_package_key", "selected_package_version"]
            isOneToOne: false
            referencedRelation: "commercial_packages_public"
            referencedColumns: ["package_key", "version"]
          },
        ]
      }
      intake_email_verifications: {
        Row: {
          attempts: number
          code_hash: string
          consumed: boolean
          created_at: string
          draft_id: string
          email: string
          expires_at: string
          id: string
          ip_hash: string | null
          max_attempts: number
          token_id: string | null
          verified_at: string | null
        }
        ComputedFields: never
        Insert: {
          attempts?: number
          code_hash: string
          consumed?: boolean
          created_at?: string
          draft_id: string
          email: string
          expires_at?: string
          id?: string
          ip_hash?: string | null
          max_attempts?: number
          token_id?: string | null
          verified_at?: string | null
        }
        Update: {
          attempts?: number
          code_hash?: string
          consumed?: boolean
          created_at?: string
          draft_id?: string
          email?: string
          expires_at?: string
          id?: string
          ip_hash?: string | null
          max_attempts?: number
          token_id?: string | null
          verified_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "intake_email_verifications_draft_id_fkey"
            columns: ["draft_id"]
            isOneToOne: false
            referencedRelation: "intake_drafts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "intake_email_verifications_token_id_fkey"
            columns: ["token_id"]
            isOneToOne: false
            referencedRelation: "intake_draft_tokens"
            referencedColumns: ["id"]
          },
        ]
      }
      intake_followups: {
        Row: {
          art: string
          created_at: string
          draft_id: string
          id: string
          status: string | null
          text: string | null
          von: string | null
        }
        ComputedFields: never
        Insert: {
          art: string
          created_at?: string
          draft_id: string
          id?: string
          status?: string | null
          text?: string | null
          von?: string | null
        }
        Update: {
          art?: string
          created_at?: string
          draft_id?: string
          id?: string
          status?: string | null
          text?: string | null
          von?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "intake_followups_draft_id_fkey"
            columns: ["draft_id"]
            isOneToOne: false
            referencedRelation: "intake_drafts"
            referencedColumns: ["id"]
          },
        ]
      }
      intake_link_events: {
        Row: {
          actor_user_id: string | null
          anonymous_id: string | null
          draft_id: string | null
          event_type: string
          id: string
          ip_hash: string | null
          link_id: string | null
          meta: NonNullable<Json>
          occurred_at: string
          user_agent: string | null
        }
        ComputedFields: never
        Insert: {
          actor_user_id?: string | null
          anonymous_id?: string | null
          draft_id?: string | null
          event_type: string
          id?: string
          ip_hash?: string | null
          link_id?: string | null
          meta?: NonNullable<Json>
          occurred_at?: string
          user_agent?: string | null
        }
        Update: {
          actor_user_id?: string | null
          anonymous_id?: string | null
          draft_id?: string | null
          event_type?: string
          id?: string
          ip_hash?: string | null
          link_id?: string | null
          meta?: NonNullable<Json>
          occurred_at?: string
          user_agent?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "intake_link_events_draft_id_fkey"
            columns: ["draft_id"]
            isOneToOne: false
            referencedRelation: "intake_drafts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "intake_link_events_link_id_fkey"
            columns: ["link_id"]
            isOneToOne: false
            referencedRelation: "intake_link_funnel"
            referencedColumns: ["link_id"]
          },
          {
            foreignKeyName: "intake_link_events_link_id_fkey"
            columns: ["link_id"]
            isOneToOne: false
            referencedRelation: "intake_links"
            referencedColumns: ["id"]
          },
        ]
      }
      intake_links: {
        Row: {
          allow_freemail: boolean
          campaign_key: string | null
          created_at: string
          created_by: string
          expires_at: string | null
          fee_percentage: number | null
          id: string
          internal_note: string | null
          label: string
          language: string | null
          link_type: string
          max_uses: number | null
          organization_id: string | null
          outreach_company_id: string | null
          outreach_lead_id: string | null
          owner_user_id: string | null
          prefill: NonNullable<Json>
          recruiter_fee_percentage: number | null
          revoked_at: string | null
          revoked_by: string | null
          source: string | null
          suggested_package_key: string | null
          terms_template_id: string | null
          token_encrypted: string | null
          token_hash: string
          token_rotated_at: string | null
          token_rotated_by: string | null
          updated_at: string
          uses_count: number
        }
        ComputedFields: never
        Insert: {
          allow_freemail?: boolean
          campaign_key?: string | null
          created_at?: string
          created_by: string
          expires_at?: string | null
          fee_percentage?: number | null
          id?: string
          internal_note?: string | null
          label: string
          language?: string | null
          link_type: string
          max_uses?: number | null
          organization_id?: string | null
          outreach_company_id?: string | null
          outreach_lead_id?: string | null
          owner_user_id?: string | null
          prefill?: NonNullable<Json>
          recruiter_fee_percentage?: number | null
          revoked_at?: string | null
          revoked_by?: string | null
          source?: string | null
          suggested_package_key?: string | null
          terms_template_id?: string | null
          token_encrypted?: string | null
          token_hash: string
          token_rotated_at?: string | null
          token_rotated_by?: string | null
          updated_at?: string
          uses_count?: number
        }
        Update: {
          allow_freemail?: boolean
          campaign_key?: string | null
          created_at?: string
          created_by?: string
          expires_at?: string | null
          fee_percentage?: number | null
          id?: string
          internal_note?: string | null
          label?: string
          language?: string | null
          link_type?: string
          max_uses?: number | null
          organization_id?: string | null
          outreach_company_id?: string | null
          outreach_lead_id?: string | null
          owner_user_id?: string | null
          prefill?: NonNullable<Json>
          recruiter_fee_percentage?: number | null
          revoked_at?: string | null
          revoked_by?: string | null
          source?: string | null
          suggested_package_key?: string | null
          terms_template_id?: string | null
          token_encrypted?: string | null
          token_hash?: string
          token_rotated_at?: string | null
          token_rotated_by?: string | null
          updated_at?: string
          uses_count?: number
        }
        Relationships: [
          {
            foreignKeyName: "intake_links_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "intake_links_outreach_company_id_fkey"
            columns: ["outreach_company_id"]
            isOneToOne: false
            referencedRelation: "outreach_companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "intake_links_outreach_lead_id_fkey"
            columns: ["outreach_lead_id"]
            isOneToOne: false
            referencedRelation: "outreach_leads"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "intake_links_terms_template_id_fkey"
            columns: ["terms_template_id"]
            isOneToOne: false
            referencedRelation: "commercial_terms_templates"
            referencedColumns: ["id"]
          },
        ]
      }
      intake_rate_limits: {
        Row: {
          count: number
          key_hash: string
          scope: string
          window_start: string
        }
        ComputedFields: never
        Insert: {
          count?: number
          key_hash: string
          scope: string
          window_start: string
        }
        Update: {
          count?: number
          key_hash?: string
          scope?: string
          window_start?: string
        }
        Relationships: []
      }
      integration_mappings: {
        Row: {
          entity_type: string
          external_id: string
          id: string
          integration_id: string
          internal_id: string
          last_synced_at: string | null
          sync_status: string | null
        }
        ComputedFields: never
        Insert: {
          entity_type: string
          external_id: string
          id?: string
          integration_id: string
          internal_id: string
          last_synced_at?: string | null
          sync_status?: string | null
        }
        Update: {
          entity_type?: string
          external_id?: string
          id?: string
          integration_id?: string
          internal_id?: string
          last_synced_at?: string | null
          sync_status?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "integration_mappings_integration_id_fkey"
            columns: ["integration_id"]
            isOneToOne: false
            referencedRelation: "integrations"
            referencedColumns: ["id"]
          },
        ]
      }
      integration_sync_log: {
        Row: {
          completed_at: string | null
          direction: string
          errors: Json | null
          id: string
          integration_id: string
          records_created: number | null
          records_failed: number | null
          records_processed: number | null
          records_updated: number | null
          started_at: string | null
          status: string | null
          sync_type: string
        }
        ComputedFields: never
        Insert: {
          completed_at?: string | null
          direction: string
          errors?: Json | null
          id?: string
          integration_id: string
          records_created?: number | null
          records_failed?: number | null
          records_processed?: number | null
          records_updated?: number | null
          started_at?: string | null
          status?: string | null
          sync_type: string
        }
        Update: {
          completed_at?: string | null
          direction?: string
          errors?: Json | null
          id?: string
          integration_id?: string
          records_created?: number | null
          records_failed?: number | null
          records_processed?: number | null
          records_updated?: number | null
          started_at?: string | null
          status?: string | null
          sync_type?: string
        }
        Relationships: [
          {
            foreignKeyName: "integration_sync_log_integration_id_fkey"
            columns: ["integration_id"]
            isOneToOne: false
            referencedRelation: "integrations"
            referencedColumns: ["id"]
          },
        ]
      }
      integrations: {
        Row: {
          access_token_encrypted: string | null
          api_key_encrypted: string | null
          config: Json | null
          created_at: string | null
          error_message: string | null
          id: string
          last_synced_at: string | null
          organization_id: string
          provider: string
          refresh_token_encrypted: string | null
          status: string | null
          sync_candidates: boolean | null
          sync_interval_minutes: number | null
          sync_jobs: boolean | null
          sync_status: boolean | null
          token_expires_at: string | null
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          access_token_encrypted?: string | null
          api_key_encrypted?: string | null
          config?: Json | null
          created_at?: string | null
          error_message?: string | null
          id?: string
          last_synced_at?: string | null
          organization_id: string
          provider: string
          refresh_token_encrypted?: string | null
          status?: string | null
          sync_candidates?: boolean | null
          sync_interval_minutes?: number | null
          sync_jobs?: boolean | null
          sync_status?: boolean | null
          token_expires_at?: string | null
          updated_at?: string | null
        }
        Update: {
          access_token_encrypted?: string | null
          api_key_encrypted?: string | null
          config?: Json | null
          created_at?: string | null
          error_message?: string | null
          id?: string
          last_synced_at?: string | null
          organization_id?: string
          provider?: string
          refresh_token_encrypted?: string | null
          status?: string | null
          sync_candidates?: boolean | null
          sync_interval_minutes?: number | null
          sync_jobs?: boolean | null
          sync_status?: boolean | null
          token_expires_at?: string | null
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "integrations_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      interview_attendees: {
        Row: {
          created_at: string
          email: string
          function_key: string | null
          id: string
          interview_id: string
          invited_at: string | null
          is_decision_maker: boolean
          is_organizer: boolean
          kind: string
          name: string
          required: boolean
          response_status: string
          title: string | null
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          email: string
          function_key?: string | null
          id?: string
          interview_id: string
          invited_at?: string | null
          is_decision_maker?: boolean
          is_organizer?: boolean
          kind: string
          name: string
          required?: boolean
          response_status?: string
          title?: string | null
          user_id?: string | null
        }
        Update: {
          created_at?: string
          email?: string
          function_key?: string | null
          id?: string
          interview_id?: string
          invited_at?: string | null
          is_decision_maker?: boolean
          is_organizer?: boolean
          kind?: string
          name?: string
          required?: boolean
          response_status?: string
          title?: string | null
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "interview_attendees_interview_id_fkey"
            columns: ["interview_id"]
            isOneToOne: false
            referencedRelation: "client_interviews_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "interview_attendees_interview_id_fkey"
            columns: ["interview_id"]
            isOneToOne: false
            referencedRelation: "interviews"
            referencedColumns: ["id"]
          },
        ]
      }
      interview_checklist_progress: {
        Row: {
          checklist_item: string
          completed_at: string | null
          created_at: string
          id: string
          interview_id: string
          is_completed: boolean
          phase: string | null
          sort_order: number | null
        }
        ComputedFields: never
        Insert: {
          checklist_item: string
          completed_at?: string | null
          created_at?: string
          id?: string
          interview_id: string
          is_completed?: boolean
          phase?: string | null
          sort_order?: number | null
        }
        Update: {
          checklist_item?: string
          completed_at?: string | null
          created_at?: string
          id?: string
          interview_id?: string
          is_completed?: boolean
          phase?: string | null
          sort_order?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "interview_checklist_progress_interview_id_fkey"
            columns: ["interview_id"]
            isOneToOne: false
            referencedRelation: "client_interviews_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "interview_checklist_progress_interview_id_fkey"
            columns: ["interview_id"]
            isOneToOne: false
            referencedRelation: "interviews"
            referencedColumns: ["id"]
          },
        ]
      }
      interview_feedback: {
        Row: {
          communication: number | null
          cons: string[] | null
          created_at: string | null
          culture_fit: number | null
          evaluator_id: string
          id: string
          interview_id: string
          motivation: number | null
          notes: string | null
          overall_rating: number | null
          problem_solving: number | null
          pros: string[] | null
          recommendation: string | null
          technical_skills: number | null
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          communication?: number | null
          cons?: string[] | null
          created_at?: string | null
          culture_fit?: number | null
          evaluator_id: string
          id?: string
          interview_id: string
          motivation?: number | null
          notes?: string | null
          overall_rating?: number | null
          problem_solving?: number | null
          pros?: string[] | null
          recommendation?: string | null
          technical_skills?: number | null
          updated_at?: string | null
        }
        Update: {
          communication?: number | null
          cons?: string[] | null
          created_at?: string | null
          culture_fit?: number | null
          evaluator_id?: string
          id?: string
          interview_id?: string
          motivation?: number | null
          notes?: string | null
          overall_rating?: number | null
          problem_solving?: number | null
          pros?: string[] | null
          recommendation?: string | null
          technical_skills?: number | null
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "interview_feedback_interview_id_fkey"
            columns: ["interview_id"]
            isOneToOne: false
            referencedRelation: "client_interviews_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "interview_feedback_interview_id_fkey"
            columns: ["interview_id"]
            isOneToOne: false
            referencedRelation: "interviews"
            referencedColumns: ["id"]
          },
        ]
      }
      interview_intelligence: {
        Row: {
          ai_assessment: Json | null
          candidate_prep: Json | null
          candidate_summary: string | null
          company_insights: Json | null
          created_at: string | null
          hiring_recommendation: string | null
          id: string
          interview_feedback: Json | null
          interview_id: string
          interviewer_guide: Json | null
          recommendation_reasoning: string | null
          recruiter_next_steps: Json | null
          risk_assessment: Json | null
          submission_id: string
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          ai_assessment?: Json | null
          candidate_prep?: Json | null
          candidate_summary?: string | null
          company_insights?: Json | null
          created_at?: string | null
          hiring_recommendation?: string | null
          id?: string
          interview_feedback?: Json | null
          interview_id: string
          interviewer_guide?: Json | null
          recommendation_reasoning?: string | null
          recruiter_next_steps?: Json | null
          risk_assessment?: Json | null
          submission_id: string
          updated_at?: string | null
        }
        Update: {
          ai_assessment?: Json | null
          candidate_prep?: Json | null
          candidate_summary?: string | null
          company_insights?: Json | null
          created_at?: string | null
          hiring_recommendation?: string | null
          id?: string
          interview_feedback?: Json | null
          interview_id?: string
          interviewer_guide?: Json | null
          recommendation_reasoning?: string | null
          recruiter_next_steps?: Json | null
          risk_assessment?: Json | null
          submission_id?: string
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "interview_intelligence_interview_id_fkey"
            columns: ["interview_id"]
            isOneToOne: false
            referencedRelation: "client_interviews_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "interview_intelligence_interview_id_fkey"
            columns: ["interview_id"]
            isOneToOne: false
            referencedRelation: "interviews"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "interview_intelligence_submission_id_fkey"
            columns: ["submission_id"]
            isOneToOne: false
            referencedRelation: "candidate_rankings"
            referencedColumns: ["submission_id"]
          },
          {
            foreignKeyName: "interview_intelligence_submission_id_fkey"
            columns: ["submission_id"]
            isOneToOne: false
            referencedRelation: "client_candidate_education_view"
            referencedColumns: ["submission_id"]
          },
          {
            foreignKeyName: "interview_intelligence_submission_id_fkey"
            columns: ["submission_id"]
            isOneToOne: false
            referencedRelation: "client_candidate_experiences_view"
            referencedColumns: ["submission_id"]
          },
          {
            foreignKeyName: "interview_intelligence_submission_id_fkey"
            columns: ["submission_id"]
            isOneToOne: false
            referencedRelation: "client_candidate_interview_view"
            referencedColumns: ["submission_id"]
          },
          {
            foreignKeyName: "interview_intelligence_submission_id_fkey"
            columns: ["submission_id"]
            isOneToOne: false
            referencedRelation: "client_candidate_view"
            referencedColumns: ["submission_id"]
          },
          {
            foreignKeyName: "interview_intelligence_submission_id_fkey"
            columns: ["submission_id"]
            isOneToOne: false
            referencedRelation: "client_submissions_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "interview_intelligence_submission_id_fkey"
            columns: ["submission_id"]
            isOneToOne: false
            referencedRelation: "submissions"
            referencedColumns: ["id"]
          },
        ]
      }
      interview_invites: {
        Row: {
          created_at: string
          email: string
          id: string
          interview_id: string
          last_error: string | null
          last_method: string | null
          last_sent_at: string | null
          recipient_key: string
          sequence: number
          uid: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          email: string
          id?: string
          interview_id: string
          last_error?: string | null
          last_method?: string | null
          last_sent_at?: string | null
          recipient_key: string
          sequence?: number
          uid: string
        }
        Update: {
          created_at?: string
          email?: string
          id?: string
          interview_id?: string
          last_error?: string | null
          last_method?: string | null
          last_sent_at?: string | null
          recipient_key?: string
          sequence?: number
          uid?: string
        }
        Relationships: [
          {
            foreignKeyName: "interview_invites_interview_id_fkey"
            columns: ["interview_id"]
            isOneToOne: false
            referencedRelation: "client_interviews_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "interview_invites_interview_id_fkey"
            columns: ["interview_id"]
            isOneToOne: false
            referencedRelation: "interviews"
            referencedColumns: ["id"]
          },
        ]
      }
      interview_nachgespraeche: {
        Row: {
          angebot_fix_min: number | null
          angebot_punkte: string[]
          angebot_text: string | null
          ansprechpartner: string | null
          bauchgefuehl: string | null
          bedenken: string | null
          candidate_id: string | null
          created_at: string
          gehalt_besprochen: boolean | null
          gehalt_firma: number | null
          gehalt_kandidat: number | null
          id: string
          interview_id: string
          recruiter_id: string
          start_art: string | null
          start_datum: string | null
          submission_id: string | null
          updated_at: string
          verlauf: string | null
          will_weiter: string | null
          zusammenarbeit: string | null
        }
        ComputedFields: never
        Insert: {
          angebot_fix_min?: number | null
          angebot_punkte?: string[]
          angebot_text?: string | null
          ansprechpartner?: string | null
          bauchgefuehl?: string | null
          bedenken?: string | null
          candidate_id?: string | null
          created_at?: string
          gehalt_besprochen?: boolean | null
          gehalt_firma?: number | null
          gehalt_kandidat?: number | null
          id?: string
          interview_id: string
          recruiter_id?: string
          start_art?: string | null
          start_datum?: string | null
          submission_id?: string | null
          updated_at?: string
          verlauf?: string | null
          will_weiter?: string | null
          zusammenarbeit?: string | null
        }
        Update: {
          angebot_fix_min?: number | null
          angebot_punkte?: string[]
          angebot_text?: string | null
          ansprechpartner?: string | null
          bauchgefuehl?: string | null
          bedenken?: string | null
          candidate_id?: string | null
          created_at?: string
          gehalt_besprochen?: boolean | null
          gehalt_firma?: number | null
          gehalt_kandidat?: number | null
          id?: string
          interview_id?: string
          recruiter_id?: string
          start_art?: string | null
          start_datum?: string | null
          submission_id?: string | null
          updated_at?: string
          verlauf?: string | null
          will_weiter?: string | null
          zusammenarbeit?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "interview_nachgespraeche_candidate_id_fkey"
            columns: ["candidate_id"]
            isOneToOne: false
            referencedRelation: "candidate_job_overview"
            referencedColumns: ["candidate_id"]
          },
          {
            foreignKeyName: "interview_nachgespraeche_candidate_id_fkey"
            columns: ["candidate_id"]
            isOneToOne: false
            referencedRelation: "candidates"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "interview_nachgespraeche_candidate_id_fkey"
            columns: ["candidate_id"]
            isOneToOne: false
            referencedRelation: "client_interviews_view"
            referencedColumns: ["candidate_id"]
          },
          {
            foreignKeyName: "interview_nachgespraeche_candidate_id_fkey"
            columns: ["candidate_id"]
            isOneToOne: false
            referencedRelation: "client_offers_view"
            referencedColumns: ["candidate_id"]
          },
          {
            foreignKeyName: "interview_nachgespraeche_interview_id_fkey"
            columns: ["interview_id"]
            isOneToOne: false
            referencedRelation: "client_interviews_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "interview_nachgespraeche_interview_id_fkey"
            columns: ["interview_id"]
            isOneToOne: false
            referencedRelation: "interviews"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "interview_nachgespraeche_submission_id_fkey"
            columns: ["submission_id"]
            isOneToOne: false
            referencedRelation: "candidate_rankings"
            referencedColumns: ["submission_id"]
          },
          {
            foreignKeyName: "interview_nachgespraeche_submission_id_fkey"
            columns: ["submission_id"]
            isOneToOne: false
            referencedRelation: "client_candidate_education_view"
            referencedColumns: ["submission_id"]
          },
          {
            foreignKeyName: "interview_nachgespraeche_submission_id_fkey"
            columns: ["submission_id"]
            isOneToOne: false
            referencedRelation: "client_candidate_experiences_view"
            referencedColumns: ["submission_id"]
          },
          {
            foreignKeyName: "interview_nachgespraeche_submission_id_fkey"
            columns: ["submission_id"]
            isOneToOne: false
            referencedRelation: "client_candidate_interview_view"
            referencedColumns: ["submission_id"]
          },
          {
            foreignKeyName: "interview_nachgespraeche_submission_id_fkey"
            columns: ["submission_id"]
            isOneToOne: false
            referencedRelation: "client_candidate_view"
            referencedColumns: ["submission_id"]
          },
          {
            foreignKeyName: "interview_nachgespraeche_submission_id_fkey"
            columns: ["submission_id"]
            isOneToOne: false
            referencedRelation: "client_submissions_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "interview_nachgespraeche_submission_id_fkey"
            columns: ["submission_id"]
            isOneToOne: false
            referencedRelation: "submissions"
            referencedColumns: ["id"]
          },
        ]
      }
      interview_notes: {
        Row: {
          content: string
          created_at: string
          id: string
          interview_id: string
          is_pinned: boolean
          note_type: string
          timestamp_seconds: number | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          content: string
          created_at?: string
          id?: string
          interview_id: string
          is_pinned?: boolean
          note_type?: string
          timestamp_seconds?: number | null
          user_id: string
        }
        Update: {
          content?: string
          created_at?: string
          id?: string
          interview_id?: string
          is_pinned?: boolean
          note_type?: string
          timestamp_seconds?: number | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "interview_notes_interview_id_fkey"
            columns: ["interview_id"]
            isOneToOne: false
            referencedRelation: "client_interviews_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "interview_notes_interview_id_fkey"
            columns: ["interview_id"]
            isOneToOne: false
            referencedRelation: "interviews"
            referencedColumns: ["id"]
          },
        ]
      }
      interview_participants: {
        Row: {
          confirmed: boolean | null
          confirmed_at: string | null
          created_at: string | null
          feedback_submitted: boolean | null
          id: string
          interview_id: string
          notes: string | null
          role: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          confirmed?: boolean | null
          confirmed_at?: string | null
          created_at?: string | null
          feedback_submitted?: boolean | null
          id?: string
          interview_id: string
          notes?: string | null
          role?: string | null
          user_id: string
        }
        Update: {
          confirmed?: boolean | null
          confirmed_at?: string | null
          created_at?: string | null
          feedback_submitted?: boolean | null
          id?: string
          interview_id?: string
          notes?: string | null
          role?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "interview_participants_interview_id_fkey"
            columns: ["interview_id"]
            isOneToOne: false
            referencedRelation: "client_interviews_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "interview_participants_interview_id_fkey"
            columns: ["interview_id"]
            isOneToOne: false
            referencedRelation: "interviews"
            referencedColumns: ["id"]
          },
        ]
      }
      interview_phrase_learnings: {
        Row: {
          created_at: string
          family: string | null
          id: string
          label: string
          phrase: string
          recruiter_id: string
          side: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          family?: string | null
          id?: string
          label: string
          phrase: string
          recruiter_id?: string
          side: string
        }
        Update: {
          created_at?: string
          family?: string | null
          id?: string
          label?: string
          phrase?: string
          recruiter_id?: string
          side?: string
        }
        Relationships: []
      }
      interview_types: {
        Row: {
          agenda_template: string | null
          created_at: string | null
          default_duration: number | null
          description: string | null
          id: string
          is_system: boolean | null
          name: string
          organization_id: string | null
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          agenda_template?: string | null
          created_at?: string | null
          default_duration?: number | null
          description?: string | null
          id?: string
          is_system?: boolean | null
          name: string
          organization_id?: string | null
          updated_at?: string | null
        }
        Update: {
          agenda_template?: string | null
          created_at?: string | null
          default_duration?: number | null
          description?: string | null
          id?: string
          is_system?: boolean | null
          name?: string
          organization_id?: string | null
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "interview_types_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      interviews: {
        Row: {
          allow_alternative: boolean
          alternative_rules: Json | null
          calendar_event_id: string | null
          calendar_provider: string | null
          call_phone: string | null
          cancellation_reason: string | null
          cancelled_at: string | null
          cancelled_by: string | null
          candidate_confirmed: boolean | null
          candidate_confirmed_at: string | null
          candidate_message: string | null
          client_confirmed: boolean | null
          client_confirmed_at: string | null
          client_message: string | null
          client_token_expires_at: string | null
          client_token_hash: string | null
          consent_given_at: string | null
          counter_slots: Json | null
          created_at: string
          decline_reason: string | null
          duration_minutes: number | null
          feedback: string | null
          google_event_id: string | null
          google_meet_link: string | null
          guide: Json | null
          guide_generated_at: string | null
          id: string
          interview_type_id: string | null
          live_session_ended_at: string | null
          live_session_started_at: string | null
          location_note: string | null
          meeting_format: string | null
          meeting_link: string | null
          meeting_provider: string | null
          meeting_type: string | null
          no_show_by: string | null
          no_show_reported: boolean | null
          no_show_reported_at: string | null
          notes: string | null
          onsite_address: string | null
          onsite_contact_name: string | null
          onsite_contact_phone: string | null
          organizer_user_id: string | null
          outlook_event_id: string | null
          pending_opt_in: boolean | null
          proposed_slots: Json | null
          quick_scores: Json | null
          reminder_1h_sent: boolean | null
          reminder_24h_sent: boolean | null
          requested_by: string | null
          rescheduled_from: string | null
          reschedules_interview_id: string | null
          response_token: string | null
          response_token_expires_at: string | null
          response_token_hash: string | null
          round: number
          scheduled_at: string | null
          selected_slot_index: number | null
          selection_token: string | null
          status: string | null
          submission_id: string
          superseded_by: string | null
          teams_join_url: string | null
          teams_meeting_id: string | null
          updated_at: string
          zoom_meeting_id: string | null
        }
        ComputedFields: never
        Insert: {
          allow_alternative?: boolean
          alternative_rules?: Json | null
          calendar_event_id?: string | null
          calendar_provider?: string | null
          call_phone?: string | null
          cancellation_reason?: string | null
          cancelled_at?: string | null
          cancelled_by?: string | null
          candidate_confirmed?: boolean | null
          candidate_confirmed_at?: string | null
          candidate_message?: string | null
          client_confirmed?: boolean | null
          client_confirmed_at?: string | null
          client_message?: string | null
          client_token_expires_at?: string | null
          client_token_hash?: string | null
          consent_given_at?: string | null
          counter_slots?: Json | null
          created_at?: string
          decline_reason?: string | null
          duration_minutes?: number | null
          feedback?: string | null
          google_event_id?: string | null
          google_meet_link?: string | null
          guide?: Json | null
          guide_generated_at?: string | null
          id?: string
          interview_type_id?: string | null
          live_session_ended_at?: string | null
          live_session_started_at?: string | null
          location_note?: string | null
          meeting_format?: string | null
          meeting_link?: string | null
          meeting_provider?: string | null
          meeting_type?: string | null
          no_show_by?: string | null
          no_show_reported?: boolean | null
          no_show_reported_at?: string | null
          notes?: string | null
          onsite_address?: string | null
          onsite_contact_name?: string | null
          onsite_contact_phone?: string | null
          organizer_user_id?: string | null
          outlook_event_id?: string | null
          pending_opt_in?: boolean | null
          proposed_slots?: Json | null
          quick_scores?: Json | null
          reminder_1h_sent?: boolean | null
          reminder_24h_sent?: boolean | null
          requested_by?: string | null
          rescheduled_from?: string | null
          reschedules_interview_id?: string | null
          response_token?: string | null
          response_token_expires_at?: string | null
          response_token_hash?: string | null
          round?: number
          scheduled_at?: string | null
          selected_slot_index?: number | null
          selection_token?: string | null
          status?: string | null
          submission_id: string
          superseded_by?: string | null
          teams_join_url?: string | null
          teams_meeting_id?: string | null
          updated_at?: string
          zoom_meeting_id?: string | null
        }
        Update: {
          allow_alternative?: boolean
          alternative_rules?: Json | null
          calendar_event_id?: string | null
          calendar_provider?: string | null
          call_phone?: string | null
          cancellation_reason?: string | null
          cancelled_at?: string | null
          cancelled_by?: string | null
          candidate_confirmed?: boolean | null
          candidate_confirmed_at?: string | null
          candidate_message?: string | null
          client_confirmed?: boolean | null
          client_confirmed_at?: string | null
          client_message?: string | null
          client_token_expires_at?: string | null
          client_token_hash?: string | null
          consent_given_at?: string | null
          counter_slots?: Json | null
          created_at?: string
          decline_reason?: string | null
          duration_minutes?: number | null
          feedback?: string | null
          google_event_id?: string | null
          google_meet_link?: string | null
          guide?: Json | null
          guide_generated_at?: string | null
          id?: string
          interview_type_id?: string | null
          live_session_ended_at?: string | null
          live_session_started_at?: string | null
          location_note?: string | null
          meeting_format?: string | null
          meeting_link?: string | null
          meeting_provider?: string | null
          meeting_type?: string | null
          no_show_by?: string | null
          no_show_reported?: boolean | null
          no_show_reported_at?: string | null
          notes?: string | null
          onsite_address?: string | null
          onsite_contact_name?: string | null
          onsite_contact_phone?: string | null
          organizer_user_id?: string | null
          outlook_event_id?: string | null
          pending_opt_in?: boolean | null
          proposed_slots?: Json | null
          quick_scores?: Json | null
          reminder_1h_sent?: boolean | null
          reminder_24h_sent?: boolean | null
          requested_by?: string | null
          rescheduled_from?: string | null
          reschedules_interview_id?: string | null
          response_token?: string | null
          response_token_expires_at?: string | null
          response_token_hash?: string | null
          round?: number
          scheduled_at?: string | null
          selected_slot_index?: number | null
          selection_token?: string | null
          status?: string | null
          submission_id?: string
          superseded_by?: string | null
          teams_join_url?: string | null
          teams_meeting_id?: string | null
          updated_at?: string
          zoom_meeting_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "interviews_interview_type_id_fkey"
            columns: ["interview_type_id"]
            isOneToOne: false
            referencedRelation: "interview_types"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "interviews_rescheduled_from_fkey"
            columns: ["rescheduled_from"]
            isOneToOne: false
            referencedRelation: "client_interviews_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "interviews_rescheduled_from_fkey"
            columns: ["rescheduled_from"]
            isOneToOne: false
            referencedRelation: "interviews"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "interviews_reschedules_interview_id_fkey"
            columns: ["reschedules_interview_id"]
            isOneToOne: false
            referencedRelation: "client_interviews_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "interviews_reschedules_interview_id_fkey"
            columns: ["reschedules_interview_id"]
            isOneToOne: false
            referencedRelation: "interviews"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "interviews_submission_id_fkey"
            columns: ["submission_id"]
            isOneToOne: false
            referencedRelation: "candidate_rankings"
            referencedColumns: ["submission_id"]
          },
          {
            foreignKeyName: "interviews_submission_id_fkey"
            columns: ["submission_id"]
            isOneToOne: false
            referencedRelation: "client_candidate_education_view"
            referencedColumns: ["submission_id"]
          },
          {
            foreignKeyName: "interviews_submission_id_fkey"
            columns: ["submission_id"]
            isOneToOne: false
            referencedRelation: "client_candidate_experiences_view"
            referencedColumns: ["submission_id"]
          },
          {
            foreignKeyName: "interviews_submission_id_fkey"
            columns: ["submission_id"]
            isOneToOne: false
            referencedRelation: "client_candidate_interview_view"
            referencedColumns: ["submission_id"]
          },
          {
            foreignKeyName: "interviews_submission_id_fkey"
            columns: ["submission_id"]
            isOneToOne: false
            referencedRelation: "client_candidate_view"
            referencedColumns: ["submission_id"]
          },
          {
            foreignKeyName: "interviews_submission_id_fkey"
            columns: ["submission_id"]
            isOneToOne: false
            referencedRelation: "client_submissions_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "interviews_submission_id_fkey"
            columns: ["submission_id"]
            isOneToOne: false
            referencedRelation: "submissions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "interviews_superseded_by_fkey"
            columns: ["superseded_by"]
            isOneToOne: false
            referencedRelation: "client_interviews_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "interviews_superseded_by_fkey"
            columns: ["superseded_by"]
            isOneToOne: false
            referencedRelation: "interviews"
            referencedColumns: ["id"]
          },
        ]
      }
      invoice_payments: {
        Row: {
          amount_cents: number
          bank_transaction_id: string | null
          created_at: string
          created_by: string | null
          id: string
          invoice_id: string
          note: string | null
          paid_on: string
          source: string
        }
        ComputedFields: never
        Insert: {
          amount_cents: number
          bank_transaction_id?: string | null
          created_at?: string
          created_by?: string | null
          id?: string
          invoice_id: string
          note?: string | null
          paid_on: string
          source?: string
        }
        Update: {
          amount_cents?: number
          bank_transaction_id?: string | null
          created_at?: string
          created_by?: string | null
          id?: string
          invoice_id?: string
          note?: string | null
          paid_on?: string
          source?: string
        }
        Relationships: [
          {
            foreignKeyName: "invoice_payments_invoice_id_fkey"
            columns: ["invoice_id"]
            isOneToOne: false
            referencedRelation: "invoices"
            referencedColumns: ["id"]
          },
        ]
      }
      invoice_reminders: {
        Row: {
          created_at: string
          created_by: string | null
          fee_cents: number
          id: string
          interest_cents: number
          invoice_id: string
          level: number
          note: string | null
          open_cents: number | null
          pay_until: string | null
          sent_at: string | null
          sent_to: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          fee_cents?: number
          id?: string
          interest_cents?: number
          invoice_id: string
          level: number
          note?: string | null
          open_cents?: number | null
          pay_until?: string | null
          sent_at?: string | null
          sent_to?: string | null
        }
        Update: {
          created_at?: string
          created_by?: string | null
          fee_cents?: number
          id?: string
          interest_cents?: number
          invoice_id?: string
          level?: number
          note?: string | null
          open_cents?: number | null
          pay_until?: string | null
          sent_at?: string | null
          sent_to?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "invoice_reminders_invoice_id_fkey"
            columns: ["invoice_id"]
            isOneToOne: false
            referencedRelation: "invoices"
            referencedColumns: ["id"]
          },
        ]
      }
      invoices: {
        Row: {
          amount: number
          amount_cents: number | null
          cancel_reason: string | null
          cancelled_at: string | null
          cancelled_by_invoice_id: string | null
          client_id: string
          client_paid_reported_at: string | null
          client_paid_reported_by: string | null
          client_paid_reported_on: string | null
          corrects_invoice_id: string | null
          cost_center: string | null
          created_at: string
          currency: string | null
          due_date: string | null
          dunning_level: number
          id: string
          invoice_number: string
          invoice_type: string
          issued_at: string | null
          job_id: string | null
          lines: Json | null
          mandate_id: string | null
          paid_amount_cents: number | null
          paid_at: string | null
          payment_note: string | null
          payment_terms_days: number
          pdf_path: string | null
          pdf_url: string | null
          placement_id: string
          po_follows: boolean
          pricing_snapshot: Json | null
          purchase_order: string | null
          recipient: Json | null
          released_at: string | null
          released_by: string | null
          reminder_sent_at: string | null
          research_offer_id: string | null
          reverse_charge: boolean
          sent_at: string | null
          sent_to: string | null
          status: string | null
          stripe_invoice_id: string | null
          stripe_payment_intent_id: string | null
          submission_id: string | null
          tax_amount: number | null
          tax_amount_cents: number | null
          tax_case: string | null
          total_amount: number
          total_amount_cents: number | null
          updated_at: string
          vat_rate: number | null
        }
        ComputedFields: never
        Insert: {
          amount: number
          amount_cents?: number | null
          cancel_reason?: string | null
          cancelled_at?: string | null
          cancelled_by_invoice_id?: string | null
          client_id: string
          client_paid_reported_at?: string | null
          client_paid_reported_by?: string | null
          client_paid_reported_on?: string | null
          corrects_invoice_id?: string | null
          cost_center?: string | null
          created_at?: string
          currency?: string | null
          due_date?: string | null
          dunning_level?: number
          id?: string
          invoice_number: string
          invoice_type?: string
          issued_at?: string | null
          job_id?: string | null
          lines?: Json | null
          mandate_id?: string | null
          paid_amount_cents?: number | null
          paid_at?: string | null
          payment_note?: string | null
          payment_terms_days?: number
          pdf_path?: string | null
          pdf_url?: string | null
          placement_id: string
          po_follows?: boolean
          pricing_snapshot?: Json | null
          purchase_order?: string | null
          recipient?: Json | null
          released_at?: string | null
          released_by?: string | null
          reminder_sent_at?: string | null
          research_offer_id?: string | null
          reverse_charge?: boolean
          sent_at?: string | null
          sent_to?: string | null
          status?: string | null
          stripe_invoice_id?: string | null
          stripe_payment_intent_id?: string | null
          submission_id?: string | null
          tax_amount?: number | null
          tax_amount_cents?: number | null
          tax_case?: string | null
          total_amount: number
          total_amount_cents?: number | null
          updated_at?: string
          vat_rate?: number | null
        }
        Update: {
          amount?: number
          amount_cents?: number | null
          cancel_reason?: string | null
          cancelled_at?: string | null
          cancelled_by_invoice_id?: string | null
          client_id?: string
          client_paid_reported_at?: string | null
          client_paid_reported_by?: string | null
          client_paid_reported_on?: string | null
          corrects_invoice_id?: string | null
          cost_center?: string | null
          created_at?: string
          currency?: string | null
          due_date?: string | null
          dunning_level?: number
          id?: string
          invoice_number?: string
          invoice_type?: string
          issued_at?: string | null
          job_id?: string | null
          lines?: Json | null
          mandate_id?: string | null
          paid_amount_cents?: number | null
          paid_at?: string | null
          payment_note?: string | null
          payment_terms_days?: number
          pdf_path?: string | null
          pdf_url?: string | null
          placement_id?: string
          po_follows?: boolean
          pricing_snapshot?: Json | null
          purchase_order?: string | null
          recipient?: Json | null
          released_at?: string | null
          released_by?: string | null
          reminder_sent_at?: string | null
          research_offer_id?: string | null
          reverse_charge?: boolean
          sent_at?: string | null
          sent_to?: string | null
          status?: string | null
          stripe_invoice_id?: string | null
          stripe_payment_intent_id?: string | null
          submission_id?: string | null
          tax_amount?: number | null
          tax_amount_cents?: number | null
          tax_case?: string | null
          total_amount?: number
          total_amount_cents?: number | null
          updated_at?: string
          vat_rate?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "invoices_corrects_invoice_id_fkey"
            columns: ["corrects_invoice_id"]
            isOneToOne: false
            referencedRelation: "invoices"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "invoices_job_id_fkey"
            columns: ["job_id"]
            isOneToOne: false
            referencedRelation: "jobs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "invoices_job_id_fkey"
            columns: ["job_id"]
            isOneToOne: false
            referencedRelation: "recruiter_jobs_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "invoices_mandate_id_fkey"
            columns: ["mandate_id"]
            isOneToOne: false
            referencedRelation: "commercial_mandates"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "invoices_placement_id_fkey"
            columns: ["placement_id"]
            isOneToOne: false
            referencedRelation: "client_placements_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "invoices_placement_id_fkey"
            columns: ["placement_id"]
            isOneToOne: false
            referencedRelation: "placements"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "invoices_placement_id_fkey"
            columns: ["placement_id"]
            isOneToOne: false
            referencedRelation: "recruiter_placements_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "invoices_submission_id_fkey"
            columns: ["submission_id"]
            isOneToOne: false
            referencedRelation: "candidate_rankings"
            referencedColumns: ["submission_id"]
          },
          {
            foreignKeyName: "invoices_submission_id_fkey"
            columns: ["submission_id"]
            isOneToOne: false
            referencedRelation: "client_candidate_education_view"
            referencedColumns: ["submission_id"]
          },
          {
            foreignKeyName: "invoices_submission_id_fkey"
            columns: ["submission_id"]
            isOneToOne: false
            referencedRelation: "client_candidate_experiences_view"
            referencedColumns: ["submission_id"]
          },
          {
            foreignKeyName: "invoices_submission_id_fkey"
            columns: ["submission_id"]
            isOneToOne: false
            referencedRelation: "client_candidate_interview_view"
            referencedColumns: ["submission_id"]
          },
          {
            foreignKeyName: "invoices_submission_id_fkey"
            columns: ["submission_id"]
            isOneToOne: false
            referencedRelation: "client_candidate_view"
            referencedColumns: ["submission_id"]
          },
          {
            foreignKeyName: "invoices_submission_id_fkey"
            columns: ["submission_id"]
            isOneToOne: false
            referencedRelation: "client_submissions_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "invoices_submission_id_fkey"
            columns: ["submission_id"]
            isOneToOne: false
            referencedRelation: "submissions"
            referencedColumns: ["id"]
          },
        ]
      }
      job_collaborators: {
        Row: {
          added_by: string | null
          created_at: string
          id: string
          job_id: string
          role: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          added_by?: string | null
          created_at?: string
          id?: string
          job_id: string
          role?: string
          user_id: string
        }
        Update: {
          added_by?: string | null
          created_at?: string
          id?: string
          job_id?: string
          role?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "job_collaborators_job_id_fkey"
            columns: ["job_id"]
            isOneToOne: false
            referencedRelation: "jobs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "job_collaborators_job_id_fkey"
            columns: ["job_id"]
            isOneToOne: false
            referencedRelation: "recruiter_jobs_view"
            referencedColumns: ["id"]
          },
        ]
      }
      job_linkedin_posts: {
        Row: {
          deleted_at: string | null
          error: string | null
          format: string | null
          id: string
          job_id: string
          post_urn: string | null
          posted_at: string
          recruiter_id: string
          show_salary: boolean
          status: string
          template: string | null
          text: string
          visibility: string | null
        }
        ComputedFields: never
        Insert: {
          deleted_at?: string | null
          error?: string | null
          format?: string | null
          id?: string
          job_id: string
          post_urn?: string | null
          posted_at?: string
          recruiter_id: string
          show_salary?: boolean
          status: string
          template?: string | null
          text: string
          visibility?: string | null
        }
        Update: {
          deleted_at?: string | null
          error?: string | null
          format?: string | null
          id?: string
          job_id?: string
          post_urn?: string | null
          posted_at?: string
          recruiter_id?: string
          show_salary?: boolean
          status?: string
          template?: string | null
          text?: string
          visibility?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "job_linkedin_posts_job_id_fkey"
            columns: ["job_id"]
            isOneToOne: false
            referencedRelation: "jobs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "job_linkedin_posts_job_id_fkey"
            columns: ["job_id"]
            isOneToOne: false
            referencedRelation: "recruiter_jobs_view"
            referencedColumns: ["id"]
          },
        ]
      }
      job_recruiter_text_drafts: {
        Row: {
          content: NonNullable<Json>
          created_at: string
          created_by: string | null
          job_id: string
          pruefung: Json | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          content: NonNullable<Json>
          created_at?: string
          created_by?: string | null
          job_id: string
          pruefung?: Json | null
          updated_at?: string
        }
        Update: {
          content?: NonNullable<Json>
          created_at?: string
          created_by?: string | null
          job_id?: string
          pruefung?: Json | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "job_recruiter_text_drafts_job_id_fkey"
            columns: ["job_id"]
            isOneToOne: true
            referencedRelation: "jobs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "job_recruiter_text_drafts_job_id_fkey"
            columns: ["job_id"]
            isOneToOne: true
            referencedRelation: "recruiter_jobs_view"
            referencedColumns: ["id"]
          },
        ]
      }
      job_scorecards: {
        Row: {
          created_at: string | null
          criteria: Json | null
          description: string | null
          id: string
          is_default: boolean | null
          job_id: string
          name: string
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          criteria?: Json | null
          description?: string | null
          id?: string
          is_default?: boolean | null
          job_id: string
          name: string
          updated_at?: string | null
        }
        Update: {
          created_at?: string | null
          criteria?: Json | null
          description?: string | null
          id?: string
          is_default?: boolean | null
          job_id?: string
          name?: string
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "job_scorecards_job_id_fkey"
            columns: ["job_id"]
            isOneToOne: false
            referencedRelation: "jobs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "job_scorecards_job_id_fkey"
            columns: ["job_id"]
            isOneToOne: false
            referencedRelation: "recruiter_jobs_view"
            referencedColumns: ["id"]
          },
        ]
      }
      job_skill_requirements: {
        Row: {
          cluster_id: string | null
          created_at: string | null
          description: string | null
          id: string
          job_id: string
          min_proficiency: string | null
          min_years: number | null
          recency_required: number | null
          skill_name: string
          type: string
          updated_at: string | null
          weight: number | null
        }
        ComputedFields: never
        Insert: {
          cluster_id?: string | null
          created_at?: string | null
          description?: string | null
          id?: string
          job_id: string
          min_proficiency?: string | null
          min_years?: number | null
          recency_required?: number | null
          skill_name: string
          type: string
          updated_at?: string | null
          weight?: number | null
        }
        Update: {
          cluster_id?: string | null
          created_at?: string | null
          description?: string | null
          id?: string
          job_id?: string
          min_proficiency?: string | null
          min_years?: number | null
          recency_required?: number | null
          skill_name?: string
          type?: string
          updated_at?: string | null
          weight?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "job_skill_requirements_job_id_fkey"
            columns: ["job_id"]
            isOneToOne: false
            referencedRelation: "jobs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "job_skill_requirements_job_id_fkey"
            columns: ["job_id"]
            isOneToOne: false
            referencedRelation: "recruiter_jobs_view"
            referencedColumns: ["id"]
          },
        ]
      }
      jobs: {
        Row: {
          approved_at: string | null
          approved_by: string | null
          benefits: string[] | null
          bonus_structure: string | null
          briefing_notes: string | null
          callback_requested_at: string | null
          candidate_concerns: string[] | null
          candidate_concerns_answer: string | null
          candidates_dropped_reason: string | null
          candidates_in_pipeline: number | null
          career_example: string | null
          career_path: string | null
          client_approval_note: string | null
          client_approved_at: string | null
          client_approved_by: string | null
          client_id: string
          closed_at: string | null
          closed_hire_salary: number | null
          closed_hire_start: string | null
          closed_hire_submission_id: string | null
          closed_not_matchunt_confirmed: boolean | null
          closed_note: string | null
          closed_reason: string | null
          commute_flexibility: string | null
          company_culture: string | null
          company_headcount: number | null
          company_id: string | null
          company_name: string
          company_size_band: string | null
          confidential_search: boolean
          contract_creation_days: number | null
          contract_duration_months: number | null
          contract_limitation: string | null
          contract_sensitive_topics: string | null
          contract_sent_digitally: boolean | null
          contract_type: string | null
          cooperation_paused_at: string | null
          core_hours: string | null
          core_hours_detail: string | null
          created_at: string
          daily_routine: string | null
          day_rate_max: number | null
          day_rate_min: number | null
          deadline: string | null
          decision_makers: string[] | null
          department_structure: string | null
          description: string | null
          draft_state: Json | null
          embedding: string | null
          embedding_model: string | null
          embedding_updated_at: string | null
          employment_type: string | null
          experience_level: string | null
          experience_max: number | null
          experience_min: number | null
          extension_possible: boolean | null
          failure_profile: string | null
          fee_percentage: number | null
          formatted_content: Json | null
          funding_stage: string | null
          hard_kill_overrides: Json | null
          hiring_deadline: string | null
          hiring_urgency: string | null
          id: string
          industry: string | null
          industry_challenges: string | null
          industry_opportunities: string | null
          intake_briefing: string | null
          intake_completeness: number | null
          intake_draft_id: string | null
          intake_link_id: string | null
          intake_payload: Json | null
          interview_process: string | null
          job_summary: Json | null
          location: string | null
          mandate_id: string | null
          max_notice_period: string | null
          must_have_criteria: string[] | null
          must_haves: string[] | null
          negative_impact_if_unfilled: string | null
          nice_to_have_criteria: string[] | null
          nice_to_haves: string[] | null
          nogo_companies: string[] | null
          office_address: string | null
          office_lat: number | null
          office_lng: number | null
          onsite_days_required: number | null
          onsite_required: boolean | null
          organization_id: string | null
          overtime_policy: string | null
          owner_user_id: string | null
          pause_reason: string | null
          pause_reminder_sent_at: string | null
          pause_until: string | null
          paused_at: string | null
          position_advantages: string[] | null
          recruiter_fee_percentage: number | null
          rejected_at: string | null
          rejection_reason: string | null
          remote_days_flexible: boolean | null
          remote_policy: string | null
          remote_type: string | null
          reports_to: string | null
          required_certifications: string[] | null
          required_languages: Json | null
          requirements: string | null
          requirements_normalization_version: string | null
          requirements_normalized_at: string | null
          research_for_placement_id: string | null
          research_since: string | null
          reveal_envelope: Json | null
          reveal_trigger: string | null
          salary_flex: string | null
          salary_max: number | null
          salary_min: number | null
          salary_months: number | null
          screening_questions: Json | null
          search_difficulty: string | null
          skills: string[] | null
          source: string | null
          status: string | null
          submitted_at: string | null
          success_profile: string | null
          target_companies: string[] | null
          task_breakdown: Json | null
          task_focus: string | null
          team_size: number | null
          tech_environment: string[] | null
          time_tracking_method: string | null
          title: string
          trainable_skills: string[] | null
          unique_selling_points: string[] | null
          updated_at: string
          urgency: string | null
          utilization_days_per_week: number | null
          vacancy_reason: string | null
          visa_sponsorship: boolean | null
          works_council: boolean | null
          works_council_meeting_schedule: string | null
        }
        ComputedFields: never
        Insert: {
          approved_at?: string | null
          approved_by?: string | null
          benefits?: string[] | null
          bonus_structure?: string | null
          briefing_notes?: string | null
          callback_requested_at?: string | null
          candidate_concerns?: string[] | null
          candidate_concerns_answer?: string | null
          candidates_dropped_reason?: string | null
          candidates_in_pipeline?: number | null
          career_example?: string | null
          career_path?: string | null
          client_approval_note?: string | null
          client_approved_at?: string | null
          client_approved_by?: string | null
          client_id: string
          closed_at?: string | null
          closed_hire_salary?: number | null
          closed_hire_start?: string | null
          closed_hire_submission_id?: string | null
          closed_not_matchunt_confirmed?: boolean | null
          closed_note?: string | null
          closed_reason?: string | null
          commute_flexibility?: string | null
          company_culture?: string | null
          company_headcount?: number | null
          company_id?: string | null
          company_name: string
          company_size_band?: string | null
          confidential_search?: boolean
          contract_creation_days?: number | null
          contract_duration_months?: number | null
          contract_limitation?: string | null
          contract_sensitive_topics?: string | null
          contract_sent_digitally?: boolean | null
          contract_type?: string | null
          cooperation_paused_at?: string | null
          core_hours?: string | null
          core_hours_detail?: string | null
          created_at?: string
          daily_routine?: string | null
          day_rate_max?: number | null
          day_rate_min?: number | null
          deadline?: string | null
          decision_makers?: string[] | null
          department_structure?: string | null
          description?: string | null
          draft_state?: Json | null
          embedding?: string | null
          embedding_model?: string | null
          embedding_updated_at?: string | null
          employment_type?: string | null
          experience_level?: string | null
          experience_max?: number | null
          experience_min?: number | null
          extension_possible?: boolean | null
          failure_profile?: string | null
          fee_percentage?: number | null
          formatted_content?: Json | null
          funding_stage?: string | null
          hard_kill_overrides?: Json | null
          hiring_deadline?: string | null
          hiring_urgency?: string | null
          id?: string
          industry?: string | null
          industry_challenges?: string | null
          industry_opportunities?: string | null
          intake_briefing?: string | null
          intake_completeness?: number | null
          intake_draft_id?: string | null
          intake_link_id?: string | null
          intake_payload?: Json | null
          interview_process?: string | null
          job_summary?: Json | null
          location?: string | null
          mandate_id?: string | null
          max_notice_period?: string | null
          must_have_criteria?: string[] | null
          must_haves?: string[] | null
          negative_impact_if_unfilled?: string | null
          nice_to_have_criteria?: string[] | null
          nice_to_haves?: string[] | null
          nogo_companies?: string[] | null
          office_address?: string | null
          office_lat?: number | null
          office_lng?: number | null
          onsite_days_required?: number | null
          onsite_required?: boolean | null
          organization_id?: string | null
          overtime_policy?: string | null
          owner_user_id?: string | null
          pause_reason?: string | null
          pause_reminder_sent_at?: string | null
          pause_until?: string | null
          paused_at?: string | null
          position_advantages?: string[] | null
          recruiter_fee_percentage?: number | null
          rejected_at?: string | null
          rejection_reason?: string | null
          remote_days_flexible?: boolean | null
          remote_policy?: string | null
          remote_type?: string | null
          reports_to?: string | null
          required_certifications?: string[] | null
          required_languages?: Json | null
          requirements?: string | null
          requirements_normalization_version?: string | null
          requirements_normalized_at?: string | null
          research_for_placement_id?: string | null
          research_since?: string | null
          reveal_envelope?: Json | null
          reveal_trigger?: string | null
          salary_flex?: string | null
          salary_max?: number | null
          salary_min?: number | null
          salary_months?: number | null
          screening_questions?: Json | null
          search_difficulty?: string | null
          skills?: string[] | null
          source?: string | null
          status?: string | null
          submitted_at?: string | null
          success_profile?: string | null
          target_companies?: string[] | null
          task_breakdown?: Json | null
          task_focus?: string | null
          team_size?: number | null
          tech_environment?: string[] | null
          time_tracking_method?: string | null
          title: string
          trainable_skills?: string[] | null
          unique_selling_points?: string[] | null
          updated_at?: string
          urgency?: string | null
          utilization_days_per_week?: number | null
          vacancy_reason?: string | null
          visa_sponsorship?: boolean | null
          works_council?: boolean | null
          works_council_meeting_schedule?: string | null
        }
        Update: {
          approved_at?: string | null
          approved_by?: string | null
          benefits?: string[] | null
          bonus_structure?: string | null
          briefing_notes?: string | null
          callback_requested_at?: string | null
          candidate_concerns?: string[] | null
          candidate_concerns_answer?: string | null
          candidates_dropped_reason?: string | null
          candidates_in_pipeline?: number | null
          career_example?: string | null
          career_path?: string | null
          client_approval_note?: string | null
          client_approved_at?: string | null
          client_approved_by?: string | null
          client_id?: string
          closed_at?: string | null
          closed_hire_salary?: number | null
          closed_hire_start?: string | null
          closed_hire_submission_id?: string | null
          closed_not_matchunt_confirmed?: boolean | null
          closed_note?: string | null
          closed_reason?: string | null
          commute_flexibility?: string | null
          company_culture?: string | null
          company_headcount?: number | null
          company_id?: string | null
          company_name?: string
          company_size_band?: string | null
          confidential_search?: boolean
          contract_creation_days?: number | null
          contract_duration_months?: number | null
          contract_limitation?: string | null
          contract_sensitive_topics?: string | null
          contract_sent_digitally?: boolean | null
          contract_type?: string | null
          cooperation_paused_at?: string | null
          core_hours?: string | null
          core_hours_detail?: string | null
          created_at?: string
          daily_routine?: string | null
          day_rate_max?: number | null
          day_rate_min?: number | null
          deadline?: string | null
          decision_makers?: string[] | null
          department_structure?: string | null
          description?: string | null
          draft_state?: Json | null
          embedding?: string | null
          embedding_model?: string | null
          embedding_updated_at?: string | null
          employment_type?: string | null
          experience_level?: string | null
          experience_max?: number | null
          experience_min?: number | null
          extension_possible?: boolean | null
          failure_profile?: string | null
          fee_percentage?: number | null
          formatted_content?: Json | null
          funding_stage?: string | null
          hard_kill_overrides?: Json | null
          hiring_deadline?: string | null
          hiring_urgency?: string | null
          id?: string
          industry?: string | null
          industry_challenges?: string | null
          industry_opportunities?: string | null
          intake_briefing?: string | null
          intake_completeness?: number | null
          intake_draft_id?: string | null
          intake_link_id?: string | null
          intake_payload?: Json | null
          interview_process?: string | null
          job_summary?: Json | null
          location?: string | null
          mandate_id?: string | null
          max_notice_period?: string | null
          must_have_criteria?: string[] | null
          must_haves?: string[] | null
          negative_impact_if_unfilled?: string | null
          nice_to_have_criteria?: string[] | null
          nice_to_haves?: string[] | null
          nogo_companies?: string[] | null
          office_address?: string | null
          office_lat?: number | null
          office_lng?: number | null
          onsite_days_required?: number | null
          onsite_required?: boolean | null
          organization_id?: string | null
          overtime_policy?: string | null
          owner_user_id?: string | null
          pause_reason?: string | null
          pause_reminder_sent_at?: string | null
          pause_until?: string | null
          paused_at?: string | null
          position_advantages?: string[] | null
          recruiter_fee_percentage?: number | null
          rejected_at?: string | null
          rejection_reason?: string | null
          remote_days_flexible?: boolean | null
          remote_policy?: string | null
          remote_type?: string | null
          reports_to?: string | null
          required_certifications?: string[] | null
          required_languages?: Json | null
          requirements?: string | null
          requirements_normalization_version?: string | null
          requirements_normalized_at?: string | null
          research_for_placement_id?: string | null
          research_since?: string | null
          reveal_envelope?: Json | null
          reveal_trigger?: string | null
          salary_flex?: string | null
          salary_max?: number | null
          salary_min?: number | null
          salary_months?: number | null
          screening_questions?: Json | null
          search_difficulty?: string | null
          skills?: string[] | null
          source?: string | null
          status?: string | null
          submitted_at?: string | null
          success_profile?: string | null
          target_companies?: string[] | null
          task_breakdown?: Json | null
          task_focus?: string | null
          team_size?: number | null
          tech_environment?: string[] | null
          time_tracking_method?: string | null
          title?: string
          trainable_skills?: string[] | null
          unique_selling_points?: string[] | null
          updated_at?: string
          urgency?: string | null
          utilization_days_per_week?: number | null
          vacancy_reason?: string | null
          visa_sponsorship?: boolean | null
          works_council?: boolean | null
          works_council_meeting_schedule?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "jobs_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "client_companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "jobs_intake_draft_id_fkey"
            columns: ["intake_draft_id"]
            isOneToOne: false
            referencedRelation: "intake_drafts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "jobs_intake_link_id_fkey"
            columns: ["intake_link_id"]
            isOneToOne: false
            referencedRelation: "intake_link_funnel"
            referencedColumns: ["link_id"]
          },
          {
            foreignKeyName: "jobs_intake_link_id_fkey"
            columns: ["intake_link_id"]
            isOneToOne: false
            referencedRelation: "intake_links"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "jobs_mandate_id_fkey"
            columns: ["mandate_id"]
            isOneToOne: false
            referencedRelation: "commercial_mandates"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "jobs_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      ki_aufrufe: {
        Row: {
          anbieter: string | null
          created_at: string
          dauer_ms: number | null
          fehler: string | null
          id: number
          modell: string | null
          ok: boolean
          tokens_aus: number | null
          tokens_ein: number | null
          zweck: string
        }
        ComputedFields: never
        Insert: {
          anbieter?: string | null
          created_at?: string
          dauer_ms?: number | null
          fehler?: string | null
          id?: never
          modell?: string | null
          ok: boolean
          tokens_aus?: number | null
          tokens_ein?: number | null
          zweck: string
        }
        Update: {
          anbieter?: string | null
          created_at?: string
          dauer_ms?: number | null
          fehler?: string | null
          id?: never
          modell?: string | null
          ok?: boolean
          tokens_aus?: number | null
          tokens_ein?: number | null
          zweck?: string
        }
        Relationships: []
      }
      liga_awards: {
        Row: {
          active: boolean
          id: string
          image_url: string | null
          kind: string
          prize: string | null
          season_id: string
          sort: number
          title: string
          value_eur: number
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          id?: string
          image_url?: string | null
          kind: string
          prize?: string | null
          season_id: string
          sort?: number
          title: string
          value_eur?: number
        }
        Update: {
          active?: boolean
          id?: string
          image_url?: string | null
          kind?: string
          prize?: string | null
          season_id?: string
          sort?: number
          title?: string
          value_eur?: number
        }
        Relationships: [
          {
            foreignKeyName: "liga_awards_season_id_fkey"
            columns: ["season_id"]
            isOneToOne: false
            referencedRelation: "liga_seasons"
            referencedColumns: ["id"]
          },
        ]
      }
      liga_events: {
        Row: {
          corrected_at: string | null
          corrected_by: string | null
          corrected_points: number | null
          correction_reason: string | null
          created_at: string
          id: string
          job_id: string | null
          kind: string
          label: string | null
          occurred_at: string
          points: number
          recruiter_id: string
          season_id: string
          source_key: string
          submission_id: string | null
        }
        ComputedFields: never
        Insert: {
          corrected_at?: string | null
          corrected_by?: string | null
          corrected_points?: number | null
          correction_reason?: string | null
          created_at?: string
          id?: string
          job_id?: string | null
          kind: string
          label?: string | null
          occurred_at: string
          points: number
          recruiter_id: string
          season_id: string
          source_key: string
          submission_id?: string | null
        }
        Update: {
          corrected_at?: string | null
          corrected_by?: string | null
          corrected_points?: number | null
          correction_reason?: string | null
          created_at?: string
          id?: string
          job_id?: string | null
          kind?: string
          label?: string | null
          occurred_at?: string
          points?: number
          recruiter_id?: string
          season_id?: string
          source_key?: string
          submission_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "liga_events_season_id_fkey"
            columns: ["season_id"]
            isOneToOne: false
            referencedRelation: "liga_seasons"
            referencedColumns: ["id"]
          },
        ]
      }
      liga_exclusions: {
        Row: {
          created_at: string
          decided_by: string | null
          reason: string
          recruiter_id: string
          season_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          decided_by?: string | null
          reason: string
          recruiter_id: string
          season_id: string
        }
        Update: {
          created_at?: string
          decided_by?: string | null
          reason?: string
          recruiter_id?: string
          season_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "liga_exclusions_season_id_fkey"
            columns: ["season_id"]
            isOneToOne: false
            referencedRelation: "liga_seasons"
            referencedColumns: ["id"]
          },
        ]
      }
      liga_preferences: {
        Row: {
          award_seen_season: string | null
          recruiter_id: string
          show_name: boolean
          updated_at: string
          weekly_mail: boolean
        }
        ComputedFields: never
        Insert: {
          award_seen_season?: string | null
          recruiter_id: string
          show_name?: boolean
          updated_at?: string
          weekly_mail?: boolean
        }
        Update: {
          award_seen_season?: string | null
          recruiter_id?: string
          show_name?: boolean
          updated_at?: string
          weekly_mail?: boolean
        }
        Relationships: []
      }
      liga_results: {
        Row: {
          award_mailed_at: string | null
          awards: string[]
          created_at: string
          interviews: number
          participants: number
          placements: number
          points: number
          prize_done_at: string | null
          quote: number | null
          rank: number
          recruiter_id: string
          season_id: string
          submissions: number
        }
        ComputedFields: never
        Insert: {
          award_mailed_at?: string | null
          awards?: string[]
          created_at?: string
          interviews: number
          participants: number
          placements: number
          points: number
          prize_done_at?: string | null
          quote?: number | null
          rank: number
          recruiter_id: string
          season_id: string
          submissions: number
        }
        Update: {
          award_mailed_at?: string | null
          awards?: string[]
          created_at?: string
          interviews?: number
          participants?: number
          placements?: number
          points?: number
          prize_done_at?: string | null
          quote?: number | null
          rank?: number
          recruiter_id?: string
          season_id?: string
          submissions?: number
        }
        Relationships: [
          {
            foreignKeyName: "liga_results_season_id_fkey"
            columns: ["season_id"]
            isOneToOne: false
            referencedRelation: "liga_seasons"
            referencedColumns: ["id"]
          },
        ]
      }
      liga_seasons: {
        Row: {
          budget_eur: number | null
          closed_at: string | null
          closed_by: string | null
          computed_at: string | null
          created_at: string
          ends_on: string
          grace_days: number
          id: string
          label: string
          min_placements: number
          newcomer_months: number
          rules: NonNullable<Json>
          starts_on: string
          tax_checked_on: string | null
          top_n: number
          updated_at: string
          visible_from: string | null
        }
        ComputedFields: never
        Insert: {
          budget_eur?: number | null
          closed_at?: string | null
          closed_by?: string | null
          computed_at?: string | null
          created_at?: string
          ends_on: string
          grace_days?: number
          id?: string
          label: string
          min_placements?: number
          newcomer_months?: number
          rules?: NonNullable<Json>
          starts_on: string
          tax_checked_on?: string | null
          top_n?: number
          updated_at?: string
          visible_from?: string | null
        }
        Update: {
          budget_eur?: number | null
          closed_at?: string | null
          closed_by?: string | null
          computed_at?: string | null
          created_at?: string
          ends_on?: string
          grace_days?: number
          id?: string
          label?: string
          min_placements?: number
          newcomer_months?: number
          rules?: NonNullable<Json>
          starts_on?: string
          tax_checked_on?: string | null
          top_n?: number
          updated_at?: string
          visible_from?: string | null
        }
        Relationships: []
      }
      liga_snapshots: {
        Row: {
          points: number
          rank: number
          recruiter_id: string
          season_id: string
          taken_on: string
        }
        ComputedFields: never
        Insert: {
          points: number
          rank: number
          recruiter_id: string
          season_id: string
          taken_on: string
        }
        Update: {
          points?: number
          rank?: number
          recruiter_id?: string
          season_id?: string
          taken_on?: string
        }
        Relationships: [
          {
            foreignKeyName: "liga_snapshots_season_id_fkey"
            columns: ["season_id"]
            isOneToOne: false
            referencedRelation: "liga_seasons"
            referencedColumns: ["id"]
          },
        ]
      }
      linkedin_oauth_states: {
        Row: {
          created_at: string
          return_to: string | null
          state: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          return_to?: string | null
          state: string
          user_id: string
        }
        Update: {
          created_at?: string
          return_to?: string | null
          state?: string
          user_id?: string
        }
        Relationships: []
      }
      match_ai_judgements: {
        Row: {
          blended_score: number | null
          candidate_id: string
          created_at: string
          dimensions: NonNullable<Json>
          id: string
          input_hash: string
          job_id: string
          judge_model: string
          prompt_version: string
          red_flags: NonNullable<Json>
          summary: string | null
          v31_score: number | null
          weighted_score: number
        }
        ComputedFields: never
        Insert: {
          blended_score?: number | null
          candidate_id: string
          created_at?: string
          dimensions: NonNullable<Json>
          id?: string
          input_hash: string
          job_id: string
          judge_model: string
          prompt_version: string
          red_flags?: NonNullable<Json>
          summary?: string | null
          v31_score?: number | null
          weighted_score: number
        }
        Update: {
          blended_score?: number | null
          candidate_id?: string
          created_at?: string
          dimensions?: NonNullable<Json>
          id?: string
          input_hash?: string
          job_id?: string
          judge_model?: string
          prompt_version?: string
          red_flags?: NonNullable<Json>
          summary?: string | null
          v31_score?: number | null
          weighted_score?: number
        }
        Relationships: []
      }
      match_events: {
        Row: {
          actor_role: string | null
          candidate_id: string | null
          created_at: string
          event_type: string
          id: string
          is_synthetic: boolean
          job_id: string | null
          match_version: string | null
          model: string | null
          occurred_at: string
          payload: NonNullable<Json>
          prompt_version: string | null
          rank: number | null
          score: number | null
          submission_id: string | null
        }
        ComputedFields: never
        Insert: {
          actor_role?: string | null
          candidate_id?: string | null
          created_at?: string
          event_type: string
          id?: string
          is_synthetic?: boolean
          job_id?: string | null
          match_version?: string | null
          model?: string | null
          occurred_at?: string
          payload?: NonNullable<Json>
          prompt_version?: string | null
          rank?: number | null
          score?: number | null
          submission_id?: string | null
        }
        Update: {
          actor_role?: string | null
          candidate_id?: string | null
          created_at?: string
          event_type?: string
          id?: string
          is_synthetic?: boolean
          job_id?: string | null
          match_version?: string | null
          model?: string | null
          occurred_at?: string
          payload?: NonNullable<Json>
          prompt_version?: string | null
          rank?: number | null
          score?: number | null
          submission_id?: string | null
        }
        Relationships: []
      }
      match_outcomes: {
        Row: {
          actual_outcome: string | null
          candidate_id: string | null
          created_at: string | null
          days_to_outcome: number | null
          excluded: boolean | null
          gate_multiplier: number | null
          gate_results: Json | null
          id: string
          job_id: string | null
          kill_reason: string | null
          killed: boolean | null
          match_version: string
          must_have_coverage: number | null
          outcome_recorded_at: string | null
          outcome_stage: string | null
          policy_tier: string | null
          predicted_constraint_score: number | null
          predicted_deal_probability: number | null
          predicted_fit_score: number | null
          predicted_overall_score: number | null
          rejection_category: string | null
          rejection_reason: string | null
          submission_id: string | null
        }
        ComputedFields: never
        Insert: {
          actual_outcome?: string | null
          candidate_id?: string | null
          created_at?: string | null
          days_to_outcome?: number | null
          excluded?: boolean | null
          gate_multiplier?: number | null
          gate_results?: Json | null
          id?: string
          job_id?: string | null
          kill_reason?: string | null
          killed?: boolean | null
          match_version?: string
          must_have_coverage?: number | null
          outcome_recorded_at?: string | null
          outcome_stage?: string | null
          policy_tier?: string | null
          predicted_constraint_score?: number | null
          predicted_deal_probability?: number | null
          predicted_fit_score?: number | null
          predicted_overall_score?: number | null
          rejection_category?: string | null
          rejection_reason?: string | null
          submission_id?: string | null
        }
        Update: {
          actual_outcome?: string | null
          candidate_id?: string | null
          created_at?: string | null
          days_to_outcome?: number | null
          excluded?: boolean | null
          gate_multiplier?: number | null
          gate_results?: Json | null
          id?: string
          job_id?: string | null
          kill_reason?: string | null
          killed?: boolean | null
          match_version?: string
          must_have_coverage?: number | null
          outcome_recorded_at?: string | null
          outcome_stage?: string | null
          policy_tier?: string | null
          predicted_constraint_score?: number | null
          predicted_deal_probability?: number | null
          predicted_fit_score?: number | null
          predicted_overall_score?: number | null
          rejection_category?: string | null
          rejection_reason?: string | null
          submission_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "match_outcomes_candidate_id_fkey"
            columns: ["candidate_id"]
            isOneToOne: false
            referencedRelation: "candidate_job_overview"
            referencedColumns: ["candidate_id"]
          },
          {
            foreignKeyName: "match_outcomes_candidate_id_fkey"
            columns: ["candidate_id"]
            isOneToOne: false
            referencedRelation: "candidates"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "match_outcomes_candidate_id_fkey"
            columns: ["candidate_id"]
            isOneToOne: false
            referencedRelation: "client_interviews_view"
            referencedColumns: ["candidate_id"]
          },
          {
            foreignKeyName: "match_outcomes_candidate_id_fkey"
            columns: ["candidate_id"]
            isOneToOne: false
            referencedRelation: "client_offers_view"
            referencedColumns: ["candidate_id"]
          },
          {
            foreignKeyName: "match_outcomes_job_id_fkey"
            columns: ["job_id"]
            isOneToOne: false
            referencedRelation: "jobs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "match_outcomes_job_id_fkey"
            columns: ["job_id"]
            isOneToOne: false
            referencedRelation: "recruiter_jobs_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "match_outcomes_submission_id_fkey"
            columns: ["submission_id"]
            isOneToOne: false
            referencedRelation: "candidate_rankings"
            referencedColumns: ["submission_id"]
          },
          {
            foreignKeyName: "match_outcomes_submission_id_fkey"
            columns: ["submission_id"]
            isOneToOne: false
            referencedRelation: "client_candidate_education_view"
            referencedColumns: ["submission_id"]
          },
          {
            foreignKeyName: "match_outcomes_submission_id_fkey"
            columns: ["submission_id"]
            isOneToOne: false
            referencedRelation: "client_candidate_experiences_view"
            referencedColumns: ["submission_id"]
          },
          {
            foreignKeyName: "match_outcomes_submission_id_fkey"
            columns: ["submission_id"]
            isOneToOne: false
            referencedRelation: "client_candidate_interview_view"
            referencedColumns: ["submission_id"]
          },
          {
            foreignKeyName: "match_outcomes_submission_id_fkey"
            columns: ["submission_id"]
            isOneToOne: false
            referencedRelation: "client_candidate_view"
            referencedColumns: ["submission_id"]
          },
          {
            foreignKeyName: "match_outcomes_submission_id_fkey"
            columns: ["submission_id"]
            isOneToOne: false
            referencedRelation: "client_submissions_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "match_outcomes_submission_id_fkey"
            columns: ["submission_id"]
            isOneToOne: false
            referencedRelation: "submissions"
            referencedColumns: ["id"]
          },
        ]
      }
      match_recommendations: {
        Row: {
          action_recommendation: string
          candidate_id: string
          confidence: string | null
          created_at: string | null
          generated_at: string | null
          id: string
          job_id: string
          key_match_points: Json | null
          key_risks: Json | null
          match_score: number | null
          model_version: string | null
          negotiation_hints: Json | null
          recommendation_text: string
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          action_recommendation: string
          candidate_id: string
          confidence?: string | null
          created_at?: string | null
          generated_at?: string | null
          id?: string
          job_id: string
          key_match_points?: Json | null
          key_risks?: Json | null
          match_score?: number | null
          model_version?: string | null
          negotiation_hints?: Json | null
          recommendation_text: string
          updated_at?: string | null
        }
        Update: {
          action_recommendation?: string
          candidate_id?: string
          confidence?: string | null
          created_at?: string | null
          generated_at?: string | null
          id?: string
          job_id?: string
          key_match_points?: Json | null
          key_risks?: Json | null
          match_score?: number | null
          model_version?: string | null
          negotiation_hints?: Json | null
          recommendation_text?: string
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "match_recommendations_candidate_id_fkey"
            columns: ["candidate_id"]
            isOneToOne: false
            referencedRelation: "candidate_job_overview"
            referencedColumns: ["candidate_id"]
          },
          {
            foreignKeyName: "match_recommendations_candidate_id_fkey"
            columns: ["candidate_id"]
            isOneToOne: false
            referencedRelation: "candidates"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "match_recommendations_candidate_id_fkey"
            columns: ["candidate_id"]
            isOneToOne: false
            referencedRelation: "client_interviews_view"
            referencedColumns: ["candidate_id"]
          },
          {
            foreignKeyName: "match_recommendations_candidate_id_fkey"
            columns: ["candidate_id"]
            isOneToOne: false
            referencedRelation: "client_offers_view"
            referencedColumns: ["candidate_id"]
          },
          {
            foreignKeyName: "match_recommendations_job_id_fkey"
            columns: ["job_id"]
            isOneToOne: false
            referencedRelation: "jobs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "match_recommendations_job_id_fkey"
            columns: ["job_id"]
            isOneToOne: false
            referencedRelation: "recruiter_jobs_view"
            referencedColumns: ["id"]
          },
        ]
      }
      match_v41_overrides: {
        Row: {
          candidate_id: string
          created_at: string
          decision: string
          job_id: string
          reason: string | null
          recruiter_id: string
        }
        ComputedFields: never
        Insert: {
          candidate_id: string
          created_at?: string
          decision: string
          job_id: string
          reason?: string | null
          recruiter_id?: string
        }
        Update: {
          candidate_id?: string
          created_at?: string
          decision?: string
          job_id?: string
          reason?: string | null
          recruiter_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "match_v41_overrides_candidate_id_fkey"
            columns: ["candidate_id"]
            isOneToOne: false
            referencedRelation: "candidate_job_overview"
            referencedColumns: ["candidate_id"]
          },
          {
            foreignKeyName: "match_v41_overrides_candidate_id_fkey"
            columns: ["candidate_id"]
            isOneToOne: false
            referencedRelation: "candidates"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "match_v41_overrides_candidate_id_fkey"
            columns: ["candidate_id"]
            isOneToOne: false
            referencedRelation: "client_interviews_view"
            referencedColumns: ["candidate_id"]
          },
          {
            foreignKeyName: "match_v41_overrides_candidate_id_fkey"
            columns: ["candidate_id"]
            isOneToOne: false
            referencedRelation: "client_offers_view"
            referencedColumns: ["candidate_id"]
          },
          {
            foreignKeyName: "match_v41_overrides_job_id_fkey"
            columns: ["job_id"]
            isOneToOne: false
            referencedRelation: "jobs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "match_v41_overrides_job_id_fkey"
            columns: ["job_id"]
            isOneToOne: false
            referencedRelation: "recruiter_jobs_view"
            referencedColumns: ["id"]
          },
        ]
      }
      match_v41_profiles: {
        Row: {
          ai_ok: boolean
          entity_id: string
          entity_type: string
          input_hash: string
          model: string | null
          profile: NonNullable<Json>
          prompt_version: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          ai_ok?: boolean
          entity_id: string
          entity_type: string
          input_hash: string
          model?: string | null
          profile: NonNullable<Json>
          prompt_version: string
          updated_at?: string
        }
        Update: {
          ai_ok?: boolean
          entity_id?: string
          entity_type?: string
          input_hash?: string
          model?: string | null
          profile?: NonNullable<Json>
          prompt_version?: string
          updated_at?: string
        }
        Relationships: []
      }
      match_v41_results: {
        Row: {
          ai_judged: boolean
          candidate_id: string
          computed_at: string
          confidence: number
          input_hash: string
          job_id: string
          model: string | null
          prompt_version: string
          recruiter_id: string
          result: NonNullable<Json>
          sort_score: number
          tier: string
        }
        ComputedFields: never
        Insert: {
          ai_judged?: boolean
          candidate_id: string
          computed_at?: string
          confidence?: number
          input_hash: string
          job_id: string
          model?: string | null
          prompt_version: string
          recruiter_id: string
          result: NonNullable<Json>
          sort_score?: number
          tier: string
        }
        Update: {
          ai_judged?: boolean
          candidate_id?: string
          computed_at?: string
          confidence?: number
          input_hash?: string
          job_id?: string
          model?: string | null
          prompt_version?: string
          recruiter_id?: string
          result?: NonNullable<Json>
          sort_score?: number
          tier?: string
        }
        Relationships: [
          {
            foreignKeyName: "match_v41_results_candidate_id_fkey"
            columns: ["candidate_id"]
            isOneToOne: false
            referencedRelation: "candidate_job_overview"
            referencedColumns: ["candidate_id"]
          },
          {
            foreignKeyName: "match_v41_results_candidate_id_fkey"
            columns: ["candidate_id"]
            isOneToOne: false
            referencedRelation: "candidates"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "match_v41_results_candidate_id_fkey"
            columns: ["candidate_id"]
            isOneToOne: false
            referencedRelation: "client_interviews_view"
            referencedColumns: ["candidate_id"]
          },
          {
            foreignKeyName: "match_v41_results_candidate_id_fkey"
            columns: ["candidate_id"]
            isOneToOne: false
            referencedRelation: "client_offers_view"
            referencedColumns: ["candidate_id"]
          },
          {
            foreignKeyName: "match_v41_results_job_id_fkey"
            columns: ["job_id"]
            isOneToOne: false
            referencedRelation: "jobs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "match_v41_results_job_id_fkey"
            columns: ["job_id"]
            isOneToOne: false
            referencedRelation: "recruiter_jobs_view"
            referencedColumns: ["id"]
          },
        ]
      }
      matching_config: {
        Row: {
          active: boolean | null
          created_at: string | null
          dealbreaker_multipliers: Json | null
          description: string | null
          display_policies: Json | null
          gate_thresholds: NonNullable<Json>
          hard_kill_defaults: Json | null
          id: string
          name: string | null
          profile: string | null
          updated_at: string | null
          version: string
          weights: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          active?: boolean | null
          created_at?: string | null
          dealbreaker_multipliers?: Json | null
          description?: string | null
          display_policies?: Json | null
          gate_thresholds?: NonNullable<Json>
          hard_kill_defaults?: Json | null
          id?: string
          name?: string | null
          profile?: string | null
          updated_at?: string | null
          version: string
          weights?: NonNullable<Json>
        }
        Update: {
          active?: boolean | null
          created_at?: string | null
          dealbreaker_multipliers?: Json | null
          description?: string | null
          display_policies?: Json | null
          gate_thresholds?: NonNullable<Json>
          hard_kill_defaults?: Json | null
          id?: string
          name?: string | null
          profile?: string | null
          updated_at?: string | null
          version?: string
          weights?: NonNullable<Json>
        }
        Relationships: []
      }
      message_templates: {
        Row: {
          body: string
          channel: string
          created_at: string | null
          id: string
          is_active: boolean | null
          message_type: string
          name: string
          subject: string | null
          updated_at: string | null
          variables: Json | null
        }
        ComputedFields: never
        Insert: {
          body: string
          channel: string
          created_at?: string | null
          id?: string
          is_active?: boolean | null
          message_type: string
          name: string
          subject?: string | null
          updated_at?: string | null
          variables?: Json | null
        }
        Update: {
          body?: string
          channel?: string
          created_at?: string | null
          id?: string
          is_active?: boolean | null
          message_type?: string
          name?: string
          subject?: string | null
          updated_at?: string | null
          variables?: Json | null
        }
        Relationships: []
      }
      messages: {
        Row: {
          candidate_id: string | null
          content: string
          conversation_id: string
          created_at: string | null
          id: string
          is_read: boolean | null
          job_id: string | null
          recipient_id: string
          sender_id: string
        }
        ComputedFields: never
        Insert: {
          candidate_id?: string | null
          content: string
          conversation_id: string
          created_at?: string | null
          id?: string
          is_read?: boolean | null
          job_id?: string | null
          recipient_id: string
          sender_id: string
        }
        Update: {
          candidate_id?: string | null
          content?: string
          conversation_id?: string
          created_at?: string | null
          id?: string
          is_read?: boolean | null
          job_id?: string | null
          recipient_id?: string
          sender_id?: string
        }
        Relationships: []
      }
      ml_training_events: {
        Row: {
          candidate_id: string | null
          candidate_skills_snapshot: Json | null
          created_at: string | null
          days_to_outcome: number | null
          domain_match_at_event: string | null
          event_type: string
          final_outcome: string | null
          id: string
          job_id: string | null
          job_requirements_snapshot: Json | null
          match_score_at_event: number | null
          recruiter_id: string | null
          rejection_category: string | null
          salary_delta_at_event: number | null
          submission_id: string | null
        }
        ComputedFields: never
        Insert: {
          candidate_id?: string | null
          candidate_skills_snapshot?: Json | null
          created_at?: string | null
          days_to_outcome?: number | null
          domain_match_at_event?: string | null
          event_type: string
          final_outcome?: string | null
          id?: string
          job_id?: string | null
          job_requirements_snapshot?: Json | null
          match_score_at_event?: number | null
          recruiter_id?: string | null
          rejection_category?: string | null
          salary_delta_at_event?: number | null
          submission_id?: string | null
        }
        Update: {
          candidate_id?: string | null
          candidate_skills_snapshot?: Json | null
          created_at?: string | null
          days_to_outcome?: number | null
          domain_match_at_event?: string | null
          event_type?: string
          final_outcome?: string | null
          id?: string
          job_id?: string | null
          job_requirements_snapshot?: Json | null
          match_score_at_event?: number | null
          recruiter_id?: string | null
          rejection_category?: string | null
          salary_delta_at_event?: number | null
          submission_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "ml_training_events_candidate_id_fkey"
            columns: ["candidate_id"]
            isOneToOne: false
            referencedRelation: "candidate_job_overview"
            referencedColumns: ["candidate_id"]
          },
          {
            foreignKeyName: "ml_training_events_candidate_id_fkey"
            columns: ["candidate_id"]
            isOneToOne: false
            referencedRelation: "candidates"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ml_training_events_candidate_id_fkey"
            columns: ["candidate_id"]
            isOneToOne: false
            referencedRelation: "client_interviews_view"
            referencedColumns: ["candidate_id"]
          },
          {
            foreignKeyName: "ml_training_events_candidate_id_fkey"
            columns: ["candidate_id"]
            isOneToOne: false
            referencedRelation: "client_offers_view"
            referencedColumns: ["candidate_id"]
          },
          {
            foreignKeyName: "ml_training_events_job_id_fkey"
            columns: ["job_id"]
            isOneToOne: false
            referencedRelation: "jobs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ml_training_events_job_id_fkey"
            columns: ["job_id"]
            isOneToOne: false
            referencedRelation: "recruiter_jobs_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ml_training_events_submission_id_fkey"
            columns: ["submission_id"]
            isOneToOne: false
            referencedRelation: "candidate_rankings"
            referencedColumns: ["submission_id"]
          },
          {
            foreignKeyName: "ml_training_events_submission_id_fkey"
            columns: ["submission_id"]
            isOneToOne: false
            referencedRelation: "client_candidate_education_view"
            referencedColumns: ["submission_id"]
          },
          {
            foreignKeyName: "ml_training_events_submission_id_fkey"
            columns: ["submission_id"]
            isOneToOne: false
            referencedRelation: "client_candidate_experiences_view"
            referencedColumns: ["submission_id"]
          },
          {
            foreignKeyName: "ml_training_events_submission_id_fkey"
            columns: ["submission_id"]
            isOneToOne: false
            referencedRelation: "client_candidate_interview_view"
            referencedColumns: ["submission_id"]
          },
          {
            foreignKeyName: "ml_training_events_submission_id_fkey"
            columns: ["submission_id"]
            isOneToOne: false
            referencedRelation: "client_candidate_view"
            referencedColumns: ["submission_id"]
          },
          {
            foreignKeyName: "ml_training_events_submission_id_fkey"
            columns: ["submission_id"]
            isOneToOne: false
            referencedRelation: "client_submissions_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ml_training_events_submission_id_fkey"
            columns: ["submission_id"]
            isOneToOne: false
            referencedRelation: "submissions"
            referencedColumns: ["id"]
          },
        ]
      }
      notifications: {
        Row: {
          created_at: string | null
          id: string
          is_read: boolean | null
          message: string | null
          related_id: string | null
          related_type: string | null
          title: string
          type: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          id?: string
          is_read?: boolean | null
          message?: string | null
          related_id?: string | null
          related_type?: string | null
          title: string
          type: string
          user_id: string
        }
        Update: {
          created_at?: string | null
          id?: string
          is_read?: boolean | null
          message?: string | null
          related_id?: string | null
          related_type?: string | null
          title?: string
          type?: string
          user_id?: string
        }
        Relationships: []
      }
      nutzung_fehler_status: {
        Row: {
          fingerabdruck: string
          geaendert_am: string
          geaendert_von: string | null
          notiz: string | null
          status: string
        }
        ComputedFields: never
        Insert: {
          fingerabdruck: string
          geaendert_am?: string
          geaendert_von?: string | null
          notiz?: string | null
          status: string
        }
        Update: {
          fingerabdruck?: string
          geaendert_am?: string
          geaendert_von?: string | null
          notiz?: string | null
          status?: string
        }
        Relationships: []
      }
      nutzung_kampagnen_kosten: {
        Row: {
          betrag: number
          created_at: string
          id: string
          kampagne: string
          monat: string
          netz: string | null
          notiz: string | null
          von: string | null
        }
        ComputedFields: never
        Insert: {
          betrag: number
          created_at?: string
          id?: string
          kampagne: string
          monat: string
          netz?: string | null
          notiz?: string | null
          von?: string | null
        }
        Update: {
          betrag?: number
          created_at?: string
          id?: string
          kampagne?: string
          monat?: string
          netz?: string | null
          notiz?: string | null
          von?: string | null
        }
        Relationships: []
      }
      nutzung_notizen: {
        Row: {
          created_at: string
          datum: string
          id: string
          text: string
          von: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          datum: string
          id?: string
          text: string
          von?: string | null
        }
        Update: {
          created_at?: string
          datum?: string
          id?: string
          text?: string
          von?: string | null
        }
        Relationships: []
      }
      nutzung_schalter: {
        Row: {
          geaendert_am: string
          geaendert_von: string | null
          schluessel: string
          wert: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          geaendert_am?: string
          geaendert_von?: string | null
          schluessel: string
          wert?: NonNullable<Json>
        }
        Update: {
          geaendert_am?: string
          geaendert_von?: string | null
          schluessel?: string
          wert?: NonNullable<Json>
        }
        Relationships: []
      }
      nutzung_tests: {
        Row: {
          created_at: string
          ende: string | null
          fassungen: NonNullable<Json>
          flag: string
          id: string
          name: string
          notiz: string | null
          start: string | null
          status: string
          ziel: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          ende?: string | null
          fassungen?: NonNullable<Json>
          flag: string
          id?: string
          name: string
          notiz?: string | null
          start?: string | null
          status?: string
          ziel: string
        }
        Update: {
          created_at?: string
          ende?: string | null
          fassungen?: NonNullable<Json>
          flag?: string
          id?: string
          name?: string
          notiz?: string | null
          start?: string | null
          status?: string
          ziel?: string
        }
        Relationships: []
      }
      oauth_states: {
        Row: {
          code_verifier: string
          created_at: string | null
          expires_at: string
          id: string
          provider: string
          redirect_uri: string | null
          state: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          code_verifier: string
          created_at?: string | null
          expires_at: string
          id?: string
          provider: string
          redirect_uri?: string | null
          state: string
          user_id: string
        }
        Update: {
          code_verifier?: string
          created_at?: string | null
          expires_at?: string
          id?: string
          provider?: string
          redirect_uri?: string | null
          state?: string
          user_id?: string
        }
        Relationships: []
      }
      offer_candidate_links: {
        Row: {
          answered_at: string | null
          created_at: string
          expires_at: string
          id: string
          last_opened_at: string | null
          offer_id: string
          opened_at: string | null
          purpose: string
          revoked_at: string | null
          token_hash: string
        }
        ComputedFields: never
        Insert: {
          answered_at?: string | null
          created_at?: string
          expires_at: string
          id?: string
          last_opened_at?: string | null
          offer_id: string
          opened_at?: string | null
          purpose: string
          revoked_at?: string | null
          token_hash: string
        }
        Update: {
          answered_at?: string | null
          created_at?: string
          expires_at?: string
          id?: string
          last_opened_at?: string | null
          offer_id?: string
          opened_at?: string | null
          purpose?: string
          revoked_at?: string | null
          token_hash?: string
        }
        Relationships: [
          {
            foreignKeyName: "offer_candidate_links_offer_id_fkey"
            columns: ["offer_id"]
            isOneToOne: false
            referencedRelation: "client_offers_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "offer_candidate_links_offer_id_fkey"
            columns: ["offer_id"]
            isOneToOne: false
            referencedRelation: "offers"
            referencedColumns: ["id"]
          },
        ]
      }
      offer_events: {
        Row: {
          actor_id: string | null
          actor_type: string | null
          created_at: string | null
          details: Json | null
          event_type: string
          id: string
          offer_id: string
        }
        ComputedFields: never
        Insert: {
          actor_id?: string | null
          actor_type?: string | null
          created_at?: string | null
          details?: Json | null
          event_type: string
          id?: string
          offer_id: string
        }
        Update: {
          actor_id?: string | null
          actor_type?: string | null
          created_at?: string | null
          details?: Json | null
          event_type?: string
          id?: string
          offer_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "offer_events_offer_id_fkey"
            columns: ["offer_id"]
            isOneToOne: false
            referencedRelation: "client_offers_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "offer_events_offer_id_fkey"
            columns: ["offer_id"]
            isOneToOne: false
            referencedRelation: "offers"
            referencedColumns: ["id"]
          },
        ]
      }
      offer_recommendations: {
        Row: {
          created_at: string
          id: string
          intro: string | null
          items: NonNullable<Json>
          recruiter_id: string
          submission_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          intro?: string | null
          items?: NonNullable<Json>
          recruiter_id: string
          submission_id: string
        }
        Update: {
          created_at?: string
          id?: string
          intro?: string | null
          items?: NonNullable<Json>
          recruiter_id?: string
          submission_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "offer_recommendations_submission_id_fkey"
            columns: ["submission_id"]
            isOneToOne: false
            referencedRelation: "candidate_rankings"
            referencedColumns: ["submission_id"]
          },
          {
            foreignKeyName: "offer_recommendations_submission_id_fkey"
            columns: ["submission_id"]
            isOneToOne: false
            referencedRelation: "client_candidate_education_view"
            referencedColumns: ["submission_id"]
          },
          {
            foreignKeyName: "offer_recommendations_submission_id_fkey"
            columns: ["submission_id"]
            isOneToOne: false
            referencedRelation: "client_candidate_experiences_view"
            referencedColumns: ["submission_id"]
          },
          {
            foreignKeyName: "offer_recommendations_submission_id_fkey"
            columns: ["submission_id"]
            isOneToOne: false
            referencedRelation: "client_candidate_interview_view"
            referencedColumns: ["submission_id"]
          },
          {
            foreignKeyName: "offer_recommendations_submission_id_fkey"
            columns: ["submission_id"]
            isOneToOne: false
            referencedRelation: "client_candidate_view"
            referencedColumns: ["submission_id"]
          },
          {
            foreignKeyName: "offer_recommendations_submission_id_fkey"
            columns: ["submission_id"]
            isOneToOne: false
            referencedRelation: "client_submissions_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "offer_recommendations_submission_id_fkey"
            columns: ["submission_id"]
            isOneToOne: false
            referencedRelation: "submissions"
            referencedColumns: ["id"]
          },
        ]
      }
      offers: {
        Row: {
          accept_reported_at: string | null
          accept_reported_by: string | null
          access_token: string | null
          benefits: Json | null
          bonus_amount: number | null
          callback_done_at: string | null
          callback_requested_at: string | null
          callback_topic: string | null
          candidate_answered_at: string | null
          candidate_confirmed_at: string | null
          candidate_id: string
          candidate_mail_due_at: string | null
          candidate_mail_id: string | null
          candidate_mail_sent_at: string | null
          candidate_message: string | null
          candidate_reminder_due_at: string | null
          candidate_reminder_mail_id: string | null
          candidate_response: Json | null
          candidate_signature: string | null
          candidate_signed_at: string | null
          client_id: string
          client_signature: string | null
          client_signed_at: string | null
          contract_document_path: string | null
          contract_type: string | null
          counter_offer_at: string | null
          counter_offer_notes: string | null
          counter_offer_salary: number | null
          created_at: string | null
          created_by: string | null
          custom_terms: string | null
          decision_at: string | null
          equity_percentage: number | null
          expires_at: string | null
          extras: string[]
          id: string
          job_id: string
          location: string | null
          message_to_recruiter: string | null
          negotiation_rounds: number | null
          offer_document_url: string | null
          original_salary: number | null
          position_title: string
          previous_offer_id: string | null
          probation_months: number | null
          recruiter_id: string
          recruiter_talked_at: string | null
          rejection_reason: string | null
          remote_policy: string | null
          responded_at: string | null
          responded_by: string | null
          response_due: string | null
          salary_currency: string | null
          salary_offered: number
          sent_at: string | null
          start_date: string | null
          status: string | null
          submission_id: string
          updated_at: string | null
          variable_salary: number | null
          version: number
          viewed_at: string | null
          work_model: string | null
        }
        ComputedFields: never
        Insert: {
          accept_reported_at?: string | null
          accept_reported_by?: string | null
          access_token?: string | null
          benefits?: Json | null
          bonus_amount?: number | null
          callback_done_at?: string | null
          callback_requested_at?: string | null
          callback_topic?: string | null
          candidate_answered_at?: string | null
          candidate_confirmed_at?: string | null
          candidate_id: string
          candidate_mail_due_at?: string | null
          candidate_mail_id?: string | null
          candidate_mail_sent_at?: string | null
          candidate_message?: string | null
          candidate_reminder_due_at?: string | null
          candidate_reminder_mail_id?: string | null
          candidate_response?: Json | null
          candidate_signature?: string | null
          candidate_signed_at?: string | null
          client_id: string
          client_signature?: string | null
          client_signed_at?: string | null
          contract_document_path?: string | null
          contract_type?: string | null
          counter_offer_at?: string | null
          counter_offer_notes?: string | null
          counter_offer_salary?: number | null
          created_at?: string | null
          created_by?: string | null
          custom_terms?: string | null
          decision_at?: string | null
          equity_percentage?: number | null
          expires_at?: string | null
          extras?: string[]
          id?: string
          job_id: string
          location?: string | null
          message_to_recruiter?: string | null
          negotiation_rounds?: number | null
          offer_document_url?: string | null
          original_salary?: number | null
          position_title: string
          previous_offer_id?: string | null
          probation_months?: number | null
          recruiter_id: string
          recruiter_talked_at?: string | null
          rejection_reason?: string | null
          remote_policy?: string | null
          responded_at?: string | null
          responded_by?: string | null
          response_due?: string | null
          salary_currency?: string | null
          salary_offered: number
          sent_at?: string | null
          start_date?: string | null
          status?: string | null
          submission_id: string
          updated_at?: string | null
          variable_salary?: number | null
          version?: number
          viewed_at?: string | null
          work_model?: string | null
        }
        Update: {
          accept_reported_at?: string | null
          accept_reported_by?: string | null
          access_token?: string | null
          benefits?: Json | null
          bonus_amount?: number | null
          callback_done_at?: string | null
          callback_requested_at?: string | null
          callback_topic?: string | null
          candidate_answered_at?: string | null
          candidate_confirmed_at?: string | null
          candidate_id?: string
          candidate_mail_due_at?: string | null
          candidate_mail_id?: string | null
          candidate_mail_sent_at?: string | null
          candidate_message?: string | null
          candidate_reminder_due_at?: string | null
          candidate_reminder_mail_id?: string | null
          candidate_response?: Json | null
          candidate_signature?: string | null
          candidate_signed_at?: string | null
          client_id?: string
          client_signature?: string | null
          client_signed_at?: string | null
          contract_document_path?: string | null
          contract_type?: string | null
          counter_offer_at?: string | null
          counter_offer_notes?: string | null
          counter_offer_salary?: number | null
          created_at?: string | null
          created_by?: string | null
          custom_terms?: string | null
          decision_at?: string | null
          equity_percentage?: number | null
          expires_at?: string | null
          extras?: string[]
          id?: string
          job_id?: string
          location?: string | null
          message_to_recruiter?: string | null
          negotiation_rounds?: number | null
          offer_document_url?: string | null
          original_salary?: number | null
          position_title?: string
          previous_offer_id?: string | null
          probation_months?: number | null
          recruiter_id?: string
          recruiter_talked_at?: string | null
          rejection_reason?: string | null
          remote_policy?: string | null
          responded_at?: string | null
          responded_by?: string | null
          response_due?: string | null
          salary_currency?: string | null
          salary_offered?: number
          sent_at?: string | null
          start_date?: string | null
          status?: string | null
          submission_id?: string
          updated_at?: string | null
          variable_salary?: number | null
          version?: number
          viewed_at?: string | null
          work_model?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "offers_candidate_id_fkey"
            columns: ["candidate_id"]
            isOneToOne: false
            referencedRelation: "candidate_job_overview"
            referencedColumns: ["candidate_id"]
          },
          {
            foreignKeyName: "offers_candidate_id_fkey"
            columns: ["candidate_id"]
            isOneToOne: false
            referencedRelation: "candidates"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "offers_candidate_id_fkey"
            columns: ["candidate_id"]
            isOneToOne: false
            referencedRelation: "client_interviews_view"
            referencedColumns: ["candidate_id"]
          },
          {
            foreignKeyName: "offers_candidate_id_fkey"
            columns: ["candidate_id"]
            isOneToOne: false
            referencedRelation: "client_offers_view"
            referencedColumns: ["candidate_id"]
          },
          {
            foreignKeyName: "offers_job_id_fkey"
            columns: ["job_id"]
            isOneToOne: false
            referencedRelation: "jobs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "offers_job_id_fkey"
            columns: ["job_id"]
            isOneToOne: false
            referencedRelation: "recruiter_jobs_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "offers_previous_offer_id_fkey"
            columns: ["previous_offer_id"]
            isOneToOne: false
            referencedRelation: "client_offers_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "offers_previous_offer_id_fkey"
            columns: ["previous_offer_id"]
            isOneToOne: false
            referencedRelation: "offers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "offers_submission_id_fkey"
            columns: ["submission_id"]
            isOneToOne: false
            referencedRelation: "candidate_rankings"
            referencedColumns: ["submission_id"]
          },
          {
            foreignKeyName: "offers_submission_id_fkey"
            columns: ["submission_id"]
            isOneToOne: false
            referencedRelation: "client_candidate_education_view"
            referencedColumns: ["submission_id"]
          },
          {
            foreignKeyName: "offers_submission_id_fkey"
            columns: ["submission_id"]
            isOneToOne: false
            referencedRelation: "client_candidate_experiences_view"
            referencedColumns: ["submission_id"]
          },
          {
            foreignKeyName: "offers_submission_id_fkey"
            columns: ["submission_id"]
            isOneToOne: false
            referencedRelation: "client_candidate_interview_view"
            referencedColumns: ["submission_id"]
          },
          {
            foreignKeyName: "offers_submission_id_fkey"
            columns: ["submission_id"]
            isOneToOne: false
            referencedRelation: "client_candidate_view"
            referencedColumns: ["submission_id"]
          },
          {
            foreignKeyName: "offers_submission_id_fkey"
            columns: ["submission_id"]
            isOneToOne: false
            referencedRelation: "client_submissions_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "offers_submission_id_fkey"
            columns: ["submission_id"]
            isOneToOne: false
            referencedRelation: "submissions"
            referencedColumns: ["id"]
          },
        ]
      }
      organization_invites: {
        Row: {
          accepted_at: string | null
          created_at: string | null
          email: string
          expires_at: string
          id: string
          invited_by: string
          job_ids: string[]
          organization_id: string
          permissions: Json | null
          revoked_at: string | null
          role: string
          token: string | null
          token_hash: string | null
        }
        ComputedFields: never
        Insert: {
          accepted_at?: string | null
          created_at?: string | null
          email: string
          expires_at: string
          id?: string
          invited_by: string
          job_ids?: string[]
          organization_id: string
          permissions?: Json | null
          revoked_at?: string | null
          role: string
          token?: string | null
          token_hash?: string | null
        }
        Update: {
          accepted_at?: string | null
          created_at?: string | null
          email?: string
          expires_at?: string
          id?: string
          invited_by?: string
          job_ids?: string[]
          organization_id?: string
          permissions?: Json | null
          revoked_at?: string | null
          role?: string
          token?: string | null
          token_hash?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "organization_invites_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      organization_members: {
        Row: {
          created_at: string | null
          id: string
          invited_at: string | null
          invited_by: string | null
          joined_at: string | null
          organization_id: string
          permissions: Json | null
          role: string
          status: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          id?: string
          invited_at?: string | null
          invited_by?: string | null
          joined_at?: string | null
          organization_id: string
          permissions?: Json | null
          role: string
          status?: string | null
          user_id: string
        }
        Update: {
          created_at?: string | null
          id?: string
          invited_at?: string | null
          invited_by?: string | null
          joined_at?: string | null
          organization_id?: string
          permissions?: Json | null
          role?: string
          status?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "organization_members_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      organizations: {
        Row: {
          billing_email: string | null
          created_at: string | null
          id: string
          logo_url: string | null
          name: string
          owner_id: string
          primary_domain: string | null
          settings: Json | null
          stripe_customer_id: string | null
          type: string
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          billing_email?: string | null
          created_at?: string | null
          id?: string
          logo_url?: string | null
          name: string
          owner_id: string
          primary_domain?: string | null
          settings?: Json | null
          stripe_customer_id?: string | null
          type: string
          updated_at?: string | null
        }
        Update: {
          billing_email?: string | null
          created_at?: string | null
          id?: string
          logo_url?: string | null
          name?: string
          owner_id?: string
          primary_domain?: string | null
          settings?: Json | null
          stripe_customer_id?: string | null
          type?: string
          updated_at?: string | null
        }
        Relationships: []
      }
      outreach_campaigns: {
        Row: {
          allowed_cta: string | null
          audience_type: string | null
          created_at: string | null
          created_by: string | null
          cta_type: string | null
          daily_limit: number | null
          description: string | null
          domain_daily_limit: number | null
          fallbacks: Json | null
          forbidden_words: Json | null
          goal: string
          id: string
          is_active: boolean | null
          is_paused: boolean | null
          max_word_count: number | null
          max_words: number | null
          name: string
          sender_email: string
          sender_name: string
          sender_signature: string | null
          sequence_steps: Json | null
          stats: Json | null
          target_company_sizes: Json | null
          target_industries: Json | null
          target_regions: Json | null
          target_segment: string
          test_mode: boolean | null
          test_recipients: Json | null
          tonality: string | null
          total_hires: number | null
          total_meetings: number | null
          total_revenue: number | null
          updated_at: string | null
          value_proposition: string | null
          variable_whitelist: Json | null
        }
        ComputedFields: never
        Insert: {
          allowed_cta?: string | null
          audience_type?: string | null
          created_at?: string | null
          created_by?: string | null
          cta_type?: string | null
          daily_limit?: number | null
          description?: string | null
          domain_daily_limit?: number | null
          fallbacks?: Json | null
          forbidden_words?: Json | null
          goal?: string
          id?: string
          is_active?: boolean | null
          is_paused?: boolean | null
          max_word_count?: number | null
          max_words?: number | null
          name: string
          sender_email: string
          sender_name: string
          sender_signature?: string | null
          sequence_steps?: Json | null
          stats?: Json | null
          target_company_sizes?: Json | null
          target_industries?: Json | null
          target_regions?: Json | null
          target_segment?: string
          test_mode?: boolean | null
          test_recipients?: Json | null
          tonality?: string | null
          total_hires?: number | null
          total_meetings?: number | null
          total_revenue?: number | null
          updated_at?: string | null
          value_proposition?: string | null
          variable_whitelist?: Json | null
        }
        Update: {
          allowed_cta?: string | null
          audience_type?: string | null
          created_at?: string | null
          created_by?: string | null
          cta_type?: string | null
          daily_limit?: number | null
          description?: string | null
          domain_daily_limit?: number | null
          fallbacks?: Json | null
          forbidden_words?: Json | null
          goal?: string
          id?: string
          is_active?: boolean | null
          is_paused?: boolean | null
          max_word_count?: number | null
          max_words?: number | null
          name?: string
          sender_email?: string
          sender_name?: string
          sender_signature?: string | null
          sequence_steps?: Json | null
          stats?: Json | null
          target_company_sizes?: Json | null
          target_industries?: Json | null
          target_regions?: Json | null
          target_segment?: string
          test_mode?: boolean | null
          test_recipients?: Json | null
          tonality?: string | null
          total_hires?: number | null
          total_meetings?: number | null
          total_revenue?: number | null
          updated_at?: string | null
          value_proposition?: string | null
          variable_whitelist?: Json | null
        }
        Relationships: []
      }
      outreach_companies: {
        Row: {
          address: string | null
          awards: Json | null
          best_entry_point_id: string | null
          career_crawled_at: string | null
          career_page_status: string | null
          career_page_url: string | null
          city: string | null
          cloud_provider: string | null
          company_culture: Json | null
          company_notes: string | null
          company_updates: Json | null
          country: string | null
          crawl_sources: Json | null
          created_at: string | null
          description: string | null
          development_tools: Json | null
          domain: string
          employee_growth: string | null
          founded_year: number | null
          founding_year: number | null
          funding_stage: string | null
          funding_total: string | null
          glassdoor_score: number | null
          headcount: number | null
          hiring_activity: string | null
          id: string
          industry: string | null
          intelligence_score: number | null
          investors: Json | null
          key_executives: Json | null
          kununu_score: number | null
          last_activity_at: string | null
          last_enriched_at: string | null
          linkedin_followers: number | null
          linkedin_url: string | null
          live_jobs: Json | null
          live_jobs_count: number | null
          marketing_tools: Json | null
          name: string
          news_crawled_at: string | null
          outreach_status: string | null
          platform_fit: string[] | null
          priority_score: number | null
          recent_funding_date: string | null
          recent_news: Json | null
          remote_policy: string | null
          revenue_range: string | null
          revenue_trend: string | null
          social_linkedin: string | null
          social_twitter: string | null
          status: string | null
          technologies: Json | null
          updated_at: string | null
          warm_score: number | null
          website: string | null
        }
        ComputedFields: never
        Insert: {
          address?: string | null
          awards?: Json | null
          best_entry_point_id?: string | null
          career_crawled_at?: string | null
          career_page_status?: string | null
          career_page_url?: string | null
          city?: string | null
          cloud_provider?: string | null
          company_culture?: Json | null
          company_notes?: string | null
          company_updates?: Json | null
          country?: string | null
          crawl_sources?: Json | null
          created_at?: string | null
          description?: string | null
          development_tools?: Json | null
          domain: string
          employee_growth?: string | null
          founded_year?: number | null
          founding_year?: number | null
          funding_stage?: string | null
          funding_total?: string | null
          glassdoor_score?: number | null
          headcount?: number | null
          hiring_activity?: string | null
          id?: string
          industry?: string | null
          intelligence_score?: number | null
          investors?: Json | null
          key_executives?: Json | null
          kununu_score?: number | null
          last_activity_at?: string | null
          last_enriched_at?: string | null
          linkedin_followers?: number | null
          linkedin_url?: string | null
          live_jobs?: Json | null
          live_jobs_count?: number | null
          marketing_tools?: Json | null
          name: string
          news_crawled_at?: string | null
          outreach_status?: string | null
          platform_fit?: string[] | null
          priority_score?: number | null
          recent_funding_date?: string | null
          recent_news?: Json | null
          remote_policy?: string | null
          revenue_range?: string | null
          revenue_trend?: string | null
          social_linkedin?: string | null
          social_twitter?: string | null
          status?: string | null
          technologies?: Json | null
          updated_at?: string | null
          warm_score?: number | null
          website?: string | null
        }
        Update: {
          address?: string | null
          awards?: Json | null
          best_entry_point_id?: string | null
          career_crawled_at?: string | null
          career_page_status?: string | null
          career_page_url?: string | null
          city?: string | null
          cloud_provider?: string | null
          company_culture?: Json | null
          company_notes?: string | null
          company_updates?: Json | null
          country?: string | null
          crawl_sources?: Json | null
          created_at?: string | null
          description?: string | null
          development_tools?: Json | null
          domain?: string
          employee_growth?: string | null
          founded_year?: number | null
          founding_year?: number | null
          funding_stage?: string | null
          funding_total?: string | null
          glassdoor_score?: number | null
          headcount?: number | null
          hiring_activity?: string | null
          id?: string
          industry?: string | null
          intelligence_score?: number | null
          investors?: Json | null
          key_executives?: Json | null
          kununu_score?: number | null
          last_activity_at?: string | null
          last_enriched_at?: string | null
          linkedin_followers?: number | null
          linkedin_url?: string | null
          live_jobs?: Json | null
          live_jobs_count?: number | null
          marketing_tools?: Json | null
          name?: string
          news_crawled_at?: string | null
          outreach_status?: string | null
          platform_fit?: string[] | null
          priority_score?: number | null
          recent_funding_date?: string | null
          recent_news?: Json | null
          remote_policy?: string | null
          revenue_range?: string | null
          revenue_trend?: string | null
          social_linkedin?: string | null
          social_twitter?: string | null
          status?: string | null
          technologies?: Json | null
          updated_at?: string | null
          warm_score?: number | null
          website?: string | null
        }
        Relationships: []
      }
      outreach_conversations: {
        Row: {
          assigned_to: string | null
          created_at: string | null
          id: string
          intent: string | null
          last_message_at: string | null
          lead_id: string | null
          message_count: number | null
          sentiment: string | null
          status: string | null
          subject: string | null
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          assigned_to?: string | null
          created_at?: string | null
          id?: string
          intent?: string | null
          last_message_at?: string | null
          lead_id?: string | null
          message_count?: number | null
          sentiment?: string | null
          status?: string | null
          subject?: string | null
          updated_at?: string | null
        }
        Update: {
          assigned_to?: string | null
          created_at?: string | null
          id?: string
          intent?: string | null
          last_message_at?: string | null
          lead_id?: string | null
          message_count?: number | null
          sentiment?: string | null
          status?: string | null
          subject?: string | null
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "outreach_conversations_lead_id_fkey"
            columns: ["lead_id"]
            isOneToOne: false
            referencedRelation: "outreach_leads"
            referencedColumns: ["id"]
          },
        ]
      }
      outreach_emails: {
        Row: {
          ai_confidence: string | null
          attribution_notes: string | null
          body: string
          body_html: string | null
          call_booked_at: string | null
          campaign_id: string | null
          click_count: number | null
          clicked_at: string | null
          clicked_links: Json | null
          confidence_level: string | null
          converted_at: string | null
          created_at: string | null
          generation_prompt: string | null
          hire_completed_at: string | null
          id: string
          job_created_at: string | null
          lead_id: string | null
          meeting_booked_at: string | null
          open_count: number | null
          opened_at: string | null
          personalization_used: Json | null
          recipient_role: string | null
          replied_at: string | null
          reply_intent: string | null
          reply_sentiment: string | null
          resend_id: string | null
          revenue_amount: number | null
          revenue_attributed: number | null
          review_notes: string | null
          reviewed_at: string | null
          reviewed_by: string | null
          risk_flags: Json | null
          scheduled_for: string | null
          sent_at: string | null
          sequence_step: number | null
          status: string | null
          subject: string
          trigger_confidence: string | null
          trigger_problem: string | null
          trigger_secondary: string | null
          trigger_type: string | null
          updated_at: string | null
          used_variables: Json | null
        }
        ComputedFields: never
        Insert: {
          ai_confidence?: string | null
          attribution_notes?: string | null
          body: string
          body_html?: string | null
          call_booked_at?: string | null
          campaign_id?: string | null
          click_count?: number | null
          clicked_at?: string | null
          clicked_links?: Json | null
          confidence_level?: string | null
          converted_at?: string | null
          created_at?: string | null
          generation_prompt?: string | null
          hire_completed_at?: string | null
          id?: string
          job_created_at?: string | null
          lead_id?: string | null
          meeting_booked_at?: string | null
          open_count?: number | null
          opened_at?: string | null
          personalization_used?: Json | null
          recipient_role?: string | null
          replied_at?: string | null
          reply_intent?: string | null
          reply_sentiment?: string | null
          resend_id?: string | null
          revenue_amount?: number | null
          revenue_attributed?: number | null
          review_notes?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          risk_flags?: Json | null
          scheduled_for?: string | null
          sent_at?: string | null
          sequence_step?: number | null
          status?: string | null
          subject: string
          trigger_confidence?: string | null
          trigger_problem?: string | null
          trigger_secondary?: string | null
          trigger_type?: string | null
          updated_at?: string | null
          used_variables?: Json | null
        }
        Update: {
          ai_confidence?: string | null
          attribution_notes?: string | null
          body?: string
          body_html?: string | null
          call_booked_at?: string | null
          campaign_id?: string | null
          click_count?: number | null
          clicked_at?: string | null
          clicked_links?: Json | null
          confidence_level?: string | null
          converted_at?: string | null
          created_at?: string | null
          generation_prompt?: string | null
          hire_completed_at?: string | null
          id?: string
          job_created_at?: string | null
          lead_id?: string | null
          meeting_booked_at?: string | null
          open_count?: number | null
          opened_at?: string | null
          personalization_used?: Json | null
          recipient_role?: string | null
          replied_at?: string | null
          reply_intent?: string | null
          reply_sentiment?: string | null
          resend_id?: string | null
          revenue_amount?: number | null
          revenue_attributed?: number | null
          review_notes?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          risk_flags?: Json | null
          scheduled_for?: string | null
          sent_at?: string | null
          sequence_step?: number | null
          status?: string | null
          subject?: string
          trigger_confidence?: string | null
          trigger_problem?: string | null
          trigger_secondary?: string | null
          trigger_type?: string | null
          updated_at?: string | null
          used_variables?: Json | null
        }
        Relationships: [
          {
            foreignKeyName: "outreach_emails_campaign_id_fkey"
            columns: ["campaign_id"]
            isOneToOne: false
            referencedRelation: "outreach_campaigns"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "outreach_emails_lead_id_fkey"
            columns: ["lead_id"]
            isOneToOne: false
            referencedRelation: "outreach_leads"
            referencedColumns: ["id"]
          },
        ]
      }
      outreach_import_jobs: {
        Row: {
          column_mapping: Json | null
          completed_at: string | null
          created_at: string | null
          created_by: string | null
          duplicate_rows: number | null
          error_log: Json | null
          failed_rows: number | null
          file_url: string | null
          filename: string
          id: string
          processed_rows: number | null
          status: string | null
          successful_rows: number | null
          total_rows: number | null
        }
        ComputedFields: never
        Insert: {
          column_mapping?: Json | null
          completed_at?: string | null
          created_at?: string | null
          created_by?: string | null
          duplicate_rows?: number | null
          error_log?: Json | null
          failed_rows?: number | null
          file_url?: string | null
          filename: string
          id?: string
          processed_rows?: number | null
          status?: string | null
          successful_rows?: number | null
          total_rows?: number | null
        }
        Update: {
          column_mapping?: Json | null
          completed_at?: string | null
          created_at?: string | null
          created_by?: string | null
          duplicate_rows?: number | null
          error_log?: Json | null
          failed_rows?: number | null
          file_url?: string | null
          filename?: string
          id?: string
          processed_rows?: number | null
          status?: string | null
          successful_rows?: number | null
          total_rows?: number | null
        }
        Relationships: []
      }
      outreach_leads: {
        Row: {
          career_crawled_at: string | null
          career_page_status: string | null
          career_page_url: string | null
          city: string | null
          company_address_line: string | null
          company_alias: string | null
          company_city: string | null
          company_country: string | null
          company_description: string | null
          company_domain: string | null
          company_financials: string | null
          company_founded_year: number | null
          company_headcount: number | null
          company_id: string | null
          company_industries: Json | null
          company_linkedin_url: string | null
          company_name: string
          company_size: string | null
          company_state: string | null
          company_technologies: Json | null
          company_type: string | null
          company_website: string | null
          company_zip: string | null
          contact_email: string
          contact_linkedin: string | null
          contact_name: string
          contact_outreach_status: string | null
          contact_phone: string | null
          contact_role: string | null
          converted_at: string | null
          country: string | null
          created_at: string | null
          created_by: string | null
          current_ats: string | null
          custom_attributes: Json | null
          decision_level: string | null
          department: string | null
          direct_phone: string | null
          duplicate_of: string | null
          education: string | null
          email_quality: string | null
          email_validated: boolean | null
          email_validation_status: string | null
          email_verification_status: string | null
          engagement_score: number | null
          first_name: string | null
          founding_year: number | null
          functional_area: string | null
          hiring_activity: string | null
          hiring_signals: Json | null
          hiring_volume: string | null
          hq_address_line: string | null
          hq_city: string | null
          hq_country: string | null
          hq_name: string | null
          hq_state: string | null
          hq_zip: string | null
          id: string
          industry: string | null
          is_primary_contact: boolean | null
          is_suppressed: boolean | null
          job_change_data: Json | null
          language: string | null
          last_contacted_at: string | null
          last_name: string | null
          last_replied_at: string | null
          lead_source: string | null
          list_name: string | null
          live_jobs: Json | null
          live_jobs_count: number | null
          location_move_data: Json | null
          mobile_phone: string | null
          notes: string | null
          office_phone: string | null
          open_positions_estimate: number | null
          outreach_status: string | null
          personal_linkedin_url: string | null
          priority: string | null
          profile_id: string | null
          recruiting_challenges: Json | null
          region: string | null
          revenue_range: string | null
          score: number | null
          segment: string
          seniority: string | null
          sid: string | null
          status: string | null
          suppression_reason: string | null
          tags: Json | null
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          career_crawled_at?: string | null
          career_page_status?: string | null
          career_page_url?: string | null
          city?: string | null
          company_address_line?: string | null
          company_alias?: string | null
          company_city?: string | null
          company_country?: string | null
          company_description?: string | null
          company_domain?: string | null
          company_financials?: string | null
          company_founded_year?: number | null
          company_headcount?: number | null
          company_id?: string | null
          company_industries?: Json | null
          company_linkedin_url?: string | null
          company_name: string
          company_size?: string | null
          company_state?: string | null
          company_technologies?: Json | null
          company_type?: string | null
          company_website?: string | null
          company_zip?: string | null
          contact_email: string
          contact_linkedin?: string | null
          contact_name: string
          contact_outreach_status?: string | null
          contact_phone?: string | null
          contact_role?: string | null
          converted_at?: string | null
          country?: string | null
          created_at?: string | null
          created_by?: string | null
          current_ats?: string | null
          custom_attributes?: Json | null
          decision_level?: string | null
          department?: string | null
          direct_phone?: string | null
          duplicate_of?: string | null
          education?: string | null
          email_quality?: string | null
          email_validated?: boolean | null
          email_validation_status?: string | null
          email_verification_status?: string | null
          engagement_score?: number | null
          first_name?: string | null
          founding_year?: number | null
          functional_area?: string | null
          hiring_activity?: string | null
          hiring_signals?: Json | null
          hiring_volume?: string | null
          hq_address_line?: string | null
          hq_city?: string | null
          hq_country?: string | null
          hq_name?: string | null
          hq_state?: string | null
          hq_zip?: string | null
          id?: string
          industry?: string | null
          is_primary_contact?: boolean | null
          is_suppressed?: boolean | null
          job_change_data?: Json | null
          language?: string | null
          last_contacted_at?: string | null
          last_name?: string | null
          last_replied_at?: string | null
          lead_source?: string | null
          list_name?: string | null
          live_jobs?: Json | null
          live_jobs_count?: number | null
          location_move_data?: Json | null
          mobile_phone?: string | null
          notes?: string | null
          office_phone?: string | null
          open_positions_estimate?: number | null
          outreach_status?: string | null
          personal_linkedin_url?: string | null
          priority?: string | null
          profile_id?: string | null
          recruiting_challenges?: Json | null
          region?: string | null
          revenue_range?: string | null
          score?: number | null
          segment?: string
          seniority?: string | null
          sid?: string | null
          status?: string | null
          suppression_reason?: string | null
          tags?: Json | null
          updated_at?: string | null
        }
        Update: {
          career_crawled_at?: string | null
          career_page_status?: string | null
          career_page_url?: string | null
          city?: string | null
          company_address_line?: string | null
          company_alias?: string | null
          company_city?: string | null
          company_country?: string | null
          company_description?: string | null
          company_domain?: string | null
          company_financials?: string | null
          company_founded_year?: number | null
          company_headcount?: number | null
          company_id?: string | null
          company_industries?: Json | null
          company_linkedin_url?: string | null
          company_name?: string
          company_size?: string | null
          company_state?: string | null
          company_technologies?: Json | null
          company_type?: string | null
          company_website?: string | null
          company_zip?: string | null
          contact_email?: string
          contact_linkedin?: string | null
          contact_name?: string
          contact_outreach_status?: string | null
          contact_phone?: string | null
          contact_role?: string | null
          converted_at?: string | null
          country?: string | null
          created_at?: string | null
          created_by?: string | null
          current_ats?: string | null
          custom_attributes?: Json | null
          decision_level?: string | null
          department?: string | null
          direct_phone?: string | null
          duplicate_of?: string | null
          education?: string | null
          email_quality?: string | null
          email_validated?: boolean | null
          email_validation_status?: string | null
          email_verification_status?: string | null
          engagement_score?: number | null
          first_name?: string | null
          founding_year?: number | null
          functional_area?: string | null
          hiring_activity?: string | null
          hiring_signals?: Json | null
          hiring_volume?: string | null
          hq_address_line?: string | null
          hq_city?: string | null
          hq_country?: string | null
          hq_name?: string | null
          hq_state?: string | null
          hq_zip?: string | null
          id?: string
          industry?: string | null
          is_primary_contact?: boolean | null
          is_suppressed?: boolean | null
          job_change_data?: Json | null
          language?: string | null
          last_contacted_at?: string | null
          last_name?: string | null
          last_replied_at?: string | null
          lead_source?: string | null
          list_name?: string | null
          live_jobs?: Json | null
          live_jobs_count?: number | null
          location_move_data?: Json | null
          mobile_phone?: string | null
          notes?: string | null
          office_phone?: string | null
          open_positions_estimate?: number | null
          outreach_status?: string | null
          personal_linkedin_url?: string | null
          priority?: string | null
          profile_id?: string | null
          recruiting_challenges?: Json | null
          region?: string | null
          revenue_range?: string | null
          score?: number | null
          segment?: string
          seniority?: string | null
          sid?: string | null
          status?: string | null
          suppression_reason?: string | null
          tags?: Json | null
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "outreach_leads_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "outreach_companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "outreach_leads_duplicate_of_fkey"
            columns: ["duplicate_of"]
            isOneToOne: false
            referencedRelation: "outreach_leads"
            referencedColumns: ["id"]
          },
        ]
      }
      outreach_messages: {
        Row: {
          ai_summary: string | null
          body: string
          body_html: string | null
          conversation_id: string | null
          created_at: string | null
          direction: string
          email_id: string | null
          from_email: string | null
          from_name: string | null
          id: string
          intent: string | null
          is_read: boolean | null
          is_starred: boolean | null
          received_at: string | null
          sentiment: string | null
          subject: string | null
          suggested_action: string | null
        }
        ComputedFields: never
        Insert: {
          ai_summary?: string | null
          body: string
          body_html?: string | null
          conversation_id?: string | null
          created_at?: string | null
          direction?: string
          email_id?: string | null
          from_email?: string | null
          from_name?: string | null
          id?: string
          intent?: string | null
          is_read?: boolean | null
          is_starred?: boolean | null
          received_at?: string | null
          sentiment?: string | null
          subject?: string | null
          suggested_action?: string | null
        }
        Update: {
          ai_summary?: string | null
          body?: string
          body_html?: string | null
          conversation_id?: string | null
          created_at?: string | null
          direction?: string
          email_id?: string | null
          from_email?: string | null
          from_name?: string | null
          id?: string
          intent?: string | null
          is_read?: boolean | null
          is_starred?: boolean | null
          received_at?: string | null
          sentiment?: string | null
          subject?: string | null
          suggested_action?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "outreach_messages_conversation_id_fkey"
            columns: ["conversation_id"]
            isOneToOne: false
            referencedRelation: "outreach_conversations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "outreach_messages_email_id_fkey"
            columns: ["email_id"]
            isOneToOne: false
            referencedRelation: "outreach_emails"
            referencedColumns: ["id"]
          },
        ]
      }
      outreach_rate_limits: {
        Row: {
          created_at: string | null
          current_count: number | null
          id: string
          limit_type: string
          max_count: number
          reset_at: string | null
          sender_email: string
          target_domain: string | null
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          current_count?: number | null
          id?: string
          limit_type?: string
          max_count?: number
          reset_at?: string | null
          sender_email: string
          target_domain?: string | null
          updated_at?: string | null
        }
        Update: {
          created_at?: string | null
          current_count?: number | null
          id?: string
          limit_type?: string
          max_count?: number
          reset_at?: string | null
          sender_email?: string
          target_domain?: string | null
          updated_at?: string | null
        }
        Relationships: []
      }
      outreach_reply_classifications: {
        Row: {
          ai_classification: string | null
          ai_confidence: number | null
          classified_at: string | null
          classified_by: string | null
          created_at: string | null
          email_id: string | null
          human_classification: string | null
          id: string
          lead_id: string | null
          reply_text: string | null
        }
        ComputedFields: never
        Insert: {
          ai_classification?: string | null
          ai_confidence?: number | null
          classified_at?: string | null
          classified_by?: string | null
          created_at?: string | null
          email_id?: string | null
          human_classification?: string | null
          id?: string
          lead_id?: string | null
          reply_text?: string | null
        }
        Update: {
          ai_classification?: string | null
          ai_confidence?: number | null
          classified_at?: string | null
          classified_by?: string | null
          created_at?: string | null
          email_id?: string | null
          human_classification?: string | null
          id?: string
          lead_id?: string | null
          reply_text?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "outreach_reply_classifications_email_id_fkey"
            columns: ["email_id"]
            isOneToOne: false
            referencedRelation: "outreach_emails"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "outreach_reply_classifications_lead_id_fkey"
            columns: ["lead_id"]
            isOneToOne: false
            referencedRelation: "outreach_leads"
            referencedColumns: ["id"]
          },
        ]
      }
      outreach_send_queue: {
        Row: {
          attempts: number | null
          completed_at: string | null
          created_at: string | null
          email_id: string | null
          error_message: string | null
          id: string
          max_attempts: number | null
          priority: number | null
          processing_started_at: string | null
          scheduled_at: string
          status: string | null
        }
        ComputedFields: never
        Insert: {
          attempts?: number | null
          completed_at?: string | null
          created_at?: string | null
          email_id?: string | null
          error_message?: string | null
          id?: string
          max_attempts?: number | null
          priority?: number | null
          processing_started_at?: string | null
          scheduled_at?: string
          status?: string | null
        }
        Update: {
          attempts?: number | null
          completed_at?: string | null
          created_at?: string | null
          email_id?: string | null
          error_message?: string | null
          id?: string
          max_attempts?: number | null
          priority?: number | null
          processing_started_at?: string | null
          scheduled_at?: string
          status?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "outreach_send_queue_email_id_fkey"
            columns: ["email_id"]
            isOneToOne: false
            referencedRelation: "outreach_emails"
            referencedColumns: ["id"]
          },
        ]
      }
      outreach_sequences: {
        Row: {
          campaign_id: string | null
          created_at: string | null
          current_step: number | null
          id: string
          lead_id: string | null
          next_email_at: string | null
          pause_reason: string | null
          status: string | null
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          campaign_id?: string | null
          created_at?: string | null
          current_step?: number | null
          id?: string
          lead_id?: string | null
          next_email_at?: string | null
          pause_reason?: string | null
          status?: string | null
          updated_at?: string | null
        }
        Update: {
          campaign_id?: string | null
          created_at?: string | null
          current_step?: number | null
          id?: string
          lead_id?: string | null
          next_email_at?: string | null
          pause_reason?: string | null
          status?: string | null
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "outreach_sequences_campaign_id_fkey"
            columns: ["campaign_id"]
            isOneToOne: false
            referencedRelation: "outreach_campaigns"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "outreach_sequences_lead_id_fkey"
            columns: ["lead_id"]
            isOneToOne: false
            referencedRelation: "outreach_leads"
            referencedColumns: ["id"]
          },
        ]
      }
      outreach_suppression_list: {
        Row: {
          added_by: string | null
          created_at: string | null
          email: string
          id: string
          notes: string | null
          original_lead_id: string | null
          reason: string
          source: string | null
        }
        ComputedFields: never
        Insert: {
          added_by?: string | null
          created_at?: string | null
          email: string
          id?: string
          notes?: string | null
          original_lead_id?: string | null
          reason: string
          source?: string | null
        }
        Update: {
          added_by?: string | null
          created_at?: string | null
          email?: string
          id?: string
          notes?: string | null
          original_lead_id?: string | null
          reason?: string
          source?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "outreach_suppression_list_original_lead_id_fkey"
            columns: ["original_lead_id"]
            isOneToOne: false
            referencedRelation: "outreach_leads"
            referencedColumns: ["id"]
          },
        ]
      }
      outreach_winning_patterns: {
        Row: {
          campaign_id: string | null
          created_at: string | null
          id: string
          pattern_text: string
          pattern_type: string
          sample_count: number | null
          segment: string | null
          success_rate: number | null
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          campaign_id?: string | null
          created_at?: string | null
          id?: string
          pattern_text: string
          pattern_type: string
          sample_count?: number | null
          segment?: string | null
          success_rate?: number | null
          updated_at?: string | null
        }
        Update: {
          campaign_id?: string | null
          created_at?: string | null
          id?: string
          pattern_text?: string
          pattern_type?: string
          sample_count?: number | null
          segment?: string | null
          success_rate?: number | null
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "outreach_winning_patterns_campaign_id_fkey"
            columns: ["campaign_id"]
            isOneToOne: false
            referencedRelation: "outreach_campaigns"
            referencedColumns: ["id"]
          },
        ]
      }
      payment_events: {
        Row: {
          created_at: string | null
          error_message: string | null
          event_type: string
          id: string
          payload: Json | null
          processed: boolean | null
          stripe_event_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          error_message?: string | null
          event_type: string
          id?: string
          payload?: Json | null
          processed?: boolean | null
          stripe_event_id?: string | null
        }
        Update: {
          created_at?: string | null
          error_message?: string | null
          event_type?: string
          id?: string
          payload?: Json | null
          processed?: boolean | null
          stripe_event_id?: string | null
        }
        Relationships: []
      }
      payout_requests: {
        Row: {
          amount: number
          approved_at: string | null
          approved_by: string | null
          created_at: string | null
          currency: string | null
          failure_reason: string | null
          id: string
          placement_id: string | null
          processed_at: string | null
          recruiter_id: string
          status: string | null
          stripe_transfer_id: string | null
        }
        ComputedFields: never
        Insert: {
          amount: number
          approved_at?: string | null
          approved_by?: string | null
          created_at?: string | null
          currency?: string | null
          failure_reason?: string | null
          id?: string
          placement_id?: string | null
          processed_at?: string | null
          recruiter_id: string
          status?: string | null
          stripe_transfer_id?: string | null
        }
        Update: {
          amount?: number
          approved_at?: string | null
          approved_by?: string | null
          created_at?: string | null
          currency?: string | null
          failure_reason?: string | null
          id?: string
          placement_id?: string | null
          processed_at?: string | null
          recruiter_id?: string
          status?: string | null
          stripe_transfer_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "payout_requests_placement_id_fkey"
            columns: ["placement_id"]
            isOneToOne: false
            referencedRelation: "client_placements_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "payout_requests_placement_id_fkey"
            columns: ["placement_id"]
            isOneToOne: false
            referencedRelation: "placements"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "payout_requests_placement_id_fkey"
            columns: ["placement_id"]
            isOneToOne: false
            referencedRelation: "recruiter_placements_view"
            referencedColumns: ["id"]
          },
        ]
      }
      permission_definitions: {
        Row: {
          category: string | null
          description: string | null
          id: string
          name: string
        }
        ComputedFields: never
        Insert: {
          category?: string | null
          description?: string | null
          id: string
          name: string
        }
        Update: {
          category?: string | null
          description?: string | null
          id?: string
          name?: string
        }
        Relationships: []
      }
      placements: {
        Row: {
          agreed_salary: number | null
          client_fee_cents: number | null
          client_sphere_at: string | null
          compensation_verified_at: string | null
          compensation_verified_by: string | null
          conditions_version: number | null
          continuity_end_date: string | null
          continuity_state: string
          cost_center: string | null
          created_at: string
          departure_category: string | null
          departure_event_on: string | null
          departure_known_on: string | null
          departure_last_day: string | null
          departure_note: string | null
          departure_reported_at: string | null
          departure_reported_by: string | null
          end_reason: string | null
          ended_at: string | null
          escrow_release_date: string | null
          escrow_status: string | null
          first_working_day: string | null
          gross_annual_target_compensation_cents: number | null
          halfway_at: string | null
          halfway_note: string | null
          halfway_status: string | null
          id: string
          invoice_state: string
          mandate_id: string | null
          matchunt_cents: number | null
          non_start_document_at: string | null
          non_start_document_path: string | null
          non_start_note: string | null
          non_start_reason: string | null
          non_start_reported_at: string | null
          non_start_reported_by: string | null
          package_key: string | null
          package_version: number | null
          paid_at: string | null
          payment_status: string | null
          placement_state: string
          platform_fee: number | null
          pricing_snapshot: Json | null
          purchase_order: string | null
          recruiter_initial_cents: number | null
          recruiter_payout: number | null
          recruiter_retention_cents: number | null
          replaces_placement_id: string | null
          research_bounty_cents: number | null
          research_end_reason: string | null
          research_ended_at: string | null
          research_job_id: string | null
          research_kind: string | null
          research_started_at: string | null
          research_state: string
          retention_release_date: string | null
          retention_state: string
          start_confirmed_at: string | null
          start_confirmed_by: string | null
          start_contest_note: string | null
          start_contested_at: string | null
          start_date: string | null
          start_fixed_at: string | null
          start_fixed_how: string | null
          start_moved_at: string | null
          start_moved_by: string | null
          start_moved_note: string | null
          start_report_kind: string | null
          start_reported_at: string | null
          start_reported_by: string | null
          start_reported_on: string | null
          submission_id: string
          total_fee: number | null
        }
        ComputedFields: never
        Insert: {
          agreed_salary?: number | null
          client_fee_cents?: number | null
          client_sphere_at?: string | null
          compensation_verified_at?: string | null
          compensation_verified_by?: string | null
          conditions_version?: number | null
          continuity_end_date?: string | null
          continuity_state?: string
          cost_center?: string | null
          created_at?: string
          departure_category?: string | null
          departure_event_on?: string | null
          departure_known_on?: string | null
          departure_last_day?: string | null
          departure_note?: string | null
          departure_reported_at?: string | null
          departure_reported_by?: string | null
          end_reason?: string | null
          ended_at?: string | null
          escrow_release_date?: string | null
          escrow_status?: string | null
          first_working_day?: string | null
          gross_annual_target_compensation_cents?: number | null
          halfway_at?: string | null
          halfway_note?: string | null
          halfway_status?: string | null
          id?: string
          invoice_state?: string
          mandate_id?: string | null
          matchunt_cents?: number | null
          non_start_document_at?: string | null
          non_start_document_path?: string | null
          non_start_note?: string | null
          non_start_reason?: string | null
          non_start_reported_at?: string | null
          non_start_reported_by?: string | null
          package_key?: string | null
          package_version?: number | null
          paid_at?: string | null
          payment_status?: string | null
          placement_state?: string
          platform_fee?: number | null
          pricing_snapshot?: Json | null
          purchase_order?: string | null
          recruiter_initial_cents?: number | null
          recruiter_payout?: number | null
          recruiter_retention_cents?: number | null
          replaces_placement_id?: string | null
          research_bounty_cents?: number | null
          research_end_reason?: string | null
          research_ended_at?: string | null
          research_job_id?: string | null
          research_kind?: string | null
          research_started_at?: string | null
          research_state?: string
          retention_release_date?: string | null
          retention_state?: string
          start_confirmed_at?: string | null
          start_confirmed_by?: string | null
          start_contest_note?: string | null
          start_contested_at?: string | null
          start_date?: string | null
          start_fixed_at?: string | null
          start_fixed_how?: string | null
          start_moved_at?: string | null
          start_moved_by?: string | null
          start_moved_note?: string | null
          start_report_kind?: string | null
          start_reported_at?: string | null
          start_reported_by?: string | null
          start_reported_on?: string | null
          submission_id: string
          total_fee?: number | null
        }
        Update: {
          agreed_salary?: number | null
          client_fee_cents?: number | null
          client_sphere_at?: string | null
          compensation_verified_at?: string | null
          compensation_verified_by?: string | null
          conditions_version?: number | null
          continuity_end_date?: string | null
          continuity_state?: string
          cost_center?: string | null
          created_at?: string
          departure_category?: string | null
          departure_event_on?: string | null
          departure_known_on?: string | null
          departure_last_day?: string | null
          departure_note?: string | null
          departure_reported_at?: string | null
          departure_reported_by?: string | null
          end_reason?: string | null
          ended_at?: string | null
          escrow_release_date?: string | null
          escrow_status?: string | null
          first_working_day?: string | null
          gross_annual_target_compensation_cents?: number | null
          halfway_at?: string | null
          halfway_note?: string | null
          halfway_status?: string | null
          id?: string
          invoice_state?: string
          mandate_id?: string | null
          matchunt_cents?: number | null
          non_start_document_at?: string | null
          non_start_document_path?: string | null
          non_start_note?: string | null
          non_start_reason?: string | null
          non_start_reported_at?: string | null
          non_start_reported_by?: string | null
          package_key?: string | null
          package_version?: number | null
          paid_at?: string | null
          payment_status?: string | null
          placement_state?: string
          platform_fee?: number | null
          pricing_snapshot?: Json | null
          purchase_order?: string | null
          recruiter_initial_cents?: number | null
          recruiter_payout?: number | null
          recruiter_retention_cents?: number | null
          replaces_placement_id?: string | null
          research_bounty_cents?: number | null
          research_end_reason?: string | null
          research_ended_at?: string | null
          research_job_id?: string | null
          research_kind?: string | null
          research_started_at?: string | null
          research_state?: string
          retention_release_date?: string | null
          retention_state?: string
          start_confirmed_at?: string | null
          start_confirmed_by?: string | null
          start_contest_note?: string | null
          start_contested_at?: string | null
          start_date?: string | null
          start_fixed_at?: string | null
          start_fixed_how?: string | null
          start_moved_at?: string | null
          start_moved_by?: string | null
          start_moved_note?: string | null
          start_report_kind?: string | null
          start_reported_at?: string | null
          start_reported_by?: string | null
          start_reported_on?: string | null
          submission_id?: string
          total_fee?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "placements_mandate_id_fkey"
            columns: ["mandate_id"]
            isOneToOne: false
            referencedRelation: "commercial_mandates"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "placements_submission_id_fkey"
            columns: ["submission_id"]
            isOneToOne: true
            referencedRelation: "candidate_rankings"
            referencedColumns: ["submission_id"]
          },
          {
            foreignKeyName: "placements_submission_id_fkey"
            columns: ["submission_id"]
            isOneToOne: true
            referencedRelation: "client_candidate_education_view"
            referencedColumns: ["submission_id"]
          },
          {
            foreignKeyName: "placements_submission_id_fkey"
            columns: ["submission_id"]
            isOneToOne: true
            referencedRelation: "client_candidate_experiences_view"
            referencedColumns: ["submission_id"]
          },
          {
            foreignKeyName: "placements_submission_id_fkey"
            columns: ["submission_id"]
            isOneToOne: true
            referencedRelation: "client_candidate_interview_view"
            referencedColumns: ["submission_id"]
          },
          {
            foreignKeyName: "placements_submission_id_fkey"
            columns: ["submission_id"]
            isOneToOne: true
            referencedRelation: "client_candidate_view"
            referencedColumns: ["submission_id"]
          },
          {
            foreignKeyName: "placements_submission_id_fkey"
            columns: ["submission_id"]
            isOneToOne: true
            referencedRelation: "client_submissions_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "placements_submission_id_fkey"
            columns: ["submission_id"]
            isOneToOne: true
            referencedRelation: "submissions"
            referencedColumns: ["id"]
          },
        ]
      }
      platform_events: {
        Row: {
          created_at: string | null
          entity_id: string | null
          entity_type: string | null
          event_type: string
          id: string
          ip_address: string | null
          metadata: Json | null
          response_time_seconds: number | null
          session_id: string | null
          user_agent: string | null
          user_id: string
          user_type: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          entity_id?: string | null
          entity_type?: string | null
          event_type: string
          id?: string
          ip_address?: string | null
          metadata?: Json | null
          response_time_seconds?: number | null
          session_id?: string | null
          user_agent?: string | null
          user_id: string
          user_type?: string | null
        }
        Update: {
          created_at?: string | null
          entity_id?: string | null
          entity_type?: string | null
          event_type?: string
          id?: string
          ip_address?: string | null
          metadata?: Json | null
          response_time_seconds?: number | null
          session_id?: string | null
          user_agent?: string | null
          user_id?: string
          user_type?: string | null
        }
        Relationships: []
      }
      product_feedback: {
        Row: {
          ai_brief: Json | null
          ai_error: string | null
          ai_generated_at: string | null
          ai_model: string | null
          ai_status: string
          app_version: string | null
          area: string | null
          assignee_id: string | null
          blackout_count: number
          breadcrumbs: NonNullable<Json>
          console_errors: NonNullable<Json>
          created_at: string
          criteria_done: number[]
          crop_paths: string[]
          duplicate_of: string | null
          id: string
          intake_draft_id: string | null
          intake_link_id: string | null
          kind: string | null
          marks: NonNullable<Json>
          message: string
          network_errors: NonNullable<Json>
          page_path: string | null
          page_title: string | null
          priority: string | null
          reporter_company: string | null
          reporter_email: string | null
          reporter_name: string | null
          reporter_role: string | null
          route_pattern: string | null
          screenshot_deleted_at: string | null
          screenshot_note: string | null
          screenshot_path: string | null
          severity: string | null
          source: string
          source_file: string | null
          status: string
          status_changed_at: string | null
          ticket_no: number
          title: string | null
          user_agent: string | null
          user_id: string | null
          user_notified_at: string | null
          viewport: Json | null
        }
        ComputedFields: never
        Insert: {
          ai_brief?: Json | null
          ai_error?: string | null
          ai_generated_at?: string | null
          ai_model?: string | null
          ai_status?: string
          app_version?: string | null
          area?: string | null
          assignee_id?: string | null
          blackout_count?: number
          breadcrumbs?: NonNullable<Json>
          console_errors?: NonNullable<Json>
          created_at?: string
          criteria_done?: number[]
          crop_paths?: string[]
          duplicate_of?: string | null
          id?: string
          intake_draft_id?: string | null
          intake_link_id?: string | null
          kind?: string | null
          marks?: NonNullable<Json>
          message: string
          network_errors?: NonNullable<Json>
          page_path?: string | null
          page_title?: string | null
          priority?: string | null
          reporter_company?: string | null
          reporter_email?: string | null
          reporter_name?: string | null
          reporter_role?: string | null
          route_pattern?: string | null
          screenshot_deleted_at?: string | null
          screenshot_note?: string | null
          screenshot_path?: string | null
          severity?: string | null
          source?: string
          source_file?: string | null
          status?: string
          status_changed_at?: string | null
          ticket_no?: number
          title?: string | null
          user_agent?: string | null
          user_id?: string | null
          user_notified_at?: string | null
          viewport?: Json | null
        }
        Update: {
          ai_brief?: Json | null
          ai_error?: string | null
          ai_generated_at?: string | null
          ai_model?: string | null
          ai_status?: string
          app_version?: string | null
          area?: string | null
          assignee_id?: string | null
          blackout_count?: number
          breadcrumbs?: NonNullable<Json>
          console_errors?: NonNullable<Json>
          created_at?: string
          criteria_done?: number[]
          crop_paths?: string[]
          duplicate_of?: string | null
          id?: string
          intake_draft_id?: string | null
          intake_link_id?: string | null
          kind?: string | null
          marks?: NonNullable<Json>
          message?: string
          network_errors?: NonNullable<Json>
          page_path?: string | null
          page_title?: string | null
          priority?: string | null
          reporter_company?: string | null
          reporter_email?: string | null
          reporter_name?: string | null
          reporter_role?: string | null
          route_pattern?: string | null
          screenshot_deleted_at?: string | null
          screenshot_note?: string | null
          screenshot_path?: string | null
          severity?: string | null
          source?: string
          source_file?: string | null
          status?: string
          status_changed_at?: string | null
          ticket_no?: number
          title?: string | null
          user_agent?: string | null
          user_id?: string | null
          user_notified_at?: string | null
          viewport?: Json | null
        }
        Relationships: [
          {
            foreignKeyName: "product_feedback_duplicate_of_fkey"
            columns: ["duplicate_of"]
            isOneToOne: false
            referencedRelation: "product_feedback"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "product_feedback_intake_draft_id_fkey"
            columns: ["intake_draft_id"]
            isOneToOne: false
            referencedRelation: "intake_drafts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "product_feedback_intake_link_id_fkey"
            columns: ["intake_link_id"]
            isOneToOne: false
            referencedRelation: "intake_link_funnel"
            referencedColumns: ["link_id"]
          },
          {
            foreignKeyName: "product_feedback_intake_link_id_fkey"
            columns: ["intake_link_id"]
            isOneToOne: false
            referencedRelation: "intake_links"
            referencedColumns: ["id"]
          },
        ]
      }
      product_feedback_events: {
        Row: {
          actor_id: string | null
          body: string | null
          created_at: string
          data: NonNullable<Json>
          feedback_id: string
          id: string
          kind: string
        }
        ComputedFields: never
        Insert: {
          actor_id?: string | null
          body?: string | null
          created_at?: string
          data?: NonNullable<Json>
          feedback_id: string
          id?: string
          kind: string
        }
        Update: {
          actor_id?: string | null
          body?: string | null
          created_at?: string
          data?: NonNullable<Json>
          feedback_id?: string
          id?: string
          kind?: string
        }
        Relationships: [
          {
            foreignKeyName: "product_feedback_events_feedback_id_fkey"
            columns: ["feedback_id"]
            isOneToOne: false
            referencedRelation: "product_feedback"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          avatar_path: string | null
          avatar_url: string | null
          bank_account_holder: string | null
          bank_bic: string | null
          bank_iban: string | null
          company_address: string | null
          company_name: string | null
          company_voice: string | null
          created_at: string
          email: string
          full_name: string | null
          id: string
          internal_notes: string | null
          language: string | null
          linkedin_url: string | null
          phone: string | null
          placements_count: number | null
          professional_tone: string | null
          recruiter_expertise: Json | null
          role_title: string | null
          tax_id: string | null
          updated_at: string
          user_id: string
          years_experience: number | null
        }
        ComputedFields: never
        Insert: {
          avatar_path?: string | null
          avatar_url?: string | null
          bank_account_holder?: string | null
          bank_bic?: string | null
          bank_iban?: string | null
          company_address?: string | null
          company_name?: string | null
          company_voice?: string | null
          created_at?: string
          email: string
          full_name?: string | null
          id?: string
          internal_notes?: string | null
          language?: string | null
          linkedin_url?: string | null
          phone?: string | null
          placements_count?: number | null
          professional_tone?: string | null
          recruiter_expertise?: Json | null
          role_title?: string | null
          tax_id?: string | null
          updated_at?: string
          user_id: string
          years_experience?: number | null
        }
        Update: {
          avatar_path?: string | null
          avatar_url?: string | null
          bank_account_holder?: string | null
          bank_bic?: string | null
          bank_iban?: string | null
          company_address?: string | null
          company_name?: string | null
          company_voice?: string | null
          created_at?: string
          email?: string
          full_name?: string | null
          id?: string
          internal_notes?: string | null
          language?: string | null
          linkedin_url?: string | null
          phone?: string | null
          placements_count?: number | null
          professional_tone?: string | null
          recruiter_expertise?: Json | null
          role_title?: string | null
          tax_id?: string | null
          updated_at?: string
          user_id?: string
          years_experience?: number | null
        }
        Relationships: []
      }
      recruiter_account_codes: {
        Row: {
          attempts: number
          code_hash: string
          created_at: string
          expires_at: string
          id: string
          recruiter_id: string
          used_at: string | null
        }
        ComputedFields: never
        Insert: {
          attempts?: number
          code_hash: string
          created_at?: string
          expires_at: string
          id?: string
          recruiter_id: string
          used_at?: string | null
        }
        Update: {
          attempts?: number
          code_hash?: string
          created_at?: string
          expires_at?: string
          id?: string
          recruiter_id?: string
          used_at?: string | null
        }
        Relationships: []
      }
      recruiter_billing_profiles: {
        Row: {
          account_holder: string | null
          bic: string | null
          city: string | null
          country: string
          created_at: string
          iban: string | null
          iban_confirmed_at: string | null
          legal_form: string | null
          legal_name: string | null
          pending_account_holder: string | null
          pending_bic: string | null
          pending_confirmed_at: string | null
          pending_effective_at: string | null
          pending_iban: string | null
          pending_requested_at: string | null
          postal_code: string | null
          recruiter_id: string
          self_billing_objected_at: string | null
          street: string | null
          tax_mode: string
          tax_number: string | null
          updated_at: string
          vat_id: string | null
        }
        ComputedFields: never
        Insert: {
          account_holder?: string | null
          bic?: string | null
          city?: string | null
          country?: string
          created_at?: string
          iban?: string | null
          iban_confirmed_at?: string | null
          legal_form?: string | null
          legal_name?: string | null
          pending_account_holder?: string | null
          pending_bic?: string | null
          pending_confirmed_at?: string | null
          pending_effective_at?: string | null
          pending_iban?: string | null
          pending_requested_at?: string | null
          postal_code?: string | null
          recruiter_id: string
          self_billing_objected_at?: string | null
          street?: string | null
          tax_mode?: string
          tax_number?: string | null
          updated_at?: string
          vat_id?: string | null
        }
        Update: {
          account_holder?: string | null
          bic?: string | null
          city?: string | null
          country?: string
          created_at?: string
          iban?: string | null
          iban_confirmed_at?: string | null
          legal_form?: string | null
          legal_name?: string | null
          pending_account_holder?: string | null
          pending_bic?: string | null
          pending_confirmed_at?: string | null
          pending_effective_at?: string | null
          pending_iban?: string | null
          pending_requested_at?: string | null
          postal_code?: string | null
          recruiter_id?: string
          self_billing_objected_at?: string | null
          street?: string | null
          tax_mode?: string
          tax_number?: string | null
          updated_at?: string
          vat_id?: string | null
        }
        Relationships: []
      }
      recruiter_booking_pages: {
        Row: {
          active: boolean
          allow_phone: boolean
          allow_teams: boolean
          created_at: string
          duration_minutes: number
          recruiter_id: string
          rules: NonNullable<Json>
          slug: string
          updated_at: string
          video_tool: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          allow_phone?: boolean
          allow_teams?: boolean
          created_at?: string
          duration_minutes?: number
          recruiter_id: string
          rules?: NonNullable<Json>
          slug: string
          updated_at?: string
          video_tool?: string
        }
        Update: {
          active?: boolean
          allow_phone?: boolean
          allow_teams?: boolean
          created_at?: string
          duration_minutes?: number
          recruiter_id?: string
          rules?: NonNullable<Json>
          slug?: string
          updated_at?: string
          video_tool?: string
        }
        Relationships: []
      }
      recruiter_bookings: {
        Row: {
          calendar_provider: string | null
          cancel_reason: string | null
          cancelled_at: string | null
          cancelled_by: string | null
          candidate_id: string | null
          created_at: string
          cv_path: string | null
          email: string
          ends_at: string
          first_name: string
          id: string
          job_id: string | null
          join_url: string | null
          last_name: string
          linkedin_url: string | null
          manage_token_hash: string
          mode: string
          note: string | null
          outlook_event_id: string | null
          phone: string | null
          post_id: string | null
          recruiter_id: string
          source: string
          starts_at: string
          status: string
          video_tool: string | null
          zoom_meeting_id: string | null
        }
        ComputedFields: never
        Insert: {
          calendar_provider?: string | null
          cancel_reason?: string | null
          cancelled_at?: string | null
          cancelled_by?: string | null
          candidate_id?: string | null
          created_at?: string
          cv_path?: string | null
          email: string
          ends_at: string
          first_name: string
          id?: string
          job_id?: string | null
          join_url?: string | null
          last_name: string
          linkedin_url?: string | null
          manage_token_hash: string
          mode: string
          note?: string | null
          outlook_event_id?: string | null
          phone?: string | null
          post_id?: string | null
          recruiter_id: string
          source?: string
          starts_at: string
          status?: string
          video_tool?: string | null
          zoom_meeting_id?: string | null
        }
        Update: {
          calendar_provider?: string | null
          cancel_reason?: string | null
          cancelled_at?: string | null
          cancelled_by?: string | null
          candidate_id?: string | null
          created_at?: string
          cv_path?: string | null
          email?: string
          ends_at?: string
          first_name?: string
          id?: string
          job_id?: string | null
          join_url?: string | null
          last_name?: string
          linkedin_url?: string | null
          manage_token_hash?: string
          mode?: string
          note?: string | null
          outlook_event_id?: string | null
          phone?: string | null
          post_id?: string | null
          recruiter_id?: string
          source?: string
          starts_at?: string
          status?: string
          video_tool?: string | null
          zoom_meeting_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "recruiter_bookings_candidate_id_fkey"
            columns: ["candidate_id"]
            isOneToOne: false
            referencedRelation: "candidate_job_overview"
            referencedColumns: ["candidate_id"]
          },
          {
            foreignKeyName: "recruiter_bookings_candidate_id_fkey"
            columns: ["candidate_id"]
            isOneToOne: false
            referencedRelation: "candidates"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "recruiter_bookings_candidate_id_fkey"
            columns: ["candidate_id"]
            isOneToOne: false
            referencedRelation: "client_interviews_view"
            referencedColumns: ["candidate_id"]
          },
          {
            foreignKeyName: "recruiter_bookings_candidate_id_fkey"
            columns: ["candidate_id"]
            isOneToOne: false
            referencedRelation: "client_offers_view"
            referencedColumns: ["candidate_id"]
          },
          {
            foreignKeyName: "recruiter_bookings_job_id_fkey"
            columns: ["job_id"]
            isOneToOne: false
            referencedRelation: "jobs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "recruiter_bookings_job_id_fkey"
            columns: ["job_id"]
            isOneToOne: false
            referencedRelation: "recruiter_jobs_view"
            referencedColumns: ["id"]
          },
        ]
      }
      recruiter_client_declarations: {
        Row: {
          answer: string
          assignment_path: string | null
          client_answer: string | null
          client_answered_at: string | null
          client_answered_by: string | null
          client_key: string
          client_user_id: string | null
          contract_path: string | null
          created_at: string
          decided_at: string | null
          decided_by: string | null
          id: string
          job_id: string | null
          organization_id: string | null
          recruiter_id: string
          reject_reason: string | null
          status: string
          stichtag: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          answer: string
          assignment_path?: string | null
          client_answer?: string | null
          client_answered_at?: string | null
          client_answered_by?: string | null
          client_key: string
          client_user_id?: string | null
          contract_path?: string | null
          created_at?: string
          decided_at?: string | null
          decided_by?: string | null
          id?: string
          job_id?: string | null
          organization_id?: string | null
          recruiter_id: string
          reject_reason?: string | null
          status: string
          stichtag?: string | null
          updated_at?: string
        }
        Update: {
          answer?: string
          assignment_path?: string | null
          client_answer?: string | null
          client_answered_at?: string | null
          client_answered_by?: string | null
          client_key?: string
          client_user_id?: string | null
          contract_path?: string | null
          created_at?: string
          decided_at?: string | null
          decided_by?: string | null
          id?: string
          job_id?: string | null
          organization_id?: string | null
          recruiter_id?: string
          reject_reason?: string | null
          status?: string
          stichtag?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "recruiter_client_declarations_job_id_fkey"
            columns: ["job_id"]
            isOneToOne: false
            referencedRelation: "jobs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "recruiter_client_declarations_job_id_fkey"
            columns: ["job_id"]
            isOneToOne: false
            referencedRelation: "recruiter_jobs_view"
            referencedColumns: ["id"]
          },
        ]
      }
      recruiter_client_reports: {
        Row: {
          created_at: string
          handled_at: string | null
          handled_by: string | null
          id: string
          job_id: string
          note: string
          recruiter_id: string
          status: string
          topic: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          handled_at?: string | null
          handled_by?: string | null
          id?: string
          job_id: string
          note: string
          recruiter_id: string
          status?: string
          topic: string
        }
        Update: {
          created_at?: string
          handled_at?: string | null
          handled_by?: string | null
          id?: string
          job_id?: string
          note?: string
          recruiter_id?: string
          status?: string
          topic?: string
        }
        Relationships: []
      }
      recruiter_condition_consents: {
        Row: {
          consented_at: string
          created_at: string
          id: string
          recruiter_id: string
          version: number
        }
        ComputedFields: never
        Insert: {
          consented_at?: string
          created_at?: string
          id?: string
          recruiter_id: string
          version: number
        }
        Update: {
          consented_at?: string
          created_at?: string
          id?: string
          recruiter_id?: string
          version?: number
        }
        Relationships: []
      }
      recruiter_contract_envelopes: {
        Row: {
          approved_at: string
          approved_by: string | null
          case_id: string
          certificate_path: string | null
          certificate_sha256: string | null
          closure_reason: string | null
          counter_email: string
          counter_name: string
          counter_user_id: string
          countersigned_at: string | null
          create_started_at: string | null
          created_at: string
          documents: NonNullable<Json>
          envelope_id: string | null
          id: string
          last_synced_at: string | null
          package_version: string
          recruiter_client_user_id: string | null
          recruiter_signed_at: string | null
          revision: number
          signed_document_path: string | null
          signed_document_sha256: string | null
          snapshot: NonNullable<Json>
          source_reference: string
          state: string
          transaction_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          approved_at?: string
          approved_by?: string | null
          case_id: string
          certificate_path?: string | null
          certificate_sha256?: string | null
          closure_reason?: string | null
          counter_email: string
          counter_name: string
          counter_user_id: string
          countersigned_at?: string | null
          create_started_at?: string | null
          created_at?: string
          documents: NonNullable<Json>
          envelope_id?: string | null
          id?: string
          last_synced_at?: string | null
          package_version: string
          recruiter_client_user_id?: string | null
          recruiter_signed_at?: string | null
          revision?: number
          signed_document_path?: string | null
          signed_document_sha256?: string | null
          snapshot: NonNullable<Json>
          source_reference: string
          state?: string
          transaction_id?: string
          updated_at?: string
        }
        Update: {
          approved_at?: string
          approved_by?: string | null
          case_id?: string
          certificate_path?: string | null
          certificate_sha256?: string | null
          closure_reason?: string | null
          counter_email?: string
          counter_name?: string
          counter_user_id?: string
          countersigned_at?: string | null
          create_started_at?: string | null
          created_at?: string
          documents?: NonNullable<Json>
          envelope_id?: string | null
          id?: string
          last_synced_at?: string | null
          package_version?: string
          recruiter_client_user_id?: string | null
          recruiter_signed_at?: string | null
          revision?: number
          signed_document_path?: string | null
          signed_document_sha256?: string | null
          snapshot?: NonNullable<Json>
          source_reference?: string
          state?: string
          transaction_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "recruiter_contract_envelopes_case_id_fkey"
            columns: ["case_id"]
            isOneToOne: false
            referencedRelation: "recruiter_onboarding_cases"
            referencedColumns: ["id"]
          },
        ]
      }
      recruiter_credit_notes: {
        Row: {
          created_at: string
          iban_masked: string | null
          id: string
          issued_on: string
          lines: NonNullable<Json>
          net_cents: number
          number: string
          paid_on: string | null
          pay_until: string | null
          pdf_path: string | null
          period: string
          recipient: NonNullable<Json>
          recruiter_id: string
          run_id: string | null
          sent_at: string | null
          status: string
          tax_mode: string
          total_cents: number
          vat_cents: number
          vat_rate: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          iban_masked?: string | null
          id?: string
          issued_on: string
          lines?: NonNullable<Json>
          net_cents: number
          number: string
          paid_on?: string | null
          pay_until?: string | null
          pdf_path?: string | null
          period: string
          recipient?: NonNullable<Json>
          recruiter_id: string
          run_id?: string | null
          sent_at?: string | null
          status?: string
          tax_mode: string
          total_cents: number
          vat_cents?: number
          vat_rate?: number
        }
        Update: {
          created_at?: string
          iban_masked?: string | null
          id?: string
          issued_on?: string
          lines?: NonNullable<Json>
          net_cents?: number
          number?: string
          paid_on?: string | null
          pay_until?: string | null
          pdf_path?: string | null
          period?: string
          recipient?: NonNullable<Json>
          recruiter_id?: string
          run_id?: string | null
          sent_at?: string | null
          status?: string
          tax_mode?: string
          total_cents?: number
          vat_cents?: number
          vat_rate?: number
        }
        Relationships: [
          {
            foreignKeyName: "recruiter_credit_notes_run_id_fkey"
            columns: ["run_id"]
            isOneToOne: false
            referencedRelation: "credit_note_runs"
            referencedColumns: ["id"]
          },
        ]
      }
      recruiter_documents: {
        Row: {
          accepted_at: string | null
          created_at: string | null
          document_type: string
          document_url: string | null
          id: string
          is_accepted: boolean | null
          recruiter_id: string
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          accepted_at?: string | null
          created_at?: string | null
          document_type: string
          document_url?: string | null
          id?: string
          is_accepted?: boolean | null
          recruiter_id: string
          updated_at?: string | null
        }
        Update: {
          accepted_at?: string | null
          created_at?: string | null
          document_type?: string
          document_url?: string | null
          id?: string
          is_accepted?: boolean | null
          recruiter_id?: string
          updated_at?: string | null
        }
        Relationships: []
      }
      recruiter_evidence: {
        Row: {
          declaration: string | null
          file_name: string | null
          file_path: string | null
          id: string
          kind: string
          reason: string | null
          recruiter_id: string
          reminded_at: string | null
          reviewed_at: string | null
          reviewed_by: string | null
          status: string
          uploaded_at: string
          valid_until: string | null
        }
        ComputedFields: never
        Insert: {
          declaration?: string | null
          file_name?: string | null
          file_path?: string | null
          id?: string
          kind: string
          reason?: string | null
          recruiter_id: string
          reminded_at?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: string
          uploaded_at?: string
          valid_until?: string | null
        }
        Update: {
          declaration?: string | null
          file_name?: string | null
          file_path?: string | null
          id?: string
          kind?: string
          reason?: string | null
          recruiter_id?: string
          reminded_at?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: string
          uploaded_at?: string
          valid_until?: string | null
        }
        Relationships: []
      }
      recruiter_influence_scores: {
        Row: {
          alerts_actioned: number | null
          alerts_ignored: number | null
          calculated_at: string | null
          candidate_satisfaction_score: number | null
          closing_speed_improvement: number | null
          created_at: string | null
          id: string
          influence_score: number | null
          opt_in_acceleration_rate: number | null
          playbooks_used: number | null
          recruiter_id: string
          show_rate_improvement: number | null
          total_influenced_placements: number | null
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          alerts_actioned?: number | null
          alerts_ignored?: number | null
          calculated_at?: string | null
          candidate_satisfaction_score?: number | null
          closing_speed_improvement?: number | null
          created_at?: string | null
          id?: string
          influence_score?: number | null
          opt_in_acceleration_rate?: number | null
          playbooks_used?: number | null
          recruiter_id: string
          show_rate_improvement?: number | null
          total_influenced_placements?: number | null
          updated_at?: string | null
        }
        Update: {
          alerts_actioned?: number | null
          alerts_ignored?: number | null
          calculated_at?: string | null
          candidate_satisfaction_score?: number | null
          closing_speed_improvement?: number | null
          created_at?: string | null
          id?: string
          influence_score?: number | null
          opt_in_acceleration_rate?: number | null
          playbooks_used?: number | null
          recruiter_id?: string
          show_rate_improvement?: number | null
          total_influenced_placements?: number | null
          updated_at?: string | null
        }
        Relationships: []
      }
      recruiter_integrations: {
        Row: {
          access_token_encrypted: string | null
          api_key_encrypted: string | null
          auth_type: string
          client_id_encrypted: string | null
          client_secret_encrypted: string | null
          created_at: string | null
          error_message: string | null
          id: string
          last_synced_at: string | null
          provider: string
          provider_metadata: Json | null
          refresh_token_encrypted: string | null
          status: string | null
          sync_candidates: boolean | null
          sync_jobs: boolean | null
          token_expires_at: string | null
          updated_at: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          access_token_encrypted?: string | null
          api_key_encrypted?: string | null
          auth_type: string
          client_id_encrypted?: string | null
          client_secret_encrypted?: string | null
          created_at?: string | null
          error_message?: string | null
          id?: string
          last_synced_at?: string | null
          provider: string
          provider_metadata?: Json | null
          refresh_token_encrypted?: string | null
          status?: string | null
          sync_candidates?: boolean | null
          sync_jobs?: boolean | null
          token_expires_at?: string | null
          updated_at?: string | null
          user_id: string
        }
        Update: {
          access_token_encrypted?: string | null
          api_key_encrypted?: string | null
          auth_type?: string
          client_id_encrypted?: string | null
          client_secret_encrypted?: string | null
          created_at?: string | null
          error_message?: string | null
          id?: string
          last_synced_at?: string | null
          provider?: string
          provider_metadata?: Json | null
          refresh_token_encrypted?: string | null
          status?: string | null
          sync_candidates?: boolean | null
          sync_jobs?: boolean | null
          token_expires_at?: string | null
          updated_at?: string | null
          user_id?: string
        }
        Relationships: []
      }
      recruiter_job_activations: {
        Row: {
          activated_at: string
          company_revealed_at: string | null
          end_reason: string | null
          ended_at: string | null
          ends_at: string | null
          first_submission_at: string | null
          has_submitted: boolean | null
          id: string
          job_id: string
          over_limit: boolean
          paused_at: string | null
          recruiter_id: string
          reminder_sent_at: string | null
          review_hold: boolean
          slot_until: string | null
          status: string
          trust_level_at: string
        }
        ComputedFields: never
        Insert: {
          activated_at?: string
          company_revealed_at?: string | null
          end_reason?: string | null
          ended_at?: string | null
          ends_at?: string | null
          first_submission_at?: string | null
          has_submitted?: boolean | null
          id?: string
          job_id: string
          over_limit?: boolean
          paused_at?: string | null
          recruiter_id: string
          reminder_sent_at?: string | null
          review_hold?: boolean
          slot_until?: string | null
          status?: string
          trust_level_at: string
        }
        Update: {
          activated_at?: string
          company_revealed_at?: string | null
          end_reason?: string | null
          ended_at?: string | null
          ends_at?: string | null
          first_submission_at?: string | null
          has_submitted?: boolean | null
          id?: string
          job_id?: string
          over_limit?: boolean
          paused_at?: string | null
          recruiter_id?: string
          reminder_sent_at?: string | null
          review_hold?: boolean
          slot_until?: string | null
          status?: string
          trust_level_at?: string
        }
        Relationships: []
      }
      recruiter_leaderboard: {
        Row: {
          avg_candidate_score: number | null
          avg_time_to_fill: number | null
          calculated_at: string | null
          conversion_rate: number | null
          id: string
          period: string
          period_start: string
          placements: number | null
          rank_change: number | null
          rank_position: number | null
          recruiter_id: string
          submissions: number | null
          total_revenue: number | null
        }
        ComputedFields: never
        Insert: {
          avg_candidate_score?: number | null
          avg_time_to_fill?: number | null
          calculated_at?: string | null
          conversion_rate?: number | null
          id?: string
          period: string
          period_start: string
          placements?: number | null
          rank_change?: number | null
          rank_position?: number | null
          recruiter_id: string
          submissions?: number | null
          total_revenue?: number | null
        }
        Update: {
          avg_candidate_score?: number | null
          avg_time_to_fill?: number | null
          calculated_at?: string | null
          conversion_rate?: number | null
          id?: string
          period?: string
          period_start?: string
          placements?: number | null
          rank_change?: number | null
          rank_position?: number | null
          recruiter_id?: string
          submissions?: number | null
          total_revenue?: number | null
        }
        Relationships: []
      }
      recruiter_linkedin: {
        Row: {
          access_token_enc: string
          connected_at: string
          expires_at: string
          member_id: string
          name: string | null
          picture_url: string | null
          recruiter_id: string
          reminder_sent_at: string | null
        }
        ComputedFields: never
        Insert: {
          access_token_enc: string
          connected_at?: string
          expires_at: string
          member_id: string
          name?: string | null
          picture_url?: string | null
          recruiter_id: string
          reminder_sent_at?: string | null
        }
        Update: {
          access_token_enc?: string
          connected_at?: string
          expires_at?: string
          member_id?: string
          name?: string | null
          picture_url?: string | null
          recruiter_id?: string
          reminder_sent_at?: string | null
        }
        Relationships: []
      }
      recruiter_onboarding_audit: {
        Row: {
          case_id: string
          envelope_record_id: string | null
          event: string
          id: number
          occurred_at: string
          revision: number
        }
        ComputedFields: never
        Insert: {
          case_id: string
          envelope_record_id?: string | null
          event: string
          id?: never
          occurred_at?: string
          revision: number
        }
        Update: {
          case_id?: string
          envelope_record_id?: string | null
          event?: string
          id?: never
          occurred_at?: string
          revision?: number
        }
        Relationships: [
          {
            foreignKeyName: "recruiter_onboarding_audit_case_id_fkey"
            columns: ["case_id"]
            isOneToOne: false
            referencedRelation: "recruiter_onboarding_cases"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "recruiter_onboarding_audit_envelope_record_id_fkey"
            columns: ["envelope_record_id"]
            isOneToOne: false
            referencedRelation: "recruiter_contract_envelopes"
            referencedColumns: ["id"]
          },
        ]
      }
      recruiter_onboarding_cases: {
        Row: {
          checks: NonNullable<Json>
          claimed_at: string | null
          claimed_by: string | null
          contract_template_hash: string | null
          created_at: string
          created_by: string | null
          email: string
          entry_source: string
          expires_at: string
          feedback: string
          id: string
          internal_note: string
          kind: string
          language: string | null
          last_mail_at: string | null
          profile: NonNullable<Json>
          reviewed_at: string | null
          reviewed_by: string | null
          revision: number
          revoked_at: string | null
          source_key: string | null
          state: string
          token_hash: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          checks?: NonNullable<Json>
          claimed_at?: string | null
          claimed_by?: string | null
          contract_template_hash?: string | null
          created_at?: string
          created_by?: string | null
          email: string
          entry_source?: string
          expires_at: string
          feedback?: string
          id?: string
          internal_note?: string
          kind: string
          language?: string | null
          last_mail_at?: string | null
          profile?: NonNullable<Json>
          reviewed_at?: string | null
          reviewed_by?: string | null
          revision?: number
          revoked_at?: string | null
          source_key?: string | null
          state?: string
          token_hash: string
          updated_at?: string
        }
        Update: {
          checks?: NonNullable<Json>
          claimed_at?: string | null
          claimed_by?: string | null
          contract_template_hash?: string | null
          created_at?: string
          created_by?: string | null
          email?: string
          entry_source?: string
          expires_at?: string
          feedback?: string
          id?: string
          internal_note?: string
          kind?: string
          language?: string | null
          last_mail_at?: string | null
          profile?: NonNullable<Json>
          reviewed_at?: string | null
          reviewed_by?: string | null
          revision?: number
          revoked_at?: string | null
          source_key?: string | null
          state?: string
          token_hash?: string
          updated_at?: string
        }
        Relationships: []
      }
      recruiter_partner_status: {
        Row: {
          channels: NonNullable<Json>
          contract_version: string
          directory_consent_at: string | null
          end_reason: string | null
          ended_at: string | null
          granted_at: string
          partner_number: string
          show_expertise_at: string | null
          tier: string
          tier_checked_at: string | null
          tier_metrics: Json | null
          tier_override: string | null
          tier_override_at: string | null
          tier_override_by: string | null
          tier_override_reason: string | null
          tier_since: string | null
          tier_valid_until: string | null
          updated_at: string
          user_id: string
          website_domain: string | null
          website_seen_at: string | null
        }
        ComputedFields: never
        Insert: {
          channels?: NonNullable<Json>
          contract_version: string
          directory_consent_at?: string | null
          end_reason?: string | null
          ended_at?: string | null
          granted_at?: string
          partner_number?: string
          show_expertise_at?: string | null
          tier?: string
          tier_checked_at?: string | null
          tier_metrics?: Json | null
          tier_override?: string | null
          tier_override_at?: string | null
          tier_override_by?: string | null
          tier_override_reason?: string | null
          tier_since?: string | null
          tier_valid_until?: string | null
          updated_at?: string
          user_id: string
          website_domain?: string | null
          website_seen_at?: string | null
        }
        Update: {
          channels?: NonNullable<Json>
          contract_version?: string
          directory_consent_at?: string | null
          end_reason?: string | null
          ended_at?: string | null
          granted_at?: string
          partner_number?: string
          show_expertise_at?: string | null
          tier?: string
          tier_checked_at?: string | null
          tier_metrics?: Json | null
          tier_override?: string | null
          tier_override_at?: string | null
          tier_override_by?: string | null
          tier_override_reason?: string | null
          tier_since?: string | null
          tier_valid_until?: string | null
          updated_at?: string
          user_id?: string
          website_domain?: string | null
          website_seen_at?: string | null
        }
        Relationships: []
      }
      recruiter_payout_tranches: {
        Row: {
          amount_cents: number
          approved_at: string | null
          approved_by: string | null
          created_at: string
          credit_note_id: string | null
          due_condition: string
          due_date: string | null
          forfeit_reason: string | null
          forfeited_at: string | null
          id: string
          paid_at: string | null
          payout_request_id: string | null
          placement_id: string
          recruiter_id: string
          status: string
          tranche_type: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          amount_cents: number
          approved_at?: string | null
          approved_by?: string | null
          created_at?: string
          credit_note_id?: string | null
          due_condition: string
          due_date?: string | null
          forfeit_reason?: string | null
          forfeited_at?: string | null
          id?: string
          paid_at?: string | null
          payout_request_id?: string | null
          placement_id: string
          recruiter_id: string
          status?: string
          tranche_type: string
          updated_at?: string
        }
        Update: {
          amount_cents?: number
          approved_at?: string | null
          approved_by?: string | null
          created_at?: string
          credit_note_id?: string | null
          due_condition?: string
          due_date?: string | null
          forfeit_reason?: string | null
          forfeited_at?: string | null
          id?: string
          paid_at?: string | null
          payout_request_id?: string | null
          placement_id?: string
          recruiter_id?: string
          status?: string
          tranche_type?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "recruiter_payout_tranches_payout_request_id_fkey"
            columns: ["payout_request_id"]
            isOneToOne: false
            referencedRelation: "payout_requests"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "recruiter_payout_tranches_placement_id_fkey"
            columns: ["placement_id"]
            isOneToOne: false
            referencedRelation: "client_placements_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "recruiter_payout_tranches_placement_id_fkey"
            columns: ["placement_id"]
            isOneToOne: false
            referencedRelation: "placements"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "recruiter_payout_tranches_placement_id_fkey"
            columns: ["placement_id"]
            isOneToOne: false
            referencedRelation: "recruiter_placements_view"
            referencedColumns: ["id"]
          },
        ]
      }
      recruiter_performance: {
        Row: {
          avg_response_time_hours: number | null
          calculated_at: string | null
          created_at: string | null
          id: string
          interview_rate: number | null
          placement_rate: number | null
          quality_score: number | null
          recruiter_id: string
          total_interviews: number | null
          total_placements: number | null
          total_submissions: number | null
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          avg_response_time_hours?: number | null
          calculated_at?: string | null
          created_at?: string | null
          id?: string
          interview_rate?: number | null
          placement_rate?: number | null
          quality_score?: number | null
          recruiter_id: string
          total_interviews?: number | null
          total_placements?: number | null
          total_submissions?: number | null
          updated_at?: string | null
        }
        Update: {
          avg_response_time_hours?: number | null
          calculated_at?: string | null
          created_at?: string | null
          id?: string
          interview_rate?: number | null
          placement_rate?: number | null
          quality_score?: number | null
          recruiter_id?: string
          total_interviews?: number | null
          total_placements?: number | null
          total_submissions?: number | null
          updated_at?: string | null
        }
        Relationships: []
      }
      recruiter_pipelines: {
        Row: {
          created_at: string | null
          description: string | null
          filters: Json | null
          id: string
          is_default: boolean | null
          name: string
          recruiter_id: string
          sort_by: string | null
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          description?: string | null
          filters?: Json | null
          id?: string
          is_default?: boolean | null
          name: string
          recruiter_id: string
          sort_by?: string | null
          updated_at?: string | null
        }
        Update: {
          created_at?: string | null
          description?: string | null
          filters?: Json | null
          id?: string
          is_default?: boolean | null
          name?: string
          recruiter_id?: string
          sort_by?: string | null
          updated_at?: string | null
        }
        Relationships: []
      }
      recruiter_public_links: {
        Row: {
          created_at: string
          created_by: string | null
          expires_at: string | null
          id: string
          key: string
          label: string
          language: string | null
          opened_count: number
          revoked_at: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          expires_at?: string | null
          id?: string
          key: string
          label: string
          language?: string | null
          opened_count?: number
          revoked_at?: string | null
        }
        Update: {
          created_at?: string
          created_by?: string | null
          expires_at?: string | null
          id?: string
          key?: string
          label?: string
          language?: string | null
          opened_count?: number
          revoked_at?: string | null
        }
        Relationships: []
      }
      recruiter_tasks: {
        Row: {
          candidate_id: string | null
          completed_at: string | null
          created_at: string | null
          description: string | null
          due_at: string | null
          id: string
          job_id: string | null
          priority: string | null
          recruiter_id: string
          reminder_at: string | null
          reminder_sent: boolean | null
          source: string
          status: string | null
          submission_id: string | null
          task_type: string | null
          title: string
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          candidate_id?: string | null
          completed_at?: string | null
          created_at?: string | null
          description?: string | null
          due_at?: string | null
          id?: string
          job_id?: string | null
          priority?: string | null
          recruiter_id: string
          reminder_at?: string | null
          reminder_sent?: boolean | null
          source?: string
          status?: string | null
          submission_id?: string | null
          task_type?: string | null
          title: string
          updated_at?: string | null
        }
        Update: {
          candidate_id?: string | null
          completed_at?: string | null
          created_at?: string | null
          description?: string | null
          due_at?: string | null
          id?: string
          job_id?: string | null
          priority?: string | null
          recruiter_id?: string
          reminder_at?: string | null
          reminder_sent?: boolean | null
          source?: string
          status?: string | null
          submission_id?: string | null
          task_type?: string | null
          title?: string
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "recruiter_tasks_candidate_id_fkey"
            columns: ["candidate_id"]
            isOneToOne: false
            referencedRelation: "candidate_job_overview"
            referencedColumns: ["candidate_id"]
          },
          {
            foreignKeyName: "recruiter_tasks_candidate_id_fkey"
            columns: ["candidate_id"]
            isOneToOne: false
            referencedRelation: "candidates"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "recruiter_tasks_candidate_id_fkey"
            columns: ["candidate_id"]
            isOneToOne: false
            referencedRelation: "client_interviews_view"
            referencedColumns: ["candidate_id"]
          },
          {
            foreignKeyName: "recruiter_tasks_candidate_id_fkey"
            columns: ["candidate_id"]
            isOneToOne: false
            referencedRelation: "client_offers_view"
            referencedColumns: ["candidate_id"]
          },
        ]
      }
      recruiter_trust_levels: {
        Row: {
          activation_ratio: number | null
          activations_with_submission: number | null
          active_count: number | null
          created_at: string | null
          id: string
          level_changed_at: string | null
          max_active_slots: number | null
          placements_hired: number | null
          previous_level: string | null
          recruiter_id: string
          suspended_at: string | null
          suspended_reason: string | null
          total_activations: number | null
          trust_level: string
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          activation_ratio?: number | null
          activations_with_submission?: number | null
          active_count?: number | null
          created_at?: string | null
          id?: string
          level_changed_at?: string | null
          max_active_slots?: number | null
          placements_hired?: number | null
          previous_level?: string | null
          recruiter_id: string
          suspended_at?: string | null
          suspended_reason?: string | null
          total_activations?: number | null
          trust_level?: string
          updated_at?: string | null
        }
        Update: {
          activation_ratio?: number | null
          activations_with_submission?: number | null
          active_count?: number | null
          created_at?: string | null
          id?: string
          level_changed_at?: string | null
          max_active_slots?: number | null
          placements_hired?: number | null
          previous_level?: string | null
          recruiter_id?: string
          suspended_at?: string | null
          suspended_reason?: string | null
          total_activations?: number | null
          trust_level?: string
          updated_at?: string | null
        }
        Relationships: []
      }
      recruiter_verifications: {
        Row: {
          company_name: string | null
          contract_signed: boolean | null
          contract_signed_at: string | null
          contract_version: string | null
          created_at: string | null
          digital_signature: string | null
          iban: string | null
          id: string
          info_acknowledged: boolean | null
          info_acknowledged_at: string | null
          nda_accepted: boolean | null
          nda_accepted_at: string | null
          nda_version: string | null
          profile_complete: boolean | null
          profile_completed_at: string | null
          recruiter_id: string
          rejection_reason: string | null
          tax_id: string | null
          terms_accepted: boolean | null
          terms_accepted_at: string | null
          terms_version: string | null
          updated_at: string | null
          verification_status: string | null
          verified_at: string | null
          verified_by: string | null
        }
        ComputedFields: never
        Insert: {
          company_name?: string | null
          contract_signed?: boolean | null
          contract_signed_at?: string | null
          contract_version?: string | null
          created_at?: string | null
          digital_signature?: string | null
          iban?: string | null
          id?: string
          info_acknowledged?: boolean | null
          info_acknowledged_at?: string | null
          nda_accepted?: boolean | null
          nda_accepted_at?: string | null
          nda_version?: string | null
          profile_complete?: boolean | null
          profile_completed_at?: string | null
          recruiter_id: string
          rejection_reason?: string | null
          tax_id?: string | null
          terms_accepted?: boolean | null
          terms_accepted_at?: string | null
          terms_version?: string | null
          updated_at?: string | null
          verification_status?: string | null
          verified_at?: string | null
          verified_by?: string | null
        }
        Update: {
          company_name?: string | null
          contract_signed?: boolean | null
          contract_signed_at?: string | null
          contract_version?: string | null
          created_at?: string | null
          digital_signature?: string | null
          iban?: string | null
          id?: string
          info_acknowledged?: boolean | null
          info_acknowledged_at?: string | null
          nda_accepted?: boolean | null
          nda_accepted_at?: string | null
          nda_version?: string | null
          profile_complete?: boolean | null
          profile_completed_at?: string | null
          recruiter_id?: string
          rejection_reason?: string | null
          tax_id?: string | null
          terms_accepted?: boolean | null
          terms_accepted_at?: string | null
          terms_version?: string | null
          updated_at?: string | null
          verification_status?: string | null
          verified_at?: string | null
          verified_by?: string | null
        }
        Relationships: []
      }
      reference_requests: {
        Row: {
          access_token: string
          candidate_id: string
          created_at: string | null
          expires_at: string | null
          id: string
          reference_company: string | null
          reference_email: string
          reference_name: string
          reference_phone: string | null
          reference_position: string | null
          relationship: string | null
          reminder_sent_at: string | null
          requested_at: string | null
          requested_by: string
          responded_at: string | null
          status: string | null
          submission_id: string
        }
        ComputedFields: never
        Insert: {
          access_token: string
          candidate_id: string
          created_at?: string | null
          expires_at?: string | null
          id?: string
          reference_company?: string | null
          reference_email: string
          reference_name: string
          reference_phone?: string | null
          reference_position?: string | null
          relationship?: string | null
          reminder_sent_at?: string | null
          requested_at?: string | null
          requested_by: string
          responded_at?: string | null
          status?: string | null
          submission_id: string
        }
        Update: {
          access_token?: string
          candidate_id?: string
          created_at?: string | null
          expires_at?: string | null
          id?: string
          reference_company?: string | null
          reference_email?: string
          reference_name?: string
          reference_phone?: string | null
          reference_position?: string | null
          relationship?: string | null
          reminder_sent_at?: string | null
          requested_at?: string | null
          requested_by?: string
          responded_at?: string | null
          status?: string | null
          submission_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "reference_requests_candidate_id_fkey"
            columns: ["candidate_id"]
            isOneToOne: false
            referencedRelation: "candidate_job_overview"
            referencedColumns: ["candidate_id"]
          },
          {
            foreignKeyName: "reference_requests_candidate_id_fkey"
            columns: ["candidate_id"]
            isOneToOne: false
            referencedRelation: "candidates"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "reference_requests_candidate_id_fkey"
            columns: ["candidate_id"]
            isOneToOne: false
            referencedRelation: "client_interviews_view"
            referencedColumns: ["candidate_id"]
          },
          {
            foreignKeyName: "reference_requests_candidate_id_fkey"
            columns: ["candidate_id"]
            isOneToOne: false
            referencedRelation: "client_offers_view"
            referencedColumns: ["candidate_id"]
          },
        ]
      }
      reference_responses: {
        Row: {
          additional_comments: string | null
          ai_risk_flags: Json | null
          ai_summary: string | null
          areas_for_improvement: string[] | null
          communication: number | null
          created_at: string | null
          id: string
          leadership: number | null
          notable_achievements: string | null
          overall_performance: number | null
          recommendation_level: string | null
          reliability: number | null
          request_id: string
          strengths: string[] | null
          teamwork: number | null
          technical_skills: number | null
          working_style: string | null
          would_rehire: boolean | null
        }
        ComputedFields: never
        Insert: {
          additional_comments?: string | null
          ai_risk_flags?: Json | null
          ai_summary?: string | null
          areas_for_improvement?: string[] | null
          communication?: number | null
          created_at?: string | null
          id?: string
          leadership?: number | null
          notable_achievements?: string | null
          overall_performance?: number | null
          recommendation_level?: string | null
          reliability?: number | null
          request_id: string
          strengths?: string[] | null
          teamwork?: number | null
          technical_skills?: number | null
          working_style?: string | null
          would_rehire?: boolean | null
        }
        Update: {
          additional_comments?: string | null
          ai_risk_flags?: Json | null
          ai_summary?: string | null
          areas_for_improvement?: string[] | null
          communication?: number | null
          created_at?: string | null
          id?: string
          leadership?: number | null
          notable_achievements?: string | null
          overall_performance?: number | null
          recommendation_level?: string | null
          reliability?: number | null
          request_id?: string
          strengths?: string[] | null
          teamwork?: number | null
          technical_skills?: number | null
          working_style?: string | null
          would_rehire?: boolean | null
        }
        Relationships: [
          {
            foreignKeyName: "reference_responses_request_id_fkey"
            columns: ["request_id"]
            isOneToOne: false
            referencedRelation: "reference_requests"
            referencedColumns: ["id"]
          },
        ]
      }
      rejection_templates: {
        Row: {
          body: string
          created_at: string | null
          id: string
          include_alternatives: boolean | null
          include_feedback: boolean | null
          is_active: boolean | null
          name: string
          reason_category: string | null
          stage: string
          subject: string
        }
        ComputedFields: never
        Insert: {
          body: string
          created_at?: string | null
          id?: string
          include_alternatives?: boolean | null
          include_feedback?: boolean | null
          is_active?: boolean | null
          name: string
          reason_category?: string | null
          stage: string
          subject: string
        }
        Update: {
          body?: string
          created_at?: string | null
          id?: string
          include_alternatives?: boolean | null
          include_feedback?: boolean | null
          is_active?: boolean | null
          name?: string
          reason_category?: string | null
          stage?: string
          subject?: string
        }
        Relationships: []
      }
      rejections: {
        Row: {
          ai_improvement_suggestions: Json | null
          created_at: string | null
          custom_feedback: string | null
          id: string
          reason_category: string | null
          rejected_by: string
          rejection_reason: string | null
          rejection_stage: string
          sent_at: string | null
          sent_via: string[] | null
          submission_id: string
          template_id: string | null
        }
        ComputedFields: never
        Insert: {
          ai_improvement_suggestions?: Json | null
          created_at?: string | null
          custom_feedback?: string | null
          id?: string
          reason_category?: string | null
          rejected_by: string
          rejection_reason?: string | null
          rejection_stage: string
          sent_at?: string | null
          sent_via?: string[] | null
          submission_id: string
          template_id?: string | null
        }
        Update: {
          ai_improvement_suggestions?: Json | null
          created_at?: string | null
          custom_feedback?: string | null
          id?: string
          reason_category?: string | null
          rejected_by?: string
          rejection_reason?: string | null
          rejection_stage?: string
          sent_at?: string | null
          sent_via?: string[] | null
          submission_id?: string
          template_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "rejections_submission_id_fkey"
            columns: ["submission_id"]
            isOneToOne: false
            referencedRelation: "candidate_rankings"
            referencedColumns: ["submission_id"]
          },
          {
            foreignKeyName: "rejections_submission_id_fkey"
            columns: ["submission_id"]
            isOneToOne: false
            referencedRelation: "client_candidate_education_view"
            referencedColumns: ["submission_id"]
          },
          {
            foreignKeyName: "rejections_submission_id_fkey"
            columns: ["submission_id"]
            isOneToOne: false
            referencedRelation: "client_candidate_experiences_view"
            referencedColumns: ["submission_id"]
          },
          {
            foreignKeyName: "rejections_submission_id_fkey"
            columns: ["submission_id"]
            isOneToOne: false
            referencedRelation: "client_candidate_interview_view"
            referencedColumns: ["submission_id"]
          },
          {
            foreignKeyName: "rejections_submission_id_fkey"
            columns: ["submission_id"]
            isOneToOne: false
            referencedRelation: "client_candidate_view"
            referencedColumns: ["submission_id"]
          },
          {
            foreignKeyName: "rejections_submission_id_fkey"
            columns: ["submission_id"]
            isOneToOne: false
            referencedRelation: "client_submissions_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "rejections_submission_id_fkey"
            columns: ["submission_id"]
            isOneToOne: false
            referencedRelation: "submissions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "rejections_template_id_fkey"
            columns: ["template_id"]
            isOneToOne: false
            referencedRelation: "rejection_templates"
            referencedColumns: ["id"]
          },
        ]
      }
      research_assignments: {
        Row: {
          active_days_used: number
          assigned_recruiter_id: string | null
          bounty_cents: number
          claim_id: string
          created_at: string
          ended_at: string | null
          id: string
          job_id: string | null
          last_counted_on: string | null
          max_active_days: number
          original_recruiter_id: string | null
          pause_reason: string | null
          paused_since: string | null
          placement_id: string
          started_on: string | null
          status: string
          succeeded_at: string | null
          succeeded_placement_id: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          active_days_used?: number
          assigned_recruiter_id?: string | null
          bounty_cents: number
          claim_id: string
          created_at?: string
          ended_at?: string | null
          id?: string
          job_id?: string | null
          last_counted_on?: string | null
          max_active_days: number
          original_recruiter_id?: string | null
          pause_reason?: string | null
          paused_since?: string | null
          placement_id: string
          started_on?: string | null
          status?: string
          succeeded_at?: string | null
          succeeded_placement_id?: string | null
          updated_at?: string
        }
        Update: {
          active_days_used?: number
          assigned_recruiter_id?: string | null
          bounty_cents?: number
          claim_id?: string
          created_at?: string
          ended_at?: string | null
          id?: string
          job_id?: string | null
          last_counted_on?: string | null
          max_active_days?: number
          original_recruiter_id?: string | null
          pause_reason?: string | null
          paused_since?: string | null
          placement_id?: string
          started_on?: string | null
          status?: string
          succeeded_at?: string | null
          succeeded_placement_id?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "research_assignments_claim_id_fkey"
            columns: ["claim_id"]
            isOneToOne: true
            referencedRelation: "continuity_claims"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "research_assignments_job_id_fkey"
            columns: ["job_id"]
            isOneToOne: false
            referencedRelation: "jobs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "research_assignments_job_id_fkey"
            columns: ["job_id"]
            isOneToOne: false
            referencedRelation: "recruiter_jobs_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "research_assignments_placement_id_fkey"
            columns: ["placement_id"]
            isOneToOne: false
            referencedRelation: "client_placements_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "research_assignments_placement_id_fkey"
            columns: ["placement_id"]
            isOneToOne: false
            referencedRelation: "placements"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "research_assignments_placement_id_fkey"
            columns: ["placement_id"]
            isOneToOne: false
            referencedRelation: "recruiter_placements_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "research_assignments_succeeded_placement_id_fkey"
            columns: ["succeeded_placement_id"]
            isOneToOne: false
            referencedRelation: "client_placements_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "research_assignments_succeeded_placement_id_fkey"
            columns: ["succeeded_placement_id"]
            isOneToOne: false
            referencedRelation: "placements"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "research_assignments_succeeded_placement_id_fkey"
            columns: ["succeeded_placement_id"]
            isOneToOne: false
            referencedRelation: "recruiter_placements_view"
            referencedColumns: ["id"]
          },
        ]
      }
      research_offers: {
        Row: {
          answered_at: string | null
          answered_by: string | null
          created_at: string
          decided_at: string
          decided_by: string | null
          decision: string
          id: string
          invoice_id: string | null
          note: string | null
          placement_id: string
          price_cents: number | null
          status: string
          valid_until: string | null
        }
        ComputedFields: never
        Insert: {
          answered_at?: string | null
          answered_by?: string | null
          created_at?: string
          decided_at?: string
          decided_by?: string | null
          decision: string
          id?: string
          invoice_id?: string | null
          note?: string | null
          placement_id: string
          price_cents?: number | null
          status?: string
          valid_until?: string | null
        }
        Update: {
          answered_at?: string | null
          answered_by?: string | null
          created_at?: string
          decided_at?: string
          decided_by?: string | null
          decision?: string
          id?: string
          invoice_id?: string | null
          note?: string | null
          placement_id?: string
          price_cents?: number | null
          status?: string
          valid_until?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "research_offers_placement_id_fkey"
            columns: ["placement_id"]
            isOneToOne: true
            referencedRelation: "client_placements_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "research_offers_placement_id_fkey"
            columns: ["placement_id"]
            isOneToOne: true
            referencedRelation: "placements"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "research_offers_placement_id_fkey"
            columns: ["placement_id"]
            isOneToOne: true
            referencedRelation: "recruiter_placements_view"
            referencedColumns: ["id"]
          },
        ]
      }
      routing_cache: {
        Row: {
          cached_at: string | null
          dest_lat: number
          dest_lng: number
          distance_km: number | null
          duration_minutes: number
          expires_at: string | null
          id: string
          mode: string
          origin_lat: number
          origin_lng: number
        }
        ComputedFields: never
        Insert: {
          cached_at?: string | null
          dest_lat: number
          dest_lng: number
          distance_km?: number | null
          duration_minutes: number
          expires_at?: string | null
          id?: string
          mode?: string
          origin_lat: number
          origin_lng: number
        }
        Update: {
          cached_at?: string | null
          dest_lat?: number
          dest_lng?: number
          distance_km?: number | null
          duration_minutes?: number
          expires_at?: string | null
          id?: string
          mode?: string
          origin_lat?: number
          origin_lng?: number
        }
        Relationships: []
      }
      scorecard_evaluations: {
        Row: {
          created_at: string | null
          evaluator_id: string
          id: string
          interview_id: string
          notes: string | null
          scorecard_id: string
          scores: Json | null
          total_score: number | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          evaluator_id: string
          id?: string
          interview_id: string
          notes?: string | null
          scorecard_id: string
          scores?: Json | null
          total_score?: number | null
        }
        Update: {
          created_at?: string | null
          evaluator_id?: string
          id?: string
          interview_id?: string
          notes?: string | null
          scorecard_id?: string
          scores?: Json | null
          total_score?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "scorecard_evaluations_interview_id_fkey"
            columns: ["interview_id"]
            isOneToOne: false
            referencedRelation: "client_interviews_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "scorecard_evaluations_interview_id_fkey"
            columns: ["interview_id"]
            isOneToOne: false
            referencedRelation: "interviews"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "scorecard_evaluations_scorecard_id_fkey"
            columns: ["scorecard_id"]
            isOneToOne: false
            referencedRelation: "job_scorecards"
            referencedColumns: ["id"]
          },
        ]
      }
      skill_synonyms: {
        Row: {
          active: boolean | null
          bidirectional: boolean | null
          canonical_name: string
          category: string | null
          confidence: number | null
          created_at: string | null
          id: string
          synonym: string
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          active?: boolean | null
          bidirectional?: boolean | null
          canonical_name: string
          category?: string | null
          confidence?: number | null
          created_at?: string | null
          id?: string
          synonym: string
          updated_at?: string | null
        }
        Update: {
          active?: boolean | null
          bidirectional?: boolean | null
          canonical_name?: string
          category?: string | null
          confidence?: number | null
          created_at?: string | null
          id?: string
          synonym?: string
          updated_at?: string | null
        }
        Relationships: []
      }
      skill_taxonomy: {
        Row: {
          aliases: string[] | null
          canonical_name: string
          category: string | null
          cluster_id: string | null
          core_prereqs: string[] | null
          created_at: string | null
          id: string
          parent_skill_id: string | null
          related_skills: string[] | null
          seniority_weight: number | null
          support_prereqs: string[] | null
          transferability_from: Json | null
          updated_at: string | null
          weight: number | null
        }
        ComputedFields: never
        Insert: {
          aliases?: string[] | null
          canonical_name: string
          category?: string | null
          cluster_id?: string | null
          core_prereqs?: string[] | null
          created_at?: string | null
          id?: string
          parent_skill_id?: string | null
          related_skills?: string[] | null
          seniority_weight?: number | null
          support_prereqs?: string[] | null
          transferability_from?: Json | null
          updated_at?: string | null
          weight?: number | null
        }
        Update: {
          aliases?: string[] | null
          canonical_name?: string
          category?: string | null
          cluster_id?: string | null
          core_prereqs?: string[] | null
          created_at?: string | null
          id?: string
          parent_skill_id?: string | null
          related_skills?: string[] | null
          seniority_weight?: number | null
          support_prereqs?: string[] | null
          transferability_from?: Json | null
          updated_at?: string | null
          weight?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "skill_taxonomy_parent_skill_id_fkey"
            columns: ["parent_skill_id"]
            isOneToOne: false
            referencedRelation: "skill_taxonomy"
            referencedColumns: ["id"]
          },
        ]
      }
      sla_deadlines: {
        Row: {
          breached_at: string | null
          completed_at: string | null
          created_at: string | null
          deadline_at: string
          entity_id: string
          entity_type: string
          id: string
          last_reminder_at: string | null
          reminders_sent: number | null
          responsible_user_id: string
          sla_rule_id: string | null
          started_at: string | null
          status: string | null
          warning_at: string | null
        }
        ComputedFields: never
        Insert: {
          breached_at?: string | null
          completed_at?: string | null
          created_at?: string | null
          deadline_at: string
          entity_id: string
          entity_type: string
          id?: string
          last_reminder_at?: string | null
          reminders_sent?: number | null
          responsible_user_id: string
          sla_rule_id?: string | null
          started_at?: string | null
          status?: string | null
          warning_at?: string | null
        }
        Update: {
          breached_at?: string | null
          completed_at?: string | null
          created_at?: string | null
          deadline_at?: string
          entity_id?: string
          entity_type?: string
          id?: string
          last_reminder_at?: string | null
          reminders_sent?: number | null
          responsible_user_id?: string
          sla_rule_id?: string | null
          started_at?: string | null
          status?: string | null
          warning_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "sla_deadlines_sla_rule_id_fkey"
            columns: ["sla_rule_id"]
            isOneToOne: false
            referencedRelation: "sla_rules"
            referencedColumns: ["id"]
          },
        ]
      }
      sla_rules: {
        Row: {
          applicable_to: string | null
          created_at: string | null
          deadline_action: string | null
          deadline_hours: number
          entity_type: string
          escalate_to: string | null
          id: string
          is_active: boolean | null
          phase: string
          priority: number | null
          rule_name: string
          warning_action: string | null
          warning_hours: number | null
        }
        ComputedFields: never
        Insert: {
          applicable_to?: string | null
          created_at?: string | null
          deadline_action?: string | null
          deadline_hours: number
          entity_type: string
          escalate_to?: string | null
          id?: string
          is_active?: boolean | null
          phase: string
          priority?: number | null
          rule_name: string
          warning_action?: string | null
          warning_hours?: number | null
        }
        Update: {
          applicable_to?: string | null
          created_at?: string | null
          deadline_action?: string | null
          deadline_hours?: number
          entity_type?: string
          escalate_to?: string | null
          id?: string
          is_active?: boolean | null
          phase?: string
          priority?: number | null
          rule_name?: string
          warning_action?: string | null
          warning_hours?: number | null
        }
        Relationships: []
      }
      stripe_accounts: {
        Row: {
          account_type: string | null
          charges_enabled: boolean | null
          created_at: string | null
          details_submitted: boolean | null
          id: string
          onboarding_complete: boolean | null
          payouts_enabled: boolean | null
          stripe_account_id: string
          updated_at: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          account_type?: string | null
          charges_enabled?: boolean | null
          created_at?: string | null
          details_submitted?: boolean | null
          id?: string
          onboarding_complete?: boolean | null
          payouts_enabled?: boolean | null
          stripe_account_id: string
          updated_at?: string | null
          user_id: string
        }
        Update: {
          account_type?: string | null
          charges_enabled?: boolean | null
          created_at?: string | null
          details_submitted?: boolean | null
          id?: string
          onboarding_complete?: boolean | null
          payouts_enabled?: boolean | null
          stripe_account_id?: string
          updated_at?: string | null
          user_id?: string
        }
        Relationships: []
      }
      submissions: {
        Row: {
          candidate_id: string
          client_notes: string | null
          company_revealed: boolean | null
          company_revealed_at: string | null
          consent_confirmed: boolean | null
          consent_confirmed_at: string | null
          consent_document_url: string | null
          criteria_assessment: Json | null
          cv_document_id: string | null
          fit_overrides: Json | null
          full_access_granted: boolean | null
          full_access_granted_at: string | null
          id: string
          identity_revealed: boolean | null
          identity_unlocked: boolean | null
          job_id: string
          match_policy: string | null
          match_score: number | null
          opt_in_requested_at: string | null
          opt_in_response: string | null
          recruiter_id: string
          recruiter_notes: string | null
          rejection_reason: string | null
          revealed_at: string | null
          stage: string | null
          status: string | null
          submitted_at: string
          unlocked_at: string | null
          unlocked_by: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          candidate_id: string
          client_notes?: string | null
          company_revealed?: boolean | null
          company_revealed_at?: string | null
          consent_confirmed?: boolean | null
          consent_confirmed_at?: string | null
          consent_document_url?: string | null
          criteria_assessment?: Json | null
          cv_document_id?: string | null
          fit_overrides?: Json | null
          full_access_granted?: boolean | null
          full_access_granted_at?: string | null
          id?: string
          identity_revealed?: boolean | null
          identity_unlocked?: boolean | null
          job_id: string
          match_policy?: string | null
          match_score?: number | null
          opt_in_requested_at?: string | null
          opt_in_response?: string | null
          recruiter_id: string
          recruiter_notes?: string | null
          rejection_reason?: string | null
          revealed_at?: string | null
          stage?: string | null
          status?: string | null
          submitted_at?: string
          unlocked_at?: string | null
          unlocked_by?: string | null
          updated_at?: string
        }
        Update: {
          candidate_id?: string
          client_notes?: string | null
          company_revealed?: boolean | null
          company_revealed_at?: string | null
          consent_confirmed?: boolean | null
          consent_confirmed_at?: string | null
          consent_document_url?: string | null
          criteria_assessment?: Json | null
          cv_document_id?: string | null
          fit_overrides?: Json | null
          full_access_granted?: boolean | null
          full_access_granted_at?: string | null
          id?: string
          identity_revealed?: boolean | null
          identity_unlocked?: boolean | null
          job_id?: string
          match_policy?: string | null
          match_score?: number | null
          opt_in_requested_at?: string | null
          opt_in_response?: string | null
          recruiter_id?: string
          recruiter_notes?: string | null
          rejection_reason?: string | null
          revealed_at?: string | null
          stage?: string | null
          status?: string | null
          submitted_at?: string
          unlocked_at?: string | null
          unlocked_by?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "submissions_candidate_id_fkey"
            columns: ["candidate_id"]
            isOneToOne: false
            referencedRelation: "candidate_job_overview"
            referencedColumns: ["candidate_id"]
          },
          {
            foreignKeyName: "submissions_candidate_id_fkey"
            columns: ["candidate_id"]
            isOneToOne: false
            referencedRelation: "candidates"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "submissions_candidate_id_fkey"
            columns: ["candidate_id"]
            isOneToOne: false
            referencedRelation: "client_interviews_view"
            referencedColumns: ["candidate_id"]
          },
          {
            foreignKeyName: "submissions_candidate_id_fkey"
            columns: ["candidate_id"]
            isOneToOne: false
            referencedRelation: "client_offers_view"
            referencedColumns: ["candidate_id"]
          },
          {
            foreignKeyName: "submissions_cv_document_id_fkey"
            columns: ["cv_document_id"]
            isOneToOne: false
            referencedRelation: "candidate_documents"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "submissions_job_id_fkey"
            columns: ["job_id"]
            isOneToOne: false
            referencedRelation: "jobs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "submissions_job_id_fkey"
            columns: ["job_id"]
            isOneToOne: false
            referencedRelation: "recruiter_jobs_view"
            referencedColumns: ["id"]
          },
        ]
      }
      talent_alerts: {
        Row: {
          created_at: string | null
          id: string
          job_id: string
          match_reasons: Json | null
          match_score: number | null
          status: string | null
          talent_pool_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          id?: string
          job_id: string
          match_reasons?: Json | null
          match_score?: number | null
          status?: string | null
          talent_pool_id: string
        }
        Update: {
          created_at?: string | null
          id?: string
          job_id?: string
          match_reasons?: Json | null
          match_score?: number | null
          status?: string | null
          talent_pool_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "talent_alerts_job_id_fkey"
            columns: ["job_id"]
            isOneToOne: false
            referencedRelation: "jobs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "talent_alerts_job_id_fkey"
            columns: ["job_id"]
            isOneToOne: false
            referencedRelation: "recruiter_jobs_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "talent_alerts_talent_pool_id_fkey"
            columns: ["talent_pool_id"]
            isOneToOne: false
            referencedRelation: "talent_pool"
            referencedColumns: ["id"]
          },
        ]
      }
      talent_pool: {
        Row: {
          added_reason: string | null
          availability: string | null
          candidate_id: string
          change_readiness: string | null
          consent_at: string | null
          consent_source: string | null
          contact_frequency: string | null
          created_at: string | null
          experience_years: number | null
          id: string
          is_active: boolean | null
          last_contacted_at: string | null
          next_contact_at: string | null
          notes: string | null
          opted_out_at: string | null
          pool_id: string | null
          pool_type: string | null
          preferred_locations: string[] | null
          preferred_roles: string[] | null
          recruiter_id: string
          retention_until: string | null
          salary_expectation_max: number | null
          salary_expectation_min: number | null
          skills_snapshot: Json | null
          source_submission_id: string | null
          tags: string[] | null
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          added_reason?: string | null
          availability?: string | null
          candidate_id: string
          change_readiness?: string | null
          consent_at?: string | null
          consent_source?: string | null
          contact_frequency?: string | null
          created_at?: string | null
          experience_years?: number | null
          id?: string
          is_active?: boolean | null
          last_contacted_at?: string | null
          next_contact_at?: string | null
          notes?: string | null
          opted_out_at?: string | null
          pool_id?: string | null
          pool_type?: string | null
          preferred_locations?: string[] | null
          preferred_roles?: string[] | null
          recruiter_id: string
          retention_until?: string | null
          salary_expectation_max?: number | null
          salary_expectation_min?: number | null
          skills_snapshot?: Json | null
          source_submission_id?: string | null
          tags?: string[] | null
          updated_at?: string | null
        }
        Update: {
          added_reason?: string | null
          availability?: string | null
          candidate_id?: string
          change_readiness?: string | null
          consent_at?: string | null
          consent_source?: string | null
          contact_frequency?: string | null
          created_at?: string | null
          experience_years?: number | null
          id?: string
          is_active?: boolean | null
          last_contacted_at?: string | null
          next_contact_at?: string | null
          notes?: string | null
          opted_out_at?: string | null
          pool_id?: string | null
          pool_type?: string | null
          preferred_locations?: string[] | null
          preferred_roles?: string[] | null
          recruiter_id?: string
          retention_until?: string | null
          salary_expectation_max?: number | null
          salary_expectation_min?: number | null
          skills_snapshot?: Json | null
          source_submission_id?: string | null
          tags?: string[] | null
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "talent_pool_candidate_id_fkey"
            columns: ["candidate_id"]
            isOneToOne: false
            referencedRelation: "candidate_job_overview"
            referencedColumns: ["candidate_id"]
          },
          {
            foreignKeyName: "talent_pool_candidate_id_fkey"
            columns: ["candidate_id"]
            isOneToOne: false
            referencedRelation: "candidates"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "talent_pool_candidate_id_fkey"
            columns: ["candidate_id"]
            isOneToOne: false
            referencedRelation: "client_interviews_view"
            referencedColumns: ["candidate_id"]
          },
          {
            foreignKeyName: "talent_pool_candidate_id_fkey"
            columns: ["candidate_id"]
            isOneToOne: false
            referencedRelation: "client_offers_view"
            referencedColumns: ["candidate_id"]
          },
          {
            foreignKeyName: "talent_pool_pool_id_fkey"
            columns: ["pool_id"]
            isOneToOne: false
            referencedRelation: "talent_pools"
            referencedColumns: ["id"]
          },
        ]
      }
      talent_pools: {
        Row: {
          archived_at: string | null
          created_at: string
          default_frequency: string
          description: string | null
          id: string
          name: string
          recruiter_id: string
        }
        ComputedFields: never
        Insert: {
          archived_at?: string | null
          created_at?: string
          default_frequency?: string
          description?: string | null
          id?: string
          name: string
          recruiter_id: string
        }
        Update: {
          archived_at?: string | null
          created_at?: string
          default_frequency?: string
          description?: string | null
          id?: string
          name?: string
          recruiter_id?: string
        }
        Relationships: []
      }
      task_mail_log: {
        Row: {
          audience: string
          mailed_at: string | null
          seen_at: string
          silent: boolean
          task_key: string
          title: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          audience: string
          mailed_at?: string | null
          seen_at?: string
          silent?: boolean
          task_key: string
          title?: string | null
          user_id: string
        }
        Update: {
          audience?: string
          mailed_at?: string | null
          seen_at?: string
          silent?: boolean
          task_key?: string
          title?: string | null
          user_id?: string
        }
        Relationships: []
      }
      task_mail_settings: {
        Row: {
          enabled: boolean
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          enabled?: boolean
          updated_at?: string
          user_id: string
        }
        Update: {
          enabled?: boolean
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      task_mail_users: {
        Row: {
          audience: string
          started_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          audience: string
          started_at?: string
          user_id: string
        }
        Update: {
          audience?: string
          started_at?: string
          user_id?: string
        }
        Relationships: []
      }
      tech_domains: {
        Row: {
          active: boolean | null
          created_at: string | null
          display_name: string
          display_name_de: string | null
          domain_key: string
          id: string
          incompatible_with: string[] | null
          primary_skills: string[] | null
          secondary_skills: string[] | null
          title_keywords: string[] | null
          transferable_to: string[] | null
          updated_at: string | null
          weight: number | null
        }
        ComputedFields: never
        Insert: {
          active?: boolean | null
          created_at?: string | null
          display_name: string
          display_name_de?: string | null
          domain_key: string
          id?: string
          incompatible_with?: string[] | null
          primary_skills?: string[] | null
          secondary_skills?: string[] | null
          title_keywords?: string[] | null
          transferable_to?: string[] | null
          updated_at?: string | null
          weight?: number | null
        }
        Update: {
          active?: boolean | null
          created_at?: string | null
          display_name?: string
          display_name_de?: string | null
          domain_key?: string
          id?: string
          incompatible_with?: string[] | null
          primary_skills?: string[] | null
          secondary_skills?: string[] | null
          title_keywords?: string[] | null
          transferable_to?: string[] | null
          updated_at?: string | null
          weight?: number | null
        }
        Relationships: []
      }
      usage_active_days: {
        Row: {
          created_at: string
          day: string
          role: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          day: string
          role?: string | null
          user_id: string
        }
        Update: {
          created_at?: string
          day?: string
          role?: string | null
          user_id?: string
        }
        Relationships: []
      }
      usage_consents: {
        Row: {
          aktion: string
          created_at: string
          einwilligung_id: string
          fassung: number
          id: string
          marketing: boolean | null
          ort: string
          sprache: string | null
          statistik: boolean
          verbessern: boolean
        }
        ComputedFields: never
        Insert: {
          aktion: string
          created_at?: string
          einwilligung_id: string
          fassung: number
          id?: string
          marketing?: boolean | null
          ort: string
          sprache?: string | null
          statistik: boolean
          verbessern: boolean
        }
        Update: {
          aktion?: string
          created_at?: string
          einwilligung_id?: string
          fassung?: number
          id?: string
          marketing?: boolean | null
          ort?: string
          sprache?: string | null
          statistik?: boolean
          verbessern?: boolean
        }
        Relationships: []
      }
      user_behavior_scores: {
        Row: {
          avg_response_time_hours: number | null
          behavior_class: string | null
          calculated_at: string | null
          created_at: string | null
          ghost_rate: number | null
          id: string
          interview_show_rate: number | null
          response_count: number | null
          risk_score: number | null
          sla_compliance_rate: number | null
          updated_at: string | null
          user_id: string
          user_type: string
        }
        ComputedFields: never
        Insert: {
          avg_response_time_hours?: number | null
          behavior_class?: string | null
          calculated_at?: string | null
          created_at?: string | null
          ghost_rate?: number | null
          id?: string
          interview_show_rate?: number | null
          response_count?: number | null
          risk_score?: number | null
          sla_compliance_rate?: number | null
          updated_at?: string | null
          user_id: string
          user_type: string
        }
        Update: {
          avg_response_time_hours?: number | null
          behavior_class?: string | null
          calculated_at?: string | null
          created_at?: string | null
          ghost_rate?: number | null
          id?: string
          interview_show_rate?: number | null
          response_count?: number | null
          risk_score?: number | null
          sla_compliance_rate?: number | null
          updated_at?: string | null
          user_id?: string
          user_type?: string
        }
        Relationships: []
      }
      user_integrations: {
        Row: {
          access_token: string
          connected_at: string | null
          email: string | null
          id: string
          metadata: Json | null
          provider: string
          refresh_token: string | null
          token_expires_at: string | null
          updated_at: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          access_token: string
          connected_at?: string | null
          email?: string | null
          id?: string
          metadata?: Json | null
          provider: string
          refresh_token?: string | null
          token_expires_at?: string | null
          updated_at?: string | null
          user_id: string
        }
        Update: {
          access_token?: string
          connected_at?: string | null
          email?: string | null
          id?: string
          metadata?: Json | null
          provider?: string
          refresh_token?: string | null
          token_expires_at?: string | null
          updated_at?: string | null
          user_id?: string
        }
        Relationships: []
      }
      user_roles: {
        Row: {
          created_at: string
          custom_fee_percentage: number | null
          id: string
          role: Database["public"]["Enums"]["app_role"]
          status: string | null
          suspended_at: string | null
          suspension_reason: string | null
          user_id: string
          verified: boolean | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          custom_fee_percentage?: number | null
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          status?: string | null
          suspended_at?: string | null
          suspension_reason?: string | null
          user_id: string
          verified?: boolean | null
        }
        Update: {
          created_at?: string
          custom_fee_percentage?: number | null
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          status?: string | null
          suspended_at?: string | null
          suspension_reason?: string | null
          user_id?: string
          verified?: boolean | null
        }
        Relationships: []
      }
      website_chat_nachrichten: {
        Row: {
          chat_id: string
          created_at: string
          id: string
          text: string
          von: string
          von_user: string | null
        }
        ComputedFields: never
        Insert: {
          chat_id: string
          created_at?: string
          id?: string
          text: string
          von: string
          von_user?: string | null
        }
        Update: {
          chat_id?: string
          created_at?: string
          id?: string
          text?: string
          von?: string
          von_user?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "website_chat_nachrichten_chat_id_fkey"
            columns: ["chat_id"]
            isOneToOne: false
            referencedRelation: "website_chats"
            referencedColumns: ["id"]
          },
        ]
      }
      website_chats: {
        Row: {
          created_at: string
          email: string | null
          id: string
          kennung_hash: string
          land: string | null
          letzte_at: string
          name: string | null
          seite: string | null
          sprache: string | null
          status: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          email?: string | null
          id?: string
          kennung_hash: string
          land?: string | null
          letzte_at?: string
          name?: string | null
          seite?: string | null
          sprache?: string | null
          status?: string
        }
        Update: {
          created_at?: string
          email?: string | null
          id?: string
          kennung_hash?: string
          land?: string | null
          letzte_at?: string
          name?: string | null
          seite?: string | null
          sprache?: string | null
          status?: string
        }
        Relationships: []
      }
      zentrale_aufgaben: {
        Row: {
          angelegt_von: string | null
          created_at: string
          erledigt_am: string | null
          faellig_am: string | null
          id: string
          notiz: string | null
          quelle: string
          titel: string
          updated_at: string
          wartet_auf: string | null
          zustand: string
        }
        ComputedFields: never
        Insert: {
          angelegt_von?: string | null
          created_at?: string
          erledigt_am?: string | null
          faellig_am?: string | null
          id?: string
          notiz?: string | null
          quelle?: string
          titel: string
          updated_at?: string
          wartet_auf?: string | null
          zustand?: string
        }
        Update: {
          angelegt_von?: string | null
          created_at?: string
          erledigt_am?: string | null
          faellig_am?: string | null
          id?: string
          notiz?: string | null
          quelle?: string
          titel?: string
          updated_at?: string
          wartet_auf?: string | null
          zustand?: string
        }
        Relationships: []
      }
      zentrale_eintraege: {
        Row: {
          kennzahl: string
          quelle: string
          tag: string
          updated_at: string
          wert: number
        }
        ComputedFields: never
        Insert: {
          kennzahl: string
          quelle?: string
          tag: string
          updated_at?: string
          wert?: number
        }
        Update: {
          kennzahl?: string
          quelle?: string
          tag?: string
          updated_at?: string
          wert?: number
        }
        Relationships: []
      }
      zentrale_meilensteine: {
        Row: {
          notiz: string | null
          schluessel: string
          updated_at: string
          zustand: string
        }
        ComputedFields: never
        Insert: {
          notiz?: string | null
          schluessel: string
          updated_at?: string
          zustand?: string
        }
        Update: {
          notiz?: string | null
          schluessel?: string
          updated_at?: string
          zustand?: string
        }
        Relationships: []
      }
    }
    Views: {
      candidate_job_overview: {
        Row: {
          active_submissions: number | null
          candidate_id: string | null
          email: string | null
          full_name: string | null
          jobs: Json | null
          preferred_channel: string | null
          recruiter_id: string | null
          total_submissions: number | null
        }
        ComputedFields: never
        Relationships: []
      }
      candidate_rankings: {
        Row: {
          candidate_id: string | null
          closing_probability: number | null
          confidence_score: number | null
          engagement_level: string | null
          full_name: string | null
          interview_readiness_score: number | null
          job_id: string | null
          match_score: number | null
          overall_rank_score: number | null
          rank_position: number | null
          status: string | null
          submission_id: string | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "submissions_candidate_id_fkey"
            columns: ["candidate_id"]
            isOneToOne: false
            referencedRelation: "candidate_job_overview"
            referencedColumns: ["candidate_id"]
          },
          {
            foreignKeyName: "submissions_candidate_id_fkey"
            columns: ["candidate_id"]
            isOneToOne: false
            referencedRelation: "candidates"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "submissions_candidate_id_fkey"
            columns: ["candidate_id"]
            isOneToOne: false
            referencedRelation: "client_interviews_view"
            referencedColumns: ["candidate_id"]
          },
          {
            foreignKeyName: "submissions_candidate_id_fkey"
            columns: ["candidate_id"]
            isOneToOne: false
            referencedRelation: "client_offers_view"
            referencedColumns: ["candidate_id"]
          },
          {
            foreignKeyName: "submissions_job_id_fkey"
            columns: ["job_id"]
            isOneToOne: false
            referencedRelation: "jobs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "submissions_job_id_fkey"
            columns: ["job_id"]
            isOneToOne: false
            referencedRelation: "recruiter_jobs_view"
            referencedColumns: ["id"]
          },
        ]
      }
      client_candidate_education_view: {
        Row: {
          degree: string | null
          field_of_study: string | null
          graduation_year: number | null
          id: string | null
          institution: string | null
          sort_order: number | null
          submission_id: string | null
        }
        ComputedFields: never
        Relationships: []
      }
      client_candidate_experiences_view: {
        Row: {
          candidate_id: string | null
          company_name: string | null
          description: string | null
          end_date: string | null
          id: string | null
          identity_unlocked: boolean | null
          is_current: boolean | null
          job_title: string | null
          sort_order: number | null
          start_date: string | null
          submission_id: string | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "candidate_experiences_candidate_id_fkey"
            columns: ["candidate_id"]
            isOneToOne: false
            referencedRelation: "candidate_job_overview"
            referencedColumns: ["candidate_id"]
          },
          {
            foreignKeyName: "candidate_experiences_candidate_id_fkey"
            columns: ["candidate_id"]
            isOneToOne: false
            referencedRelation: "candidates"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "candidate_experiences_candidate_id_fkey"
            columns: ["candidate_id"]
            isOneToOne: false
            referencedRelation: "client_interviews_view"
            referencedColumns: ["candidate_id"]
          },
          {
            foreignKeyName: "candidate_experiences_candidate_id_fkey"
            columns: ["candidate_id"]
            isOneToOne: false
            referencedRelation: "client_offers_view"
            referencedColumns: ["candidate_id"]
          },
        ]
      }
      client_candidate_interview_view: {
        Row: {
          change_motivation: string | null
          change_motivation_tags: string[] | null
          earliest_start_date: string | null
          interview_date: string | null
          interview_type: string | null
          job_id: string | null
          leadership_also_functional: boolean | null
          leadership_functional_size: number | null
          leadership_scope: string | null
          leadership_team_size: number | null
          notice_period: string | null
          offer_requirements: string[] | null
          salary_wish: string | null
          submission_id: string | null
          why_now: string | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "submissions_job_id_fkey"
            columns: ["job_id"]
            isOneToOne: false
            referencedRelation: "jobs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "submissions_job_id_fkey"
            columns: ["job_id"]
            isOneToOne: false
            referencedRelation: "recruiter_jobs_view"
            referencedColumns: ["id"]
          },
        ]
      }
      client_candidate_view: {
        Row: {
          availability_date: string | null
          candidate_id: string | null
          candidate_role: string | null
          certifications: string[] | null
          city: string | null
          client_id: string | null
          cv_ai_summary: string | null
          cv_url: string | null
          email: string | null
          experience_band: string | null
          experience_years: number | null
          full_name: string | null
          identity_unlocked: boolean | null
          industry_experience: Json | null
          job_company_name: string | null
          job_id: string | null
          job_industry: string | null
          job_title: string | null
          language_skills: Json | null
          linkedin_url: string | null
          match_score: number | null
          notice_period: string | null
          organization_id: string | null
          phone: string | null
          recruiter_notes: string | null
          region_broad: string | null
          relocation_willing: boolean | null
          remote_days_preferred: number | null
          remote_preference: string | null
          salary_band: string | null
          seniority: string | null
          skills: string[] | null
          stage: string | null
          status: string | null
          submission_id: string | null
          submitted_at: string | null
          target_roles: Json | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "jobs_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "submissions_candidate_id_fkey"
            columns: ["candidate_id"]
            isOneToOne: false
            referencedRelation: "candidate_job_overview"
            referencedColumns: ["candidate_id"]
          },
          {
            foreignKeyName: "submissions_candidate_id_fkey"
            columns: ["candidate_id"]
            isOneToOne: false
            referencedRelation: "candidates"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "submissions_candidate_id_fkey"
            columns: ["candidate_id"]
            isOneToOne: false
            referencedRelation: "client_interviews_view"
            referencedColumns: ["candidate_id"]
          },
          {
            foreignKeyName: "submissions_candidate_id_fkey"
            columns: ["candidate_id"]
            isOneToOne: false
            referencedRelation: "client_offers_view"
            referencedColumns: ["candidate_id"]
          },
          {
            foreignKeyName: "submissions_job_id_fkey"
            columns: ["job_id"]
            isOneToOne: false
            referencedRelation: "jobs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "submissions_job_id_fkey"
            columns: ["job_id"]
            isOneToOne: false
            referencedRelation: "recruiter_jobs_view"
            referencedColumns: ["id"]
          },
        ]
      }
      client_fit_assessment_view: {
        Row: {
          bonus_qualifications: Json | null
          candidate_id: string | null
          career_trajectory: Json | null
          created_at: string | null
          dimension_scores: Json | null
          executive_summary: string | null
          gap_analysis: Json | null
          generated_at: string | null
          generated_by: string | null
          generation_time_ms: number | null
          id: string | null
          identity_unlocked: boolean | null
          implicit_competencies: Json | null
          input_data_hash: string | null
          job_id: string | null
          model_used: string | null
          motivation_fit: Json | null
          overall_score: number | null
          overall_verdict: string | null
          prompt_version: string | null
          rejection_reasoning: string | null
          requirement_assessments: Json | null
          submission_id: string | null
          updated_at: string | null
          verdict_confidence: string | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "candidate_fit_assessments_candidate_id_fkey"
            columns: ["candidate_id"]
            isOneToOne: false
            referencedRelation: "candidate_job_overview"
            referencedColumns: ["candidate_id"]
          },
          {
            foreignKeyName: "candidate_fit_assessments_candidate_id_fkey"
            columns: ["candidate_id"]
            isOneToOne: false
            referencedRelation: "candidates"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "candidate_fit_assessments_candidate_id_fkey"
            columns: ["candidate_id"]
            isOneToOne: false
            referencedRelation: "client_interviews_view"
            referencedColumns: ["candidate_id"]
          },
          {
            foreignKeyName: "candidate_fit_assessments_candidate_id_fkey"
            columns: ["candidate_id"]
            isOneToOne: false
            referencedRelation: "client_offers_view"
            referencedColumns: ["candidate_id"]
          },
          {
            foreignKeyName: "candidate_fit_assessments_job_id_fkey"
            columns: ["job_id"]
            isOneToOne: false
            referencedRelation: "jobs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "candidate_fit_assessments_job_id_fkey"
            columns: ["job_id"]
            isOneToOne: false
            referencedRelation: "recruiter_jobs_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "candidate_fit_assessments_submission_id_fkey"
            columns: ["submission_id"]
            isOneToOne: true
            referencedRelation: "candidate_rankings"
            referencedColumns: ["submission_id"]
          },
          {
            foreignKeyName: "candidate_fit_assessments_submission_id_fkey"
            columns: ["submission_id"]
            isOneToOne: true
            referencedRelation: "client_candidate_education_view"
            referencedColumns: ["submission_id"]
          },
          {
            foreignKeyName: "candidate_fit_assessments_submission_id_fkey"
            columns: ["submission_id"]
            isOneToOne: true
            referencedRelation: "client_candidate_experiences_view"
            referencedColumns: ["submission_id"]
          },
          {
            foreignKeyName: "candidate_fit_assessments_submission_id_fkey"
            columns: ["submission_id"]
            isOneToOne: true
            referencedRelation: "client_candidate_interview_view"
            referencedColumns: ["submission_id"]
          },
          {
            foreignKeyName: "candidate_fit_assessments_submission_id_fkey"
            columns: ["submission_id"]
            isOneToOne: true
            referencedRelation: "client_candidate_view"
            referencedColumns: ["submission_id"]
          },
          {
            foreignKeyName: "candidate_fit_assessments_submission_id_fkey"
            columns: ["submission_id"]
            isOneToOne: true
            referencedRelation: "client_submissions_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "candidate_fit_assessments_submission_id_fkey"
            columns: ["submission_id"]
            isOneToOne: true
            referencedRelation: "submissions"
            referencedColumns: ["id"]
          },
        ]
      }
      client_interviews_view: {
        Row: {
          candidate_id: string | null
          candidate_name: string | null
          client_id: string | null
          created_at: string | null
          id: string | null
          job_id: string | null
          job_industry: string | null
          job_title: string | null
          scheduled_at: string | null
          status: string | null
          submission_id: string | null
          submission_status: string | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "interviews_submission_id_fkey"
            columns: ["submission_id"]
            isOneToOne: false
            referencedRelation: "candidate_rankings"
            referencedColumns: ["submission_id"]
          },
          {
            foreignKeyName: "interviews_submission_id_fkey"
            columns: ["submission_id"]
            isOneToOne: false
            referencedRelation: "client_candidate_education_view"
            referencedColumns: ["submission_id"]
          },
          {
            foreignKeyName: "interviews_submission_id_fkey"
            columns: ["submission_id"]
            isOneToOne: false
            referencedRelation: "client_candidate_experiences_view"
            referencedColumns: ["submission_id"]
          },
          {
            foreignKeyName: "interviews_submission_id_fkey"
            columns: ["submission_id"]
            isOneToOne: false
            referencedRelation: "client_candidate_interview_view"
            referencedColumns: ["submission_id"]
          },
          {
            foreignKeyName: "interviews_submission_id_fkey"
            columns: ["submission_id"]
            isOneToOne: false
            referencedRelation: "client_candidate_view"
            referencedColumns: ["submission_id"]
          },
          {
            foreignKeyName: "interviews_submission_id_fkey"
            columns: ["submission_id"]
            isOneToOne: false
            referencedRelation: "client_submissions_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "interviews_submission_id_fkey"
            columns: ["submission_id"]
            isOneToOne: false
            referencedRelation: "submissions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "submissions_job_id_fkey"
            columns: ["job_id"]
            isOneToOne: false
            referencedRelation: "jobs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "submissions_job_id_fkey"
            columns: ["job_id"]
            isOneToOne: false
            referencedRelation: "recruiter_jobs_view"
            referencedColumns: ["id"]
          },
        ]
      }
      client_offers_view: {
        Row: {
          candidate_id: string | null
          candidate_name: string | null
          client_id: string | null
          created_at: string | null
          id: string | null
          job_id: string | null
          job_title: string | null
          status: string | null
          submission_id: string | null
          submission_status: string | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "offers_submission_id_fkey"
            columns: ["submission_id"]
            isOneToOne: false
            referencedRelation: "candidate_rankings"
            referencedColumns: ["submission_id"]
          },
          {
            foreignKeyName: "offers_submission_id_fkey"
            columns: ["submission_id"]
            isOneToOne: false
            referencedRelation: "client_candidate_education_view"
            referencedColumns: ["submission_id"]
          },
          {
            foreignKeyName: "offers_submission_id_fkey"
            columns: ["submission_id"]
            isOneToOne: false
            referencedRelation: "client_candidate_experiences_view"
            referencedColumns: ["submission_id"]
          },
          {
            foreignKeyName: "offers_submission_id_fkey"
            columns: ["submission_id"]
            isOneToOne: false
            referencedRelation: "client_candidate_interview_view"
            referencedColumns: ["submission_id"]
          },
          {
            foreignKeyName: "offers_submission_id_fkey"
            columns: ["submission_id"]
            isOneToOne: false
            referencedRelation: "client_candidate_view"
            referencedColumns: ["submission_id"]
          },
          {
            foreignKeyName: "offers_submission_id_fkey"
            columns: ["submission_id"]
            isOneToOne: false
            referencedRelation: "client_submissions_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "offers_submission_id_fkey"
            columns: ["submission_id"]
            isOneToOne: false
            referencedRelation: "submissions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "submissions_job_id_fkey"
            columns: ["job_id"]
            isOneToOne: false
            referencedRelation: "jobs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "submissions_job_id_fkey"
            columns: ["job_id"]
            isOneToOne: false
            referencedRelation: "recruiter_jobs_view"
            referencedColumns: ["id"]
          },
        ]
      }
      client_placements_view: {
        Row: {
          agreed_salary: number | null
          candidate_id: string | null
          client_fee_cents: number | null
          continuity_end_date: string | null
          continuity_state: string | null
          created_at: string | null
          end_reason: string | null
          ended_at: string | null
          first_working_day: string | null
          gross_annual_target_compensation_cents: number | null
          id: string | null
          invoice_state: string | null
          job_id: string | null
          package_key: string | null
          payment_status: string | null
          placement_state: string | null
          recruiter_id: string | null
          start_date: string | null
          submission_id: string | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "placements_submission_id_fkey"
            columns: ["submission_id"]
            isOneToOne: true
            referencedRelation: "candidate_rankings"
            referencedColumns: ["submission_id"]
          },
          {
            foreignKeyName: "placements_submission_id_fkey"
            columns: ["submission_id"]
            isOneToOne: true
            referencedRelation: "client_candidate_education_view"
            referencedColumns: ["submission_id"]
          },
          {
            foreignKeyName: "placements_submission_id_fkey"
            columns: ["submission_id"]
            isOneToOne: true
            referencedRelation: "client_candidate_experiences_view"
            referencedColumns: ["submission_id"]
          },
          {
            foreignKeyName: "placements_submission_id_fkey"
            columns: ["submission_id"]
            isOneToOne: true
            referencedRelation: "client_candidate_interview_view"
            referencedColumns: ["submission_id"]
          },
          {
            foreignKeyName: "placements_submission_id_fkey"
            columns: ["submission_id"]
            isOneToOne: true
            referencedRelation: "client_candidate_view"
            referencedColumns: ["submission_id"]
          },
          {
            foreignKeyName: "placements_submission_id_fkey"
            columns: ["submission_id"]
            isOneToOne: true
            referencedRelation: "client_submissions_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "placements_submission_id_fkey"
            columns: ["submission_id"]
            isOneToOne: true
            referencedRelation: "submissions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "submissions_candidate_id_fkey"
            columns: ["candidate_id"]
            isOneToOne: false
            referencedRelation: "candidate_job_overview"
            referencedColumns: ["candidate_id"]
          },
          {
            foreignKeyName: "submissions_candidate_id_fkey"
            columns: ["candidate_id"]
            isOneToOne: false
            referencedRelation: "candidates"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "submissions_candidate_id_fkey"
            columns: ["candidate_id"]
            isOneToOne: false
            referencedRelation: "client_interviews_view"
            referencedColumns: ["candidate_id"]
          },
          {
            foreignKeyName: "submissions_candidate_id_fkey"
            columns: ["candidate_id"]
            isOneToOne: false
            referencedRelation: "client_offers_view"
            referencedColumns: ["candidate_id"]
          },
          {
            foreignKeyName: "submissions_job_id_fkey"
            columns: ["job_id"]
            isOneToOne: false
            referencedRelation: "jobs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "submissions_job_id_fkey"
            columns: ["job_id"]
            isOneToOne: false
            referencedRelation: "recruiter_jobs_view"
            referencedColumns: ["id"]
          },
        ]
      }
      client_submissions_view: {
        Row: {
          candidate_id: string | null
          candidate_name: string | null
          candidate_role: string | null
          city: string | null
          client_id: string | null
          experience_years: number | null
          id: string | null
          job_id: string | null
          job_industry: string | null
          job_title: string | null
          match_score: number | null
          notice_period: string | null
          skills: string[] | null
          stage: string | null
          status: string | null
          submitted_at: string | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "submissions_candidate_id_fkey"
            columns: ["candidate_id"]
            isOneToOne: false
            referencedRelation: "candidate_job_overview"
            referencedColumns: ["candidate_id"]
          },
          {
            foreignKeyName: "submissions_candidate_id_fkey"
            columns: ["candidate_id"]
            isOneToOne: false
            referencedRelation: "candidates"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "submissions_candidate_id_fkey"
            columns: ["candidate_id"]
            isOneToOne: false
            referencedRelation: "client_interviews_view"
            referencedColumns: ["candidate_id"]
          },
          {
            foreignKeyName: "submissions_candidate_id_fkey"
            columns: ["candidate_id"]
            isOneToOne: false
            referencedRelation: "client_offers_view"
            referencedColumns: ["candidate_id"]
          },
          {
            foreignKeyName: "submissions_job_id_fkey"
            columns: ["job_id"]
            isOneToOne: false
            referencedRelation: "jobs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "submissions_job_id_fkey"
            columns: ["job_id"]
            isOneToOne: false
            referencedRelation: "recruiter_jobs_view"
            referencedColumns: ["id"]
          },
        ]
      }
      commercial_packages_public: {
        Row: {
          bullets: Json | null
          claim_notice_days: number | null
          client_fee_pct: number | null
          continuity_days: number | null
          eligible_claim_categories: Json | null
          excluded_claim_categories: Json | null
          fee_basis: string | null
          package_key: string | null
          payment_terms_days: number | null
          public_name: string | null
          sort_order: number | null
          summary: string | null
          version: number | null
        }
        ComputedFields: never
        Insert: {
          bullets?: Json | null
          claim_notice_days?: number | null
          client_fee_pct?: number | null
          continuity_days?: number | null
          eligible_claim_categories?: Json | null
          excluded_claim_categories?: Json | null
          fee_basis?: string | null
          package_key?: string | null
          payment_terms_days?: number | null
          public_name?: string | null
          sort_order?: number | null
          summary?: string | null
          version?: number | null
        }
        Update: {
          bullets?: Json | null
          claim_notice_days?: number | null
          client_fee_pct?: number | null
          continuity_days?: number | null
          eligible_claim_categories?: Json | null
          excluded_claim_categories?: Json | null
          fee_basis?: string | null
          package_key?: string | null
          payment_terms_days?: number | null
          public_name?: string | null
          sort_order?: number | null
          summary?: string | null
          version?: number | null
        }
        Relationships: []
      }
      intake_link_funnel: {
        Row: {
          accepted: number | null
          campaign_key: string | null
          completed: number | null
          contacted: number | null
          created_at: string | null
          expires_at: string | null
          label: string | null
          last_event_at: string | null
          link_id: string | null
          link_type: string | null
          opened: number | null
          owner_user_id: string | null
          published: number | null
          revoked_at: string | null
          signed: number | null
          source: string | null
          started: number | null
          submitted: number | null
          uses_count: number | null
          verified: number | null
        }
        ComputedFields: never
        Relationships: []
      }
      recruiter_jobs_view: {
        Row: {
          benefits: string[] | null
          bonus_structure: string | null
          candidate_concerns: string[] | null
          candidate_concerns_answer: string | null
          candidates_dropped_reason: string | null
          candidates_in_pipeline: number | null
          career_example: string | null
          career_path: string | null
          company_culture: string | null
          company_headcount: number | null
          company_logo_url: string | null
          company_name: string | null
          company_revealed: boolean | null
          company_size_band: string | null
          confidential_search: boolean | null
          contract_creation_days: number | null
          contract_duration_months: number | null
          contract_limitation: string | null
          contract_sensitive_topics: string | null
          contract_sent_digitally: boolean | null
          core_hours: string | null
          core_hours_detail: string | null
          created_at: string | null
          daily_routine: string | null
          day_rate_max: number | null
          day_rate_min: number | null
          deadline: string | null
          decision_makers: string[] | null
          department_structure: string | null
          description: string | null
          embedding: string | null
          employment_type: string | null
          experience_level: string | null
          extension_possible: boolean | null
          failure_profile: string | null
          fee_percentage: number | null
          formatted_content: Json | null
          funding_stage: string | null
          hiring_urgency: string | null
          id: string | null
          industry: string | null
          industry_challenges: string | null
          industry_opportunities: string | null
          interview_process: string | null
          job_summary: Json | null
          location: string | null
          max_notice_period: string | null
          must_have_criteria: string[] | null
          must_haves: string[] | null
          negative_impact_if_unfilled: string | null
          nice_to_have_criteria: string[] | null
          nice_to_haves: string[] | null
          nogo_companies: string[] | null
          onsite_days_required: number | null
          onsite_required: boolean | null
          overtime_policy: string | null
          pause_reason: string | null
          pause_until: string | null
          paused_at: string | null
          position_advantages: string[] | null
          recruiter_briefing_answers: Json | null
          recruiter_day_earning_max: number | null
          recruiter_day_earning_min: number | null
          recruiter_fee_percentage: number | null
          remote_days_flexible: boolean | null
          remote_policy: string | null
          remote_type: string | null
          reports_to: string | null
          required_certifications: string[] | null
          required_languages: Json | null
          requirements: string | null
          salary_flex: string | null
          salary_max: number | null
          salary_min: number | null
          salary_months: number | null
          screening_questions: Json | null
          skills: string[] | null
          status: string | null
          success_profile: string | null
          target_companies: string[] | null
          task_breakdown: Json | null
          task_focus: string | null
          team_size: number | null
          tech_environment: string[] | null
          time_tracking_method: string | null
          title: string | null
          trainable_skills: string[] | null
          unique_selling_points: string[] | null
          updated_at: string | null
          urgency: string | null
          utilization_days_per_week: number | null
          vacancy_reason: string | null
          visa_sponsorship: boolean | null
          works_council: boolean | null
          works_council_meeting_schedule: string | null
        }
        ComputedFields: never
        Relationships: []
      }
      recruiter_placements_view: {
        Row: {
          agreed_salary: number | null
          candidate_id: string | null
          continuity_end_date: string | null
          continuity_state: string | null
          created_at: string | null
          end_reason: string | null
          ended_at: string | null
          first_working_day: string | null
          gross_annual_target_compensation_cents: number | null
          id: string | null
          invoice_state: string | null
          job_id: string | null
          package_key: string | null
          payment_status: string | null
          placement_state: string | null
          recruiter_initial_cents: number | null
          recruiter_payout: number | null
          recruiter_retention_cents: number | null
          retention_release_date: string | null
          retention_state: string | null
          start_date: string | null
          submission_id: string | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "placements_submission_id_fkey"
            columns: ["submission_id"]
            isOneToOne: true
            referencedRelation: "candidate_rankings"
            referencedColumns: ["submission_id"]
          },
          {
            foreignKeyName: "placements_submission_id_fkey"
            columns: ["submission_id"]
            isOneToOne: true
            referencedRelation: "client_candidate_education_view"
            referencedColumns: ["submission_id"]
          },
          {
            foreignKeyName: "placements_submission_id_fkey"
            columns: ["submission_id"]
            isOneToOne: true
            referencedRelation: "client_candidate_experiences_view"
            referencedColumns: ["submission_id"]
          },
          {
            foreignKeyName: "placements_submission_id_fkey"
            columns: ["submission_id"]
            isOneToOne: true
            referencedRelation: "client_candidate_interview_view"
            referencedColumns: ["submission_id"]
          },
          {
            foreignKeyName: "placements_submission_id_fkey"
            columns: ["submission_id"]
            isOneToOne: true
            referencedRelation: "client_candidate_view"
            referencedColumns: ["submission_id"]
          },
          {
            foreignKeyName: "placements_submission_id_fkey"
            columns: ["submission_id"]
            isOneToOne: true
            referencedRelation: "client_submissions_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "placements_submission_id_fkey"
            columns: ["submission_id"]
            isOneToOne: true
            referencedRelation: "submissions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "submissions_candidate_id_fkey"
            columns: ["candidate_id"]
            isOneToOne: false
            referencedRelation: "candidate_job_overview"
            referencedColumns: ["candidate_id"]
          },
          {
            foreignKeyName: "submissions_candidate_id_fkey"
            columns: ["candidate_id"]
            isOneToOne: false
            referencedRelation: "candidates"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "submissions_candidate_id_fkey"
            columns: ["candidate_id"]
            isOneToOne: false
            referencedRelation: "client_interviews_view"
            referencedColumns: ["candidate_id"]
          },
          {
            foreignKeyName: "submissions_candidate_id_fkey"
            columns: ["candidate_id"]
            isOneToOne: false
            referencedRelation: "client_offers_view"
            referencedColumns: ["candidate_id"]
          },
          {
            foreignKeyName: "submissions_job_id_fkey"
            columns: ["job_id"]
            isOneToOne: false
            referencedRelation: "jobs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "submissions_job_id_fkey"
            columns: ["job_id"]
            isOneToOne: false
            referencedRelation: "recruiter_jobs_view"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Functions: {
      abbrecher_fortschritt: { Args: { p_schritt: string }; Returns: number }
      abbrecher_grund: { Args: { p_draft: string }; Returns: string }
      abbrecher_ist: {
        Args: {
          d: Omit<
            Database["public"]["Tables"]["intake_drafts"]["Row"],
            Database["public"]["Tables"]["intake_drafts"]["ComputedFields"]
          >
        }
        Returns: boolean
      }
      abbrecher_kontakt: {
        Args: {
          d: Omit<
            Database["public"]["Tables"]["intake_drafts"]["Row"],
            Database["public"]["Tables"]["intake_drafts"]["ComputedFields"]
          >
        }
        Returns: Json
      }
      abbrecher_neu_erkennen: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      academy__ab_aktiver_abschluss: {
        Args: { p_user: string }
        Returns: string
      }
      academy__ab_versuch_json: { Args: { p_id: string }; Returns: Json }
      academy__ab_wartung_themen: {
        Args: Record<PropertyKey, never>
        Returns: string[]
      }
      academy__absaetze_aufbauen: {
        Args: { p_lesson?: string }
        Returns: number
      }
      academy__answer_correct: {
        Args: { p_answer: Json; p_correct: Json; p_type: string }
        Returns: boolean
      }
      academy__betreut: {
        Args: { p_trainerin: string; p_user: string }
        Returns: boolean
      }
      academy__eintrittskarte: { Args: { p_user: string }; Returns: Json }
      academy__faehigkeiten: { Args: { p_user: string }; Returns: Json }
      academy__fk_alle_punkte: {
        Args: { p_pflichtpunkte: Json }
        Returns: boolean
      }
      academy__fk_bin_trainerin_von: {
        Args: { p_user: string }
        Returns: boolean
      }
      academy__fk_quellen: {
        Args: { p_user: string }
        Returns: {
          anzahl: number
          art: string
          beleg_id: string
          erfuellt: boolean
          faehigkeit: number
          schluessel: string
          status: string
          stufe: string
          ziel_id: string
        }[]
      }
      academy__fk_training_passt: {
        Args: { p_key: string; p_schluessel: string }
        Returns: boolean
      }
      academy__fk_zuordnung: {
        Args: Record<PropertyKey, never>
        Returns: {
          art: string
          faehigkeit: number
          schluessel: string
          stufe: string
        }[]
      }
      academy__gf_eintrag: {
        Args: { p_prompt: string; p_user: string }
        Returns: Json
      }
      academy__gf_trainerin_name: { Args: { p_group: string }; Returns: string }
      academy__gleiche_gruppe: {
        Args: { p_a: string; p_b: string }
        Returns: boolean
      }
      academy__gr_ist_trainerin_von: {
        Args: { p_group: string; p_user: string }
        Returns: boolean
      }
      academy__gr_mitglied: {
        Args: { p_group: string; p_user: string }
        Returns: boolean
      }
      academy__gr_reflexion_frage: {
        Args: { p_woche: number }
        Returns: string
      }
      academy__gr_woche: { Args: { p_group: string }; Returns: number }
      academy__grade_attempt: {
        Args: { p_attempt: string }
        Returns: undefined
      }
      academy__gruppe_von: { Args: { p_user: string }; Returns: string }
      academy__gutschein_grund: {
        Args: {
          p_code: string
          p_paket: string
          p_sperren: boolean
          p_uid: string
        }
        Returns: Json
      }
      academy__ist_trainerin: { Args: { p_user: string }; Returns: boolean }
      academy__lp_ergebnis: {
        Args: { p_antworten: Json; p_name: string }
        Returns: Json
      }
      academy__lp_trainerin_name: { Args: { p_user: string }; Returns: string }
      academy__module_passed: {
        Args: { p_module: string; p_user: string }
        Returns: boolean
      }
      academy__module_unlocked: {
        Args: { p_module: string; p_user: string }
        Returns: boolean
      }
      academy__modultest_offen: { Args: { p_user: string }; Returns: boolean }
      academy__nw_json: {
        Args: {
          c: Omit<
            Database["public"]["Tables"]["academy_credentials"]["Row"],
            Database["public"]["Tables"]["academy_credentials"]["ComputedFields"]
          >
        }
        Returns: Json
      }
      academy__nw_status: {
        Args: {
          c: Omit<
            Database["public"]["Tables"]["academy_credentials"]["Row"],
            Database["public"]["Tables"]["academy_credentials"]["ComputedFields"]
          >
        }
        Returns: string
      }
      academy__paket_preis: { Args: { p_paket: string }; Returns: number }
      academy__plan_bloecke_ok: { Args: { p: Json }; Returns: boolean }
      academy__public_question: {
        Args: {
          q: Omit<
            Database["public"]["Tables"]["academy_questions"]["Row"],
            Database["public"]["Tables"]["academy_questions"]["ComputedFields"]
          >
        }
        Returns: Json
      }
      academy__such_ausschnitt_text: { Args: { p: string }; Returns: string }
      academy__such_terme: {
        Args: { p_prefix?: boolean; p_text: string }
        Returns: unknown[]
      }
      academy__topic_done: {
        Args: { p_lesson: string; p_user: string }
        Returns: boolean
      }
      academy__tr_ist_lernpartner: {
        Args: { p_user: string }
        Returns: boolean
      }
      academy__trainerin_name: { Args: { p_user: string }; Returns: string }
      academy__trainerin_von: {
        Args: { p_trainerin: string; p_user: string }
        Returns: boolean
      }
      academy__tw_ist_trainerin: {
        Args: { p_group: string; p_user: string }
        Returns: boolean
      }
      academy__tw_name: { Args: { p_user: string }; Returns: string }
      academy__tw_trainerin_von: {
        Args: { p_trainerin: string; p_user: string }
        Returns: boolean
      }
      academy__tw_woche: { Args: { p_starts_on: string }; Returns: number }
      academy__um_gleiche_gruppe: { Args: { p_user: string }; Returns: boolean }
      academy__um_inhalt_leer: { Args: { p_inhalt: Json }; Returns: boolean }
      academy__um_ist_lernpartner: {
        Args: { p_user: string }
        Returns: boolean
      }
      academy__werktage_plus: {
        Args: { p_n: number; p_tag: string }
        Returns: string
      }
      academy__zl_bescheid: { Args: { p_attempt: string }; Returns: string }
      academy__zl_habe_bewertet: {
        Args: { p_attempt: string }
        Returns: boolean
      }
      academy__zl_kurzname: { Args: { p_user: string }; Returns: string }
      academy__zl_leer: { Args: { p_inhalt: Json }; Returns: boolean }
      academy__zl_probe_json: { Args: { p_attempt: string }; Returns: Json }
      academy__zl_pruef_hindernis: {
        Args: { p_attempt: string; p_pruefer: string }
        Returns: string
      }
      academy__zl_start_hindernis: { Args: { p_user: string }; Returns: string }
      academy__zl_stationen: {
        Args: Record<PropertyKey, never>
        Returns: {
          nr: number
          titel: string
        }[]
      }
      academy__zl_teile_offen: { Args: { p_teile: Json }; Returns: number[] }
      academy__zl_trainings: {
        Args: Record<PropertyKey, never>
        Returns: {
          faehigkeit: number
          key: string
          titel: string
        }[]
      }
      academy_absaetze_neu_aufbauen: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      academy_abschluss_ausstellen: { Args: { p_name: string }; Returns: Json }
      academy_absprache_speichern: { Args: { p_text: string }; Returns: Json }
      academy_alumni_antworten: {
        Args: { p_fall: string; p_text: string }
        Returns: Json
      }
      academy_alumni_beitreten: { Args: { p_gruppe: string }; Returns: Json }
      academy_alumni_fall_posten: {
        Args: { p_text: string; p_titel: string }
        Returns: Json
      }
      academy_alumni_verlassen: { Args: { p_gruppe: string }; Returns: Json }
      academy_answer: {
        Args: { p_answer: Json; p_attempt: string; p_question: string }
        Returns: Json
      }
      academy_arbeitsprobe: { Args: Record<PropertyKey, never>; Returns: Json }
      academy_arbeitsprobe_abgeben: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      academy_arbeitsprobe_ki: { Args: { p_text: string }; Returns: Json }
      academy_arbeitsprobe_speichern: {
        Args: { p_fertig?: boolean; p_inhalt: Json; p_teil: number }
        Returns: Json
      }
      academy_arbeitsprobe_starten: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      academy_beispiel_uebernehmen: {
        Args: { p_beispiel: string }
        Returns: Json
      }
      academy_bescheid: { Args: Record<PropertyKey, never>; Returns: Json }
      academy_betreue_ich: { Args: { p_user: string }; Returns: boolean }
      academy_bewerbung_einreichen: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      academy_bewerbung_einreichen_check: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      academy_bewerbung_einreichen_ohne_gespraech: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      academy_bewerbung_entscheiden: {
        Args: {
          p_begruendung: string
          p_group: string
          p_id: string
          p_status: string
        }
        Returns: Json
      }
      academy_bewerbung_termin_bestaetigen: {
        Args: { p_id: string }
        Returns: Json
      }
      academy_bogen_abgeben: { Args: { p_attempt: string }; Returns: Json }
      academy_bogen_speichern: {
        Args: { p_attempt: string; p_stationen: Json }
        Returns: Json
      }
      academy_buchen: {
        Args: {
          p_name: string
          p_ort: string
          p_plz: string
          p_strasse: string
        }
        Returns: Json
      }
      academy_buchen_mit_gutschein: { Args: { p_code: string }; Returns: Json }
      academy_course_state: { Args: { p_slug: string }; Returns: Json }
      academy_direktnachricht_gelesen: {
        Args: { p_id: string }
        Returns: undefined
      }
      academy_direktnachricht_senden: {
        Args: { p_an: string; p_group: string; p_text: string }
        Returns: string
      }
      academy_eichung: { Args: Record<PropertyKey, never>; Returns: Json }
      academy_eichung_abgeben: { Args: { p_antworten: Json }; Returns: Json }
      academy_einspruch_einlegen: { Args: { p_text: string }; Returns: Json }
      academy_eintrittskarte: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      academy_erinnerungen_heute: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      academy_faehigkeit_bestaetigen: {
        Args: {
          p_beleg_art: string
          p_beleg_id: string
          p_notiz?: string
          p_nr: number
          p_user: string
        }
        Returns: Json
      }
      academy_faehigkeit_zuruecknehmen: {
        Args: { p_nr: number; p_user: string }
        Returns: Json
      }
      academy_faehigkeiten_von: { Args: { p_user: string }; Returns: Json }
      academy_finish_attempt: { Args: { p_attempt: string }; Returns: Json }
      academy_frag: { Args: { p_frage: string }; Returns: Json }
      academy_frag_ueben: {
        Args: { p_frage?: string; p_lesson: string }
        Returns: Json
      }
      academy_funnel_stand: { Args: Record<PropertyKey, never>; Returns: Json }
      academy_gespraech_buchen: { Args: { p_slot: string }; Returns: Json }
      academy_gespraech_termin_anlegen: {
        Args: { p_dauer?: number; p_tag: string; p_zeit: string }
        Returns: string
      }
      academy_gespraech_termin_loeschen: {
        Args: { p_id: string }
        Returns: undefined
      }
      academy_gf_mir_zugeteilt: { Args: { p_prompt: string }; Returns: boolean }
      academy_gf_trainerin_der_frage: {
        Args: { p_prompt: string }
        Returns: boolean
      }
      academy_gr_antwort_sichtbar: {
        Args: { p_answer: string }
        Returns: boolean
      }
      academy_gr_mitglied: { Args: { p_group: string }; Returns: boolean }
      academy_gr_trainerin_von: { Args: { p_group: string }; Returns: boolean }
      academy_gruppe_post_loeschen: {
        Args: { p_post: string }
        Returns: undefined
      }
      academy_gruppe_posten: {
        Args: { p_kanal: string; p_parent?: string; p_text: string }
        Returns: string
      }
      academy_gruppe_raum: { Args: Record<PropertyKey, never>; Returns: Json }
      academy_gruppenfrage_antworten: {
        Args: { p_prompt: string; p_text: string }
        Returns: Json
      }
      academy_gruppenfrage_einordnen: {
        Args: { p_prompt: string; p_text: string }
        Returns: undefined
      }
      academy_gruppenfrage_offen: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      academy_gruppenfrage_stellen: {
        Args: { p_frage: string; p_group: string; p_lesson: string }
        Returns: Json
      }
      academy_gruppenfrage_thema: { Args: { p_lesson: string }; Returns: Json }
      academy_gutschein_anlegen: {
        Args: {
          p_code: string
          p_gueltig_bis: string
          p_max: number
          p_notiz: string
          p_paket: string
        }
        Returns: Json
      }
      academy_gutschein_pruefen: { Args: { p_code: string }; Returns: Json }
      academy_gutschein_sperren: {
        Args: { p_gesperrt: boolean; p_id: string }
        Returns: Json
      }
      academy_gutscheine_liste: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      academy_hat_aktiven_abschluss: {
        Args: Record<PropertyKey, never>
        Returns: boolean
      }
      academy_in_meiner_gruppe: { Args: { p_user: string }; Returns: boolean }
      academy_ist_pruefer: {
        Args: Record<PropertyKey, never>
        Returns: boolean
      }
      academy_ist_trainerin: {
        Args: Record<PropertyKey, never>
        Returns: boolean
      }
      academy_lernpartner_feedback: {
        Args: {
          p_aenderung: string
          p_rubrik: Json
          p_staerke: string
          p_submission: string
        }
        Returns: string
      }
      academy_lernpartner_stuecke: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      academy_lernpartner_zuordnen: {
        Args: { p_group: string; p_partner: string; p_user: string }
        Returns: undefined
      }
      academy_lp_review_gegeben: {
        Args: { p_submission: string }
        Returns: boolean
      }
      academy_mein_abschluss: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      academy_mein_platz: { Args: Record<PropertyKey, never>; Returns: Json }
      academy_meine_direktnachrichten: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      academy_meine_faehigkeiten: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      academy_meine_gruppe: { Args: Record<PropertyKey, never>; Returns: Json }
      academy_nachweis_oeffentlich: {
        Args: { p_oeffentlich: boolean }
        Returns: Json
      }
      academy_nachweis_pruefen: { Args: { p_nummer: string }; Returns: Json }
      academy_paket_waehlen: { Args: { p_paket: string }; Returns: Json }
      academy_platz_annehmen: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      academy_platz_zurueckgeben: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      academy_pruefen_fall: { Args: { p_attempt: string }; Returns: Json }
      academy_pruefen_liste: { Args: Record<PropertyKey, never>; Returns: Json }
      academy_pruefung_buchen: { Args: { p_slot: string }; Returns: Json }
      academy_pruefungstermine: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      academy_reflexion_antworten: {
        Args: { p_text: string; p_woche: number }
        Returns: string
      }
      academy_reflexion_frage_setzen: {
        Args: { p_frage: string; p_group: string; p_woche: number }
        Returns: undefined
      }
      academy_reflexion_hilfreich: {
        Args: { p_answer: string }
        Returns: boolean
      }
      academy_review_answer: {
        Args: { p_answer: Json; p_question: string }
        Returns: Json
      }
      academy_review_today: { Args: { p_limit?: number }; Returns: Json }
      academy_rueckzahlung_gelesen: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      academy_runde_loeschen: { Args: { p_id: string }; Returns: undefined }
      academy_runde_speichern: {
        Args: {
          p_ablauf?: string
          p_bis: string
          p_folien_url?: string
          p_group: string
          p_id: string
          p_join_url?: string
          p_nacharbeit?: string
          p_nacharbeit_bis?: string
          p_nr: number
          p_recording_min?: number
          p_recording_url?: string
          p_tag: string
          p_titel: string
          p_von: string
        }
        Returns: string
      }
      academy_start_attempt: {
        Args: { p_kind: string; p_ref: string }
        Returns: Json
      }
      academy_suche: { Args: { p_q: string }; Returns: Json }
      academy_trainerin_abgabe: {
        Args: { p_submission: string }
        Returns: Json
      }
      academy_trainerin_abgaben: { Args: { p_group: string }; Returns: Json }
      academy_trainerin_bewerbungen: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      academy_trainerin_gruppen: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      academy_trainerin_uebersicht: { Args: { p_group: string }; Returns: Json }
      academy_uebungsmandat: { Args: Record<PropertyKey, never>; Returns: Json }
      academy_uebungsmandat_bearbeiten: {
        Args: { p_stueck: number }
        Returns: Json
      }
      academy_uebungsmandat_einreichen: {
        Args: { p_sichtbarkeit: string; p_stueck: number }
        Returns: Json
      }
      academy_uebungsmandat_kommentieren: {
        Args: { p_submission: string; p_text: string }
        Returns: string
      }
      academy_uebungsmandat_speichern: {
        Args: { p_inhalt: Json; p_sichtbarkeit?: string; p_stueck: number }
        Returns: Json
      }
      academy_uebungsmandat_status_setzen: {
        Args: { p_status: string; p_submission: string }
        Returns: undefined
      }
      academy_video_merken: {
        Args: { p_lesson: string; p_sekunden: number }
        Returns: Json
      }
      academy_wartung_abschliessen: {
        Args: { p_attempt: string }
        Returns: Json
      }
      academy_wartung_antworten: {
        Args: { p_answer: Json; p_attempt: string; p_question: string }
        Returns: Json
      }
      academy_wartung_starten: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      accept_intake_draft: {
        Args: {
          _admin_id: string
          _client_user_id: string
          _draft_id: string
          _job: Json
          _mandate_id?: string
          _organization_id: string
        }
        Returns: string
      }
      active_framework_for_draft: {
        Args: { _draft_id: string }
        Returns: {
          agb_sha256: string | null
          agb_version: string
          agreement_number: string
          client_user_id: string | null
          countersigned_at: string | null
          countersigner_name: string | null
          countersigner_user_id: string | null
          created_at: string
          customer_ip_hash: string | null
          customer_signed_at: string | null
          customer_signer_email: string | null
          customer_signer_name: string | null
          customer_signer_role: string | null
          decline_reason: string | null
          declined_at: string | null
          document_path: string | null
          document_sha256: string | null
          envelope_id: string | null
          envelope_sent_at: string | null
          expires_at: string | null
          id: string
          organization_id: string | null
          origin_draft_id: string | null
          package_key: string | null
          package_selected_at: string | null
          package_version: number | null
          pricing_snapshot: Json | null
          pricing_snapshot_sha256: string | null
          released_by: string | null
          released_for_signature_at: string | null
          signature_provider: string
          signed_document_path: string | null
          signed_document_sha256: string | null
          snapshot: NonNullable<Json>
          snapshot_sha256: string
          status: string
          supersedes_id: string | null
          template_id: string
          template_version: number
          terminated_at: string | null
          termination_reason: string | null
          updated_at: string
          version: number
        }
        SetofOptions: {
          from: "*"
          to: "client_framework_agreements"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      admin_abbrecher_liste: { Args: { p_tage?: number }; Returns: Json }
      admin_abbrecher_verlauf: { Args: { p_draft: string }; Returns: Json }
      admin_abbrecher_vermerk: {
        Args: {
          p_art: string
          p_draft: string
          p_status?: string
          p_text?: string
        }
        Returns: string
      }
      admin_abbrecher_zahl: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      admin_app_einwilligungen: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      admin_billing_numbers_in_use: {
        Args: Record<PropertyKey, never>
        Returns: string[]
      }
      admin_billing_settings_save: { Args: { p: Json }; Returns: Json }
      admin_contact_reports: {
        Args: Record<PropertyKey, never>
        Returns: {
          admin_note: string
          channel: string
          company_name: string
          created_at: string
          id: string
          job_id: string
          job_title: string
          name_shown_at: string
          note: string
          recruiter_id: string
          recruiter_name: string
          reporter_name: string
          status: string
        }[]
      }
      admin_decide_company: {
        Args: { p_decision: string; p_id: string; p_note?: string }
        Returns: undefined
      }
      admin_decide_declaration: {
        Args: {
          p_decision: string
          p_declaration_id: string
          p_reason?: string
        }
        Returns: undefined
      }
      admin_declarations: {
        Args: Record<PropertyKey, never>
        Returns: {
          answer: string
          assignment_path: string
          client_answer: string
          company_name: string
          contract_path: string
          created_at: string
          id: string
          job_id: string
          job_title: string
          recruiter_id: string
          recruiter_name: string
          reject_reason: string
          status: string
          stichtag: string
        }[]
      }
      admin_faden: { Args: { p_tage?: number }; Returns: Json }
      admin_faden_kennungen: { Args: { p_drafts: string[] }; Returns: Json }
      admin_faden_weg: { Args: { p_draft?: string }; Returns: Json }
      admin_fehler_setzen: {
        Args: { p_fingerabdruck: string; p_notiz?: string; p_status: string }
        Returns: undefined
      }
      admin_fehler_status: {
        Args: { p_fingerabdruecke?: string[] }
        Returns: Json
      }
      admin_job_changes: {
        Args: Record<PropertyKey, never>
        Returns: {
          callback_requested_at: string
          closed_at: string
          closed_note: string
          closed_reason: string
          company_name: string
          hire_candidate: string
          hire_salary: number
          hire_start: string
          job_id: string
          not_matchunt_confirmed: boolean
          pause_reason: string
          pause_until: string
          paused_at: string
          state: string
          title: string
        }[]
      }
      admin_kampagne_kosten: {
        Args: {
          p_betrag: number
          p_kampagne: string
          p_loeschen?: string
          p_monat: string
          p_netz: string
          p_notiz?: string
        }
        Returns: undefined
      }
      admin_kampagnen: { Args: { p_tage?: number }; Returns: Json }
      admin_ki_aufrufe: { Args: { p_tage?: number }; Returns: Json }
      admin_kunde_akte: { Args: { p_id: string }; Returns: Json }
      admin_kunde_stellen_fortsetzen: {
        Args: { p_grund: string; p_id: string }
        Returns: number
      }
      admin_kunde_stellen_pausieren: {
        Args: { p_grund: string; p_id: string }
        Returns: number
      }
      admin_liga_close: { Args: { p_season_id: string }; Returns: Json }
      admin_liga_correct: {
        Args: { p_event_id: string; p_points: number; p_reason: string }
        Returns: undefined
      }
      admin_liga_events: {
        Args: { p_recruiter_id: string; p_season_id: string }
        Returns: {
          corrected_at: string | null
          corrected_by: string | null
          corrected_points: number | null
          correction_reason: string | null
          created_at: string
          id: string
          job_id: string | null
          kind: string
          label: string | null
          occurred_at: string
          points: number
          recruiter_id: string
          season_id: string
          source_key: string
          submission_id: string | null
        }[]
        SetofOptions: {
          from: "*"
          to: "liga_events"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      admin_liga_exclude: {
        Args: { p_reason: string; p_recruiter_id: string; p_season_id: string }
        Returns: undefined
      }
      admin_liga_preview: {
        Args: { p_season_id: string }
        Returns: {
          awards: string[]
          full_name: string
          placements: number
          points: number
          rank: number
          recruiter_id: string
        }[]
      }
      admin_liga_prize_done: {
        Args: { p_done: boolean; p_recruiter_id: string; p_season_id: string }
        Returns: undefined
      }
      admin_liga_recompute: { Args: { p_season_id: string }; Returns: number }
      admin_liga_results: {
        Args: { p_season_id: string }
        Returns: {
          award_mailed_at: string
          awards: string[]
          company_name: string
          email: string
          full_name: string
          participants: number
          placements: number
          points: number
          prize_done_at: string
          prize_value: number
          prizes: string[]
          rank: number
          recruiter_id: string
          season_label: string
        }[]
      }
      admin_liga_seasons: {
        Args: Record<PropertyKey, never>
        Returns: {
          awards_active: number
          budget_eur: number
          closed_at: string
          ends_on: string
          grace_days: number
          id: string
          label: string
          participants: number
          placements: number
          prizes_open: number
          starts_on: string
          visible_from: string
        }[]
      }
      admin_liga_table: {
        Args: { p_season_id: string }
        Returns: {
          awards: string[]
          company_name: string
          deductions: number
          excluded: boolean
          exclusion_reason: string
          full_name: string
          holds: number
          interviews: number
          newcomer: boolean
          offers: number
          participants: number
          placements: number
          points: number
          previous_rank: number
          quote: number
          rank: number
          recruiter_id: string
          submissions: number
          tier: string
        }[]
      }
      admin_mail_wirkung: { Args: { p_tage?: number }; Returns: Json }
      admin_nutzung_einwilligungen: { Args: { p_tage?: number }; Returns: Json }
      admin_nutzung_headhunter: {
        Args: { p_mit_test?: boolean; p_tage?: number }
        Returns: Json
      }
      admin_nutzung_kunden: {
        Args: { p_mit_test?: boolean; p_tage?: number }
        Returns: Json
      }
      admin_nutzung_notiz: {
        Args: { p_datum: string; p_loeschen?: string; p_text: string }
        Returns: string
      }
      admin_nutzung_notizen: { Args: { p_tage?: number }; Returns: Json }
      admin_nutzung_schalter: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      admin_nutzung_schalter_setzen: {
        Args: { p_schluessel: string; p_wert: Json }
        Returns: undefined
      }
      admin_nutzung_suche: {
        Args: { p_mit_test?: boolean; p_text: string }
        Returns: Json
      }
      admin_nutzung_uebersicht: {
        Args: { p_mit_test?: boolean; p_tage?: number }
        Returns: Json
      }
      admin_nutzung_weg: {
        Args: { p_mit_test?: boolean; p_rolle?: string; p_tage?: number }
        Returns: Json
      }
      admin_nutzung_zeitleiste: {
        Args: { p_art: string; p_id: string }
        Returns: Json
      }
      admin_partner_tiers: {
        Args: Record<PropertyKey, never>
        Returns: {
          company_name: string
          full_name: string
          metrics: Json
          partner_number: string
          tier: string
          tier_override: string
          tier_override_reason: string
          tier_since: string
          tier_valid_until: string
          user_id: string
        }[]
      }
      admin_set_partner_tier: {
        Args: { p_reason: string; p_tier: string; p_user_id: string }
        Returns: string
      }
      admin_set_report_status: {
        Args: { p_id: string; p_note?: string; p_status: string }
        Returns: undefined
      }
      admin_test_speichern: {
        Args: {
          p_fassungen: Json
          p_flag: string
          p_id: string
          p_name: string
          p_notiz?: string
          p_status: string
          p_ziel: string
        }
        Returns: string
      }
      admin_tests: { Args: Record<PropertyKey, never>; Returns: Json }
      admin_website_chat_status: {
        Args: { p_chat: string; p_status: string }
        Returns: undefined
      }
      admin_website_chats: { Args: { p_status?: string }; Returns: Json }
      admin_zentrale_offen: { Args: Record<PropertyKey, never>; Returns: Json }
      admin_zentrale_zaehlen: {
        Args: {
          p_delta: number
          p_kennzahl: string
          p_setzen?: boolean
          p_tag: string
        }
        Returns: number
      }
      admin_zentrale_zahlen: {
        Args: { p_bis: string; p_tests?: boolean; p_von: string }
        Returns: Json
      }
      anon_experience_band: { Args: { years: number }; Returns: string }
      anon_region_broad: { Args: { city: string }; Returns: string }
      anon_salary_band: { Args: { salary: number }; Returns: string }
      answer_client_question: {
        Args: { p_answer: string; p_job_id: string }
        Returns: Json
      }
      app_einwilligung_speichern: {
        Args: { p_mails: boolean; p_statistik: boolean; p_verbessern: boolean }
        Returns: undefined
      }
      attach_declaration_proof: {
        Args: { p_declaration_id: string; p_kind: string; p_path: string }
        Returns: undefined
      }
      billing_number_template_valid: {
        Args: { p_template: string }
        Returns: boolean
      }
      booking_slug_free: { Args: { p_slug: string }; Returns: boolean }
      can_access_cv_object: { Args: { p_name: string }; Returns: boolean }
      can_access_job: {
        Args: { _job_id: string; _user_id?: string }
        Returns: boolean
      }
      can_create_job: { Args: { _user_id?: string }; Returns: boolean }
      can_edit_job: {
        Args: { _job_id: string; _user_id?: string }
        Returns: boolean
      }
      can_manage_job: {
        Args: { p_job_id: string; p_user_id?: string }
        Returns: boolean
      }
      can_see_job_billing: { Args: { _job_id: string }; Returns: boolean }
      client_account_of: {
        Args: { p_user_id: string }
        Returns: {
          can_manage: boolean
          organization_id: string
          owner_id: string
        }[]
      }
      client_answer_direct_position: {
        Args: { p_answer: string; p_declaration_id: string }
        Returns: undefined
      }
      client_can_read_agreement_document: {
        Args: { p_name: string }
        Returns: boolean
      }
      client_close_job: {
        Args: {
          p_hire_salary?: number
          p_hire_start?: string
          p_hire_submission_id?: string
          p_job_id: string
          p_not_matchunt?: boolean
          p_note?: string
          p_reason: string
        }
        Returns: undefined
      }
      client_job_request: {
        Args: { p_job_id: string; p_kind: string; p_note?: string }
        Returns: undefined
      }
      client_pause_job: {
        Args: { p_job_id: string; p_reason?: string; p_until: string }
        Returns: undefined
      }
      client_request_callback: {
        Args: { p_job_id: string; p_note?: string }
        Returns: undefined
      }
      client_request_company: {
        Args: {
          p_city: string
          p_country: string
          p_id: string
          p_legal_name: string
          p_name: string
          p_postal_code: string
          p_proof_path?: string
          p_registration_number: string
          p_role: string
          p_street: string
          p_vat_id: string
          p_website: string
        }
        Returns: string
      }
      client_resume_job: { Args: { p_job_id: string }; Returns: undefined }
      client_sees_recruiter: {
        Args: { p_recruiter_id: string }
        Returns: boolean
      }
      client_set_company_logo: {
        Args: { p_company_id: string; p_logo_url: string }
        Returns: undefined
      }
      company_matches_job: {
        Args: {
          p_client_id: string
          p_company: Omit<
            Database["public"]["Tables"]["client_companies"]["Row"],
            Database["public"]["Tables"]["client_companies"]["ComputedFields"]
          >
          p_org_id: string
        }
        Returns: boolean
      }
      cron_token_valid: {
        Args: { _name: string; _token: string }
        Returns: boolean
      }
      current_candidate_cv_id: {
        Args: { p_candidate_id: string }
        Returns: string
      }
      employer_tokens: { Args: { p_candidate_id: string }; Returns: string[] }
      end_job_search: { Args: { p_job_id: string }; Returns: Json }
      feedback_team: {
        Args: Record<PropertyKey, never>
        Returns: {
          email: string
          name: string
          user_id: string
        }[]
      }
      find_similar_candidates: {
        Args: {
          exclude_id?: string
          limit_count?: number
          source_embedding: string
        }
        Returns: {
          city: string
          full_name: string
          id: string
          job_title: string
          similarity: number
          skills: string[]
        }[]
      }
      find_similar_candidates_by_skills: {
        Args: { limit_count?: number; source_id: string }
        Returns: {
          city: string
          full_name: string
          id: string
          job_title: string
          similarity: number
          skills: string[]
        }[]
      }
      get_job_direct_position_requests: {
        Args: { p_job_id: string }
        Returns: {
          client_answer: string
          created_at: string
          declaration_id: string
          recruiter_name: string
        }[]
      }
      get_job_searchers: {
        Args: { p_job_id: string }
        Returns: {
          activation_id: string
          avatar_path: string
          candidates: number
          company_name: string
          ended_at: string
          full_name: string
          is_new: boolean
          last_submission_at: string
          partner_number: string
          recruiter_id: string
          started_at: string
          status: string
          tier: string
        }[]
      }
      get_jobs_searcher_counts: {
        Args: { p_job_ids: string[] }
        Returns: {
          job_id: string
          searching: number
        }[]
      }
      get_org_role: {
        Args: { _org_id: string; _user_id?: string }
        Returns: string
      }
      get_user_role: {
        Args: { _user_id: string }
        Returns: Database["public"]["Enums"]["app_role"]
      }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      iban_valid: { Args: { p_iban: string }; Returns: boolean }
      intake_drafts_purge_expired: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      intake_rate_limit_hit: {
        Args: { _key: string; _limit: number; _scope: string; _window?: string }
        Returns: boolean
      }
      intake_rate_limits_prune: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      is_job_collaborator: {
        Args: { _job_id: string; _user_id?: string }
        Returns: boolean
      }
      is_org_admin: {
        Args: { _org_id: string; _user_id?: string }
        Returns: boolean
      }
      is_org_member: {
        Args: { _org_id: string; _user_id?: string }
        Returns: boolean
      }
      job_client_audience: { Args: { p_job_id: string }; Returns: string[] }
      job_client_key: { Args: { p_job_id: string }; Returns: string }
      jsonb_text_arrays_disjoint: {
        Args: { a: Json; b: Json }
        Returns: boolean
      }
      liga_award_plan: {
        Args: { p_season_id: string }
        Returns: {
          awards: string[]
          interviews: number
          participants: number
          placements: number
          points: number
          quote: number
          rank: number
          recruiter_id: string
          submissions: number
        }[]
      }
      liga_awards_of: {
        Args: { p_recruiter_ids: string[] }
        Returns: {
          award: string
          participants: number
          rank: number
          recruiter_id: string
          season_label: string
        }[]
      }
      liga_city: { Args: { p_recruiter_id: string }; Returns: string }
      liga_current_season: { Args: Record<PropertyKey, never>; Returns: string }
      liga_display_name: { Args: { p_recruiter_id: string }; Returns: string }
      liga_hall_of_fame: {
        Args: Record<PropertyKey, never>
        Returns: {
          awards: string[]
          city: string
          ends_on: string
          interviews: number
          is_me: boolean
          name: string
          participants: number
          placements: number
          points: number
          quote: number
          rank: number
          season_id: string
          season_label: string
        }[]
      }
      liga_me: { Args: { p_season_id?: string }; Returns: Json }
      liga_participants: {
        Args: Record<PropertyKey, never>
        Returns: {
          granted_at: string
          recruiter_id: string
        }[]
      }
      liga_recompute: { Args: { p_season_id: string }; Returns: number }
      liga_recompute_running: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      liga_refresh: { Args: Record<PropertyKey, never>; Returns: number }
      liga_rules: { Args: { p_season_id: string }; Returns: Json }
      liga_seasons_list: {
        Args: Record<PropertyKey, never>
        Returns: {
          closed: boolean
          ends_on: string
          grace_days: number
          id: string
          label: string
          running: boolean
          starts_on: string
        }[]
      }
      liga_set_preferences: {
        Args: {
          p_award_seen_season?: string
          p_show_name?: boolean
          p_weekly_mail?: boolean
        }
        Returns: undefined
      }
      liga_standings: {
        Args: { p_season_id: string }
        Returns: {
          excluded: boolean
          interviews: number
          last_at: string
          participants: number
          placements: number
          points: number
          quote: number
          rank: number
          recruiter_id: string
          submissions: number
        }[]
      }
      liga_table: {
        Args: { p_season_id?: string }
        Returns: {
          awards: string[]
          city: string
          interviews: number
          is_me: boolean
          name: string
          participants: number
          placements: number
          points: number
          quote: number
          rank: number
        }[]
      }
      liga_weekly_rows: {
        Args: { p_dry_run?: boolean }
        Returns: {
          days_left: number
          email: string
          full_name: string
          gap_above: number
          hold_points: number
          next_hold: string
          participants: number
          points: number
          previous_rank: number
          rank: number
          recruiter_id: string
          season_label: string
          top_n: number
        }[]
      }
      liga_workdays: { Args: { p_from: string; p_to: string }; Returns: number }
      log_candidate_access: {
        Args: { _submission_id: string }
        Returns: undefined
      }
      maskiere:
        | { Args: { _envelope: Json; _text: string }; Returns: string }
        | { Args: { _envelope: Json; _werte: string[] }; Returns: string[] }
      maskiere_json: { Args: { _envelope: Json; _wert: Json }; Returns: Json }
      meine_app_einwilligung: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      my_contract_tasks: {
        Args: Record<PropertyKey, never>
        Returns: {
          candidate_check: string
          candidate_signed_at: string
          candidate_status: string
          candidate_status_at: string
          company_signed_at: string
          contract_id: string
          final_at: string
          recruiter_check: string
          reported_at: string
          reported_role: string
          salary: number
          sent_at: string
          signed_on: string
          start_date: string
          status: string
          submission_id: string
          undo_until: string
          updated_at: string
          variable_salary: number
          way: string
        }[]
      }
      my_feedback: {
        Args: Record<PropertyKey, never>
        Returns: {
          created_at: string
          status: string
          summary: string
          ticket_no: number
        }[]
      }
      my_job_post_status: {
        Args: { p_job_id: string }
        Returns: {
          bookings: number
          post_urn: string
          posted_at: string
          status: string
        }[]
      }
      my_linkedin: {
        Args: Record<PropertyKey, never>
        Returns: {
          connected: boolean
          connected_at: string
          expires_at: string
          name: string
          picture_url: string
        }[]
      }
      my_partner_progress: { Args: Record<PropertyKey, never>; Returns: Json }
      my_search_capacity: { Args: Record<PropertyKey, never>; Returns: Json }
      my_searches: {
        Args: Record<PropertyKey, never>
        Returns: {
          client_declaration: string
          client_declaration_id: string
          company_name: string
          direct_declaration: string
          direct_declaration_id: string
          end_reason: string
          ended_at: string
          ends_at: string
          in_process: number
          job_id: string
          job_pause_reason: string
          job_paused_until: string
          job_status: string
          last_submission_at: string
          location: string
          review_hold: boolean
          slot_until: string
          started_at: string
          status: string
          submissions: number
          title: string
        }[]
      }
      my_submission_jobs: {
        Args: { p_submission_ids: string[] }
        Returns: {
          client_first_viewed_at: string
          client_last_viewed_at: string
          client_view_count: number
          closed_at: string
          company_name: string
          job_id: string
          job_industry: string
          job_status: string
          job_title: string
          pause_until: string
          paused_at: string
          submission_id: string
        }[]
      }
      next_document_number: {
        Args: { _kind: string; _start?: number; _year: number }
        Returns: number
      }
      notify_admins: {
        Args: {
          p_message: string
          p_related_id?: string
          p_related_type?: string
          p_title: string
          p_type: string
        }
        Returns: undefined
      }
      notify_candidate_mention: {
        Args: { p_submission_id: string; p_title: string; p_user_ids: string[] }
        Returns: number
      }
      notify_users: {
        Args: {
          p_message: string
          p_related_id?: string
          p_related_type?: string
          p_title: string
          p_type: string
          p_users: string[]
        }
        Returns: undefined
      }
      nutzung_akademie_kurse: {
        Args: { p_nutzer: string[]; p_von: string }
        Returns: {
          begonnen_at: string
          fertig_at: string
          user_id: string
        }[]
      }
      nutzung_aktive_tage_erfassen: {
        Args: { p_tag?: string }
        Returns: number
      }
      nutzung_aktivitaet: {
        Args: { p_von: string }
        Returns: {
          tag: string
          user_id: string
        }[]
      }
      nutzung_aufnahme_quelle: {
        Args: {
          d: Omit<
            Database["public"]["Tables"]["intake_drafts"]["Row"],
            Database["public"]["Tables"]["intake_drafts"]["ComputedFields"]
          >
        }
        Returns: string
      }
      nutzung_aufnahme_schritt: {
        Args: {
          d: Omit<
            Database["public"]["Tables"]["intake_drafts"]["Row"],
            Database["public"]["Tables"]["intake_drafts"]["ComputedFields"]
          >
        }
        Returns: string
      }
      nutzung_aufnahme_test: {
        Args: {
          d: Omit<
            Database["public"]["Tables"]["intake_drafts"]["Row"],
            Database["public"]["Tables"]["intake_drafts"]["ComputedFields"]
          >
        }
        Returns: boolean
      }
      nutzung_bericht_eigene: {
        Args: { p_bis: string; p_von: string }
        Returns: Json
      }
      nutzung_einwilligung_speichern: {
        Args: {
          p_aktion: string
          p_fassung: number
          p_id: string
          p_marketing?: boolean
          p_ort: string
          p_sprache?: string
          p_statistik: boolean
          p_verbessern: boolean
        }
        Returns: undefined
      }
      nutzung_faden_an: { Args: Record<PropertyKey, never>; Returns: boolean }
      nutzung_hat: { Args: { p: Json; p_key: string }; Returns: boolean }
      nutzung_headhunter_werte: {
        Args: { p_mit_test: boolean }
        Returns: {
          case_aktualisiert_at: string
          case_angelegt_at: string
          case_id: string
          case_state: string
          eingereicht_at: string
          einreichung_at: string
          einreichungen: number
          einstellung_at: string
          freigeschaltet_at: string
          ich_suche_at: string
          interview_at: string
          ist_test: boolean
          kandidat_at: string
          name: string
          quelle: string
          schritt: string
          user_id: string
          vertrag_unterschrieben_at: string
          zuletzt_tag: string
        }[]
      }
      nutzung_hh_schritt: {
        Args: {
          c: Omit<
            Database["public"]["Tables"]["recruiter_onboarding_cases"]["Row"],
            Database["public"]["Tables"]["recruiter_onboarding_cases"]["ComputedFields"]
          >
          p_freigeschaltet: boolean
        }
        Returns: string
      }
      nutzung_ist_testtext: { Args: { p: string }; Returns: boolean }
      nutzung_kunde_personen: { Args: { p_kunde: string }; Returns: string[] }
      nutzung_kunde_von: { Args: { p_user: string }; Returns: string }
      nutzung_kunden_stamm: {
        Args: Record<PropertyKey, never>
        Returns: {
          angelegt_am: string
          ist_test: boolean
          kunde_id: string
          name: string
        }[]
      }
      nutzung_kunden_werte: {
        Args: { p_mit_test: boolean }
        Returns: {
          aeltestes_ungesehen_at: string
          aktive_tage_30: number
          angebot_at: string
          angesehen_at: string
          einstellung_at: string
          entscheidung_at: string
          interview_at: string
          ist_test: boolean
          kunde_id: string
          name: string
          offene_stellen: number
          personen: number
          reaktion_median_std: number
          stelle_live_at: string
          ungesehen: number
          vertrag_at: string
          zuletzt_tag: string
        }[]
      }
      nutzung_person_test: { Args: { p_user: string }; Returns: boolean }
      nutzung_rolle: { Args: { p_user: string }; Returns: string }
      nutzung_schalter_alle: { Args: Record<PropertyKey, never>; Returns: Json }
      nutzung_schalter_standard: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      nutzung_tag: { Args: { p: string }; Returns: string }
      nutzung_tests_aktiv: { Args: Record<PropertyKey, never>; Returns: Json }
      nutzung_werkzeuge_oeffentlich: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      org_intake_approval_required: {
        Args: { _org_id: string }
        Returns: boolean
      }
      partner_tier_target: { Args: { p_metrics: Json }; Returns: string }
      product_feedback_notify_done: {
        Args: {
          p_feedback: Omit<
            Database["public"]["Tables"]["product_feedback"]["Row"],
            Database["public"]["Tables"]["product_feedback"]["ComputedFields"]
          >
          p_ticket_no: number
        }
        Returns: boolean
      }
      purge_expired_calendar_oauth_states: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      purge_expired_capture_sources: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      recalculate_all_partner_tiers: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      recalculate_partner_tier: { Args: { p_user_id: string }; Returns: string }
      recruiter_counter_deadline: {
        Args: { signed_at: string }
        Returns: string
      }
      recruiter_display_name: { Args: { p_user_id: string }; Returns: string }
      recruiter_interview_attendee_roles: {
        Args: { p_interview_id: string }
        Returns: {
          is_decision_maker: boolean
          title: string
        }[]
      }
      recruiter_partner_number: {
        Args: Record<PropertyKey, never>
        Returns: string
      }
      recruiter_public_link_open: {
        Args: { _key: string }
        Returns: {
          link_key: string
          link_language: string
        }[]
      }
      recruiter_tier_metrics: { Args: { p_user_id: string }; Returns: Json }
      recruiter_waits_for_countersign: {
        Args: { _user: string }
        Returns: boolean
      }
      report_direct_contact: {
        Args: {
          p_channel: string
          p_job_id: string
          p_note?: string
          p_recruiter_id: string
        }
        Returns: string
      }
      run_fit_assessment_fill: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      run_search_maintenance: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      salary_wish_band: {
        Args: { p_fallback_max: number; p_fallback_min: number; p_text: string }
        Returns: string
      }
      scrub_identity_tokens: {
        Args: { p_repl: string; p_text: string; p_tokens: string[] }
        Returns: string
      }
      search_candidates_hybrid: {
        Args: {
          keyword_skills?: string[]
          limit_count?: number
          query_embedding: string
          salary_max?: number
        }
        Returns: {
          candidate_id: string
          city: string
          full_name: string
          hybrid_score: number
          job_title: string
          keyword_score: number
          match_explanation: string
          semantic_score: number
          skills: string[]
        }[]
      }
      search_slot_limit: { Args: { p_recruiter: string }; Returns: number }
      search_slots_used: {
        Args: { p_exclude_job?: string; p_recruiter: string }
        Returns: number
      }
      start_job_search: {
        Args: { p_for_submission?: boolean; p_job_id: string }
        Returns: Json
      }
      submissions_status_from_stage: {
        Args: { p_stage: string }
        Returns: string
      }
    }
    Enums: {
      app_role: "client" | "recruiter" | "admin"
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
      app_role: ["client", "recruiter", "admin"],
    },
  },
} as const
