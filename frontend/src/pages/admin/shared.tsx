// Types and helpers shared by the admin dashboard modules (extracted from AdminDashboard.tsx).
import { Trash2, Tags } from "lucide-react";

export const ADMIN_TABS = ["overview", "orders", "users", "payments", "stats", "courses", "coupons", "complaints", "comments"] as const;
import type { DetailedStats } from "@/components/admin/StatsTab";

export interface User {
    id: number;
    username: string;
    email: string;
    full_name?: string;
    phone?: string;
    certificate_name?: string;
    role: string;
    is_approved: boolean;
    date_joined: string;
}

export interface UserDetail {
    user: User;
    enrollments: {
        course_id: number;
        course_title: string;
        is_approved: boolean;
        enrolled_at: string;
        total_videos: number;
        completed_videos: number;
        progress_percent: number;
    }[];
    book_purchases: { book_id: number; book_title: string; purchased_at: string }[];
    payments: { id: number; item_type: string; item_id: number; amount: string; status: string; created_at: string }[];
}

export interface CourseComment {
    id: number;
    user: number;
    user_name: string;
    user_role: string;
    course: number;
    course_title: string;
    content: string;
    created_at: string;
    parent: number | null;
    is_read: boolean;
    replies: CourseComment[];
}

export interface Category {
    id: number;
    name: string;
    parent?: number | null;
    subcategories?: Category[];
}

export interface VideoLesson {
    id: number;
    title: string;
    description: string;
    stream_url: string;
    duration_seconds: number;
    order: number;
    status?: string;
    is_free_preview?: boolean;
    module?: number | null;
}

export interface CourseModule {
    id: number;
    course: number;
    title: string;
    order: number;
}

export interface CourseAttachment {
    id: number;
    course: number;
    title: string;
    order: number;
    download_url: string | null;
}

export interface Course {
    id: number;
    title: string;
    price_dzd: string;
    discounted_price?: number;
    discount_percent: number;
    admin_discount_percent?: number;
    category: number | null;
    category_details: Category | null;
    cover_image: string | null;
    teacher: number | null;
    teacher_details: { id: number; name: string; username: string } | null;
    videos?: VideoLesson[];
    modules?: CourseModule[];
    attachments?: CourseAttachment[];
    status?: string;
    submitted_at?: string;
    certificate_title?: string;
}

export interface Book {
    id: number;
    title: string;
    price_dzd: string;
    discounted_price?: number;
    discount_percent: number;
    admin_discount_percent?: number;
    author: string;
    description: string;
    category: number | null;
    category_details: Category | null;
    cover_image: string | null;
    book_file: string | null;
}

export interface Coupon {
    id: number;
    code: string;
    description: string;
    discount_percent: number;
    scope: string;
    valid_from: string;
    valid_until: string;
    max_uses: number;
    used_count: number;
    is_active: boolean;
    is_expired: boolean;
    uses_left: number | null;
}

export interface Teacher {
    id: number;
    user_id: number;
    username: string;
    first_name: string;
    last_name: string;
    email: string;
    speciality: string;
}

export interface BrandRequest {
    id: number;
    full_name: string;
    email: string;
    phone: string;
    brand_name: string;
    product_category: string;
    budget: string;
    description: string;
    created_at: string;
}

export interface Stats {
    total_users: number;
    pending_users: number;
    total_courses: number;
    brand_requests: number;
}

export interface Payment {
    id: number;
    user: number;
    user_username?: string;
    item_type: string;
    item_id: number;
    method?: string;
    status: string;
    amount: string;
    created_at: string;
}

export interface Complaint {
    id: number;
    student: number;
    teacher: number;
    student_details: { id: number; name: string; username: string };
    teacher_details: { id: number; name: string; username: string };
    reason: string;
    created_at: string;
    is_resolved: boolean;
}

export const renderCategoryOptions = (categories: Category[], prefix = ""): React.ReactNode[] => {
    return categories.reduce<React.ReactNode[]>((acc, cat) => {
        acc.push(<option key={cat.id} value={cat.id}>{prefix}{cat.name}</option>);
        if (cat.subcategories && cat.subcategories.length > 0) {
            acc.push(...renderCategoryOptions(cat.subcategories, prefix + "— "));
        }
        return acc;
    }, []);
};

export const AdminCategoryItem = ({ cat, deleteCategory }: { cat: Category, deleteCategory: (id: number) => void }) => {
    return (
        <div className="space-y-2 mt-2 w-full">
            <div className="flex items-center gap-2 px-3 py-1.5 border border-primary/20 rounded-lg bg-primary/5 text-sm w-fit font-medium">
                <Tags className="w-3.5 h-3.5 text-primary" />
                <span>{cat.name}</span>
                <button onClick={() => deleteCategory(cat.id)} className="ml-2 text-muted-foreground hover:text-red-500 opacity-50 hover:opacity-100 transition-opacity">
                    <Trash2 className="h-3.5 w-3.5" />
                </button>
            </div>
            {cat.subcategories && cat.subcategories.length > 0 && (
                <div className="flex flex-col gap-2 ml-6 border-l-2 border-border/50 pl-4 py-1">
                    {cat.subcategories.map(sub => (
                        <AdminCategoryItem key={sub.id} cat={sub} deleteCategory={deleteCategory} />
                    ))}
                </div>
            )}
        </div>
    );
};
