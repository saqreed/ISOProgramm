export interface Question {
  id: string;
  title: string;
  subcharacteristic: string;
  evidence: string;
  weight: number;
  allowNA: boolean;
  critical: boolean;
  threshold: number;
}
export interface Characteristic {
  id: string;
  name: string;
  english: string;
  description: string;
  weight: number;
  questions: Question[];
}
export interface Model {
  id: string;
  name: string;
  version: number;
  publishedAt: string;
  characteristics: Characteristic[];
}
export interface Answer {
  status: "answered" | "unknown" | "not_applicable" | "missing";
  score: number | null;
  comment: string;
}
export interface Assessment {
  id: string;
  name: string;
  productVersion: string;
  expert: string;
  purpose: string;
  environment: string;
  createdAt: string;
  updatedAt: string;
  completedAt: string | null;
  status: "draft" | "completed";
  revisionOf: string | null;
  demo: boolean;
  algorithmVersion: "1.0";
  model: Model;
  answers: Record<string, Answer>;
}
export interface Workspace {
  format: 1;
  models: Model[];
  modelDraft: Model | null;
  assessments: Assessment[];
}
export type Page =
  | "requirements"
  | "assessments"
  | "practice"
  | "methodology"
  | "about";
