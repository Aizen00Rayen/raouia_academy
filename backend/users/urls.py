from django.urls import path
from .views import (
    GoogleAuthView, CustomTokenObtainPairView, AllUsersView, DeleteUserView, StatsView, UserMeView,
    InstructorsListView, AdminUserDetailView,
    ThrottledTokenRefreshView, LogoutView, HealthView, TwoFactorView, UserRoleView,
    RegisterView, ForgotPasswordView, ResetPasswordView, UserLogoutAllView,
)

urlpatterns = [
    path('auth/google/', GoogleAuthView.as_view(), name='auth_google'),
    path('auth/login/', CustomTokenObtainPairView.as_view(), name='token_obtain_pair'),
    path('auth/refresh/', ThrottledTokenRefreshView.as_view(), name='token_refresh'),
    path('auth/logout/', LogoutView.as_view(), name='auth_logout'),
    path('auth/register/', RegisterView.as_view(), name='auth_register'),
    path('auth/password/forgot/', ForgotPasswordView.as_view(), name='password_forgot'),
    path('auth/password/reset/', ResetPasswordView.as_view(), name='password_reset'),
    path('health/', HealthView.as_view(), name='health'),
    path('auth/2fa/', TwoFactorView.as_view(), name='two_factor'),
    path('auth/2fa/<str:action>/', TwoFactorView.as_view(), name='two_factor_action'),
    
    path('users/', AllUsersView.as_view(), name='all_users'),
    path('users/me/', UserMeView.as_view(), name='user_me'),
    path('users/<int:pk>/delete/', DeleteUserView.as_view(), name='delete_user'),
    path('users/<int:pk>/role/', UserRoleView.as_view(), name='user_role'),
    path('users/<int:pk>/logout-all/', UserLogoutAllView.as_view(), name='user_logout_all'),
    path('users/<int:pk>/detail/', AdminUserDetailView.as_view(), name='admin_user_detail'),
    
    path('stats/', StatsView.as_view(), name='admin_stats'),

    # Admin: who can be a course's instructor
    path('teachers/', InstructorsListView.as_view(), name='instructors_list'),
]
