export type Role = 'admin' | 'trainer' | 'student';

export interface Profile {
  id: string;
  role: Role;
  full_name: string;
  username: string | null;
  active: boolean;
}

export interface AppSettings {
  id: number;
  app_name: string;
  logo_url: string | null;
  contact_phone: string | null;
  contact_email: string | null;
  contact_whatsapp: string | null;
  contact_instagram: string | null;
  contact_address: string | null;
}

export interface Student {
  id: string;
  user_id: string | null;
  full_name: string;
  photo_url: string | null;
  age: number | null;
  sex: string | null;
  weight_kg: number | null;
  height_cm: number | null;
  goal: string | null;
  start_date: string | null;
  notes: string | null;
  active: boolean;
  created_at: string;
}

export interface ExerciseData {
  name: string;
  muscle_group: string;
  photo_url: string | null;
  video_url: string | null;
  sets: number;
  reps: string;
  suggested_load: string | null;
  rest_seconds: number;
  technical_notes: string | null;
  execution_type: string;
}

export interface LibraryExercise extends ExerciseData {
  id: string;
  trainer_id?: string | null;
}

export interface Trainer {
  user_id: string;
  email: string | null;
  phone: string | null;
  notes: string | null;
  monthly_price: number;
  due_date: string;
  grace_days: number;
  max_students: number | null;
  last_seen_at: string | null;
  created_at: string;
}

export interface PlanExercise extends ExerciseData {
  id: string;
  plan_day_id: string;
  library_id: string | null;
  position: number;
}

export interface PlanDay {
  id: string;
  plan_id: string;
  weekday: number;
  is_rest: boolean;
  label: string | null;
  title: string | null;
  plan_exercises?: PlanExercise[];
}

export interface Plan {
  id: string;
  student_id: string;
  name: string;
  active: boolean;
  created_at: string;
  updated_at: string;
}
