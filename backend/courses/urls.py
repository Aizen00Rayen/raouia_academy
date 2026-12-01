from django.urls import path, include
from rest_framework.routers import DefaultRouter
from .views import (
    TrainingViewSet, CategoryViewSet, VideoLessonViewSet,
    stream_video, EnrollmentViewSet, VideoProgressViewSet, CourseCommentViewSet,
    generate_certificate, public_stats,
    ModuleViewSet, CourseAttachmentViewSet,
)
from .inbox_views import admin_inbox, admin_inbox_send, admin_inbox_start, admin_inbox_thread, my_inbox, my_inbox_unread
from .dashboard_views import admin_dashboard
from .payment_views import (
    ccp_details, create_order, order_receipt, review_orders, approve_order, reject_order,
    my_payments,
    admin_payments, validate_coupon, coupon_list_create, coupon_detail,
    export_payments_excel, export_payments_pdf, admin_detailed_stats,
)

router = DefaultRouter()
router.register(r'courses', TrainingViewSet, basename='course')
router.register(r'categories', CategoryViewSet, basename='category')
router.register(r'video-lessons', VideoLessonViewSet)
router.register(r'modules', ModuleViewSet, basename='module')
router.register(r'course-attachments', CourseAttachmentViewSet, basename='course-attachment')
router.register(r'enrollments', EnrollmentViewSet)
router.register(r'video-progress', VideoProgressViewSet, basename='video-progress')
router.register(r'comments', CourseCommentViewSet)

urlpatterns = [
    path('', include(router.urls)),
    path('video-lessons/<int:pk>/stream/', stream_video, name='stream-video'),
    path('courses/<int:course_id>/certificate/', generate_certificate, name='generate-certificate'),
    path('payment/ccp-details/', ccp_details, name='ccp-details'),
    path('payment/orders/', create_order, name='order-create'),
    path('payment/orders/review/', review_orders, name='order-review'),
    path('payment/orders/<int:pk>/receipt/', order_receipt, name='order-receipt'),
    path('payment/orders/<int:pk>/approve/', approve_order, name='order-approve'),
    path('payment/orders/<int:pk>/reject/', reject_order, name='order-reject'),
    path('payment/my-payments/', my_payments, name='my-payments'),
    path('payment/admin-payments/', admin_payments, name='admin-payments'),
    path('payment/validate-coupon/', validate_coupon, name='validate-coupon'),
    path('payment/coupons/', coupon_list_create, name='coupon-list-create'),
    path('payment/coupons/<int:pk>/', coupon_detail, name='coupon-detail'),
    path('payment/admin-payments/export/excel/', export_payments_excel, name='admin-payments-export-excel'),
    path('payment/admin-payments/export/pdf/', export_payments_pdf, name='admin-payments-export-pdf'),
    path('admin/stats/detailed/', admin_detailed_stats, name='admin-detailed-stats'),
    path('public-stats/', public_stats, name='public-stats'),
    path('inbox/', my_inbox, name='my-inbox'),
    path('inbox/unread/', my_inbox_unread, name='my-inbox-unread'),
    path('admin/inbox/', admin_inbox, name='admin-inbox'),
    path('admin/inbox/start/', admin_inbox_start, name='admin-inbox-start'),
    path('admin/inbox/<int:pk>/', admin_inbox_thread, name='admin-inbox-thread'),
    path('admin/inbox/<int:pk>/send/', admin_inbox_send, name='admin-inbox-send'),
    path('admin/dashboard/', admin_dashboard, name='admin-dashboard'),
]

