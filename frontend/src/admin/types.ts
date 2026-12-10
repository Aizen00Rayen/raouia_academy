export interface Lesson {
  id: number; title: string; description: string | null; duration_seconds: number; order: number;
  course: number; module: number | null; stream_url: string; status: string; is_free_preview: boolean;
}
export interface CourseModule { id: number; course: number; title: string; order: number }
export interface Attachment { id: number; course: number; title: string; order: number; download_url: string | null; created_at: string }
export interface Course {
  id: number; title: string; description: string; price_dzd: string; discount_percent: number;
  admin_discount_percent?: number; discounted_price: number; status: string; duration: string;
  cover_image: string | null; certificate_title: string; category: number | null;
  price_book_dzd?: string | null; price_coaching_dzd?: string | null; coaching_days?: number; is_featured?: boolean;
  videos: Lesson[]; modules: CourseModule[]; attachments: Attachment[];
}
