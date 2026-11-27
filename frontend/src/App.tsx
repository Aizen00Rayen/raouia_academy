import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { lazy, Suspense } from "react";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import RouteTitle from "@/components/RouteTitle";
import ErrorBoundary from "@/components/ErrorBoundary";
import { useLocation } from "react-router-dom";
import { GoogleOAuthProvider } from "@react-oauth/google";
import { MotionConfig } from "framer-motion";
import { GOOGLE_CLIENT_ID } from "@/lib/google";
import Index from "./pages/Index";
const Courses = lazy(() => import("./pages/Courses"));
const NotFound = lazy(() => import("./pages/NotFound"));
const Brand = lazy(() => import("./pages/Brand"));
const About = lazy(() => import("./pages/About"));
const Login = lazy(() => import("./pages/Login"));
const AdminLogin = lazy(() => import("./pages/AdminLogin"));
const Register = lazy(() => import("./pages/Register"));
const AdminDashboard = lazy(() => import("./pages/AdminDashboard"));
const StudentDashboard = lazy(() => import("./pages/StudentDashboard"));
const TeacherDashboard = lazy(() => import("./pages/TeacherDashboard"));
const TeacherProfile = lazy(() => import("./pages/TeacherProfile"));
const Books = lazy(() => import("./pages/Books"));
const PaymentSuccess = lazy(() => import("./pages/PaymentSuccess"));
const PaymentFailed = lazy(() => import("./pages/PaymentFailed"));
const BookDetail = lazy(() => import("./pages/BookDetail"));
const CourseDetail = lazy(() => import("./pages/CourseDetail"));
const Legal = lazy(() => import("./pages/Legal"));

const queryClient = new QueryClient();

// Pages are code-split: visitors only download the code of the pages they open
// (the admin/teacher dashboards are large). The home page stays in the main bundle.
const PageFallback = () => (
  <div className="min-h-screen flex items-center justify-center" role="status" aria-live="polite">
    <div className="h-10 w-10 rounded-full border-4 border-primary/20 border-t-primary animate-spin" />
  </div>
);

// Error boundary reset on every navigation, so one broken page never blanks the site.
const RouteErrorBoundary = ({ children }: { children: React.ReactNode }) => {
  const { pathname } = useLocation();
  return <ErrorBoundary resetKey={pathname}>{children}</ErrorBoundary>;
};

const App = () => (
  <GoogleOAuthProvider clientId={GOOGLE_CLIENT_ID}>
    {/* Respect the OS "reduce motion" setting for all framer-motion animations */}
    <MotionConfig reducedMotion="user">
    <QueryClientProvider client={queryClient}>
    <TooltipProvider>
      <Toaster />
      <Sonner />
      <BrowserRouter>
        <RouteTitle />
        <RouteErrorBoundary>
        <Suspense fallback={<PageFallback />}>
        <Routes>
          <Route path="/" element={<Index />} />
          <Route path="/courses" element={<Courses />} />
          <Route path="/courses/:id" element={<CourseDetail />} />
          <Route path="/books" element={<Books />} />
          <Route path="/books/:id" element={<BookDetail />} />
          <Route path="/payment/success" element={<PaymentSuccess />} />
          <Route path="/payment/success/:tag" element={<PaymentSuccess />} />
          <Route path="/payment/failed" element={<PaymentFailed />} />
          <Route path="/payment/failed/:tag" element={<PaymentFailed />} />
          <Route path="/brand" element={<Brand />} />
          <Route path="/about" element={<About />} />
          <Route path="/login" element={<Login />} />
          <Route path="/admin-login" element={<AdminLogin />} />
          <Route path="/register" element={<Register />} />
          <Route path="/admin-dashboard" element={<AdminDashboard />} />
          <Route path="/admin-dashboard/:tab" element={<AdminDashboard />} />
          <Route path="/student-dashboard" element={<StudentDashboard />} />
          <Route path="/student-dashboard/:tab" element={<StudentDashboard />} />
          <Route path="/teacher-dashboard" element={<TeacherDashboard />} />
          <Route path="/teacher-dashboard/:tab" element={<TeacherDashboard />} />
          <Route path="/teachers/:id" element={<TeacherProfile />} />
          <Route path="/cgv" element={<Legal doc="terms" />} />
          <Route path="/confidentialite" element={<Legal doc="privacy" />} />
          <Route path="/mentions-legales" element={<Legal doc="notice" />} />
          {/* ADD ALL CUSTOM ROUTES ABOVE THE CATCH-ALL "*" ROUTE */}
          <Route path="*" element={<NotFound />} />
        </Routes>
        </Suspense>
        </RouteErrorBoundary>
      </BrowserRouter>
    </TooltipProvider>
    </QueryClientProvider>
    </MotionConfig>
  </GoogleOAuthProvider>
);

export default App;
